import { execFile as callbackExecFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import {
  type Document,
  isMap,
  isPair,
  isScalar,
  LineCounter,
  type Node,
  parseDocument,
  visit,
} from 'yaml';
import { log } from '../utils';

const execFile = promisify(callbackExecFile);

// Azure naming rules. Anything outside them can't be a real vault/secret, so it never reaches `az`.
// Only `-` (secret names) and `_` (variable names) are allowed besides letters and digits.
const VAULT_NAME = /^[a-zA-Z][a-zA-Z0-9-]{1,22}[a-zA-Z0-9]$/;
const SECRET_NAME_CHAR = /[A-Za-z0-9-]/;
const ENV_KEY_CHAR = /[A-Za-z0-9_]/;

// JSON.stringify shows invisible characters (newline, tab) instead of printing them raw.
const show = (text: string) => JSON.stringify(text);
const badChars = (text: string, allowed: RegExp) =>
  [...new Set([...text].filter(char => !allowed.test(char)))].map(show).join(' ');

const describe = (value: unknown) => {
  if (value === null) return 'an empty value';
  if (Array.isArray(value)) return 'a list';
  if (typeof value === 'object') return 'a nested object';
  return `a ${typeof value} (${value}); put it in quotes if it is the secret name`;
};

const checkEntry = ([envKey, secretName]: [string, unknown]) => {
  const keyChars = badChars(envKey, ENV_KEY_CHAR);
  if (keyChars) {
    return `${show(envKey)} contains ${keyChars}; variable names may only use letters, digits and _`;
  }
  if (/^[0-9]/.test(envKey)) return `${show(envKey)} must not start with a digit`;
  if (typeof secretName !== 'string') {
    return `${envKey}: expected a secret name, got ${describe(secretName)}`;
  }
  if (secretName === '') return `${envKey}: secret name is empty`;
  const nameChars = badChars(secretName, SECRET_NAME_CHAR);
  if (nameChars) {
    return `${envKey}: secret name ${show(secretName)} contains ${nameChars}; Key Vault secret names may only use letters, digits and -`;
  }
  if (secretName.length > 127) return `${envKey}: secret name is longer than 127 characters`;
  return undefined;
};

const keyText = (key: unknown) => String(isScalar(key) ? key.value : key);

// Every key that appears more than once in the same mapping, anywhere in the file, with its path and lines.
const findDuplicateKeys = (doc: Document, lineOf: (node: unknown) => number | undefined) => {
  const duplicates: string[] = [];
  visit(doc, {
    Map(_, map, path) {
      const lines = new Map<string, (number | undefined)[]>();
      for (const pair of map.items) {
        const key = keyText(pair.key);
        lines.set(key, [...(lines.get(key) ?? []), lineOf(pair.key)]);
      }
      const parent = path.filter(isPair).map(pair => keyText(pair.key));
      for (const [key, at] of lines) {
        if (at.length > 1)
          duplicates.push(`${[...parent, key].join('.')} (lines ${at.join(', ')})`);
      }
    },
  });
  return duplicates;
};

export const readSecretMapping = (
  yamlContent: string,
  objectName: string,
  sourceFilePath: string,
) => {
  const lineCounter = new LineCounter();
  // merge: Helm values files often share blocks with `<<: *anchor`.
  // uniqueKeys off so all duplicates can be listed by name instead of failing on the first.
  const doc = parseDocument(yamlContent, { merge: true, uniqueKeys: false, lineCounter });
  if (doc.errors.length > 0) {
    throw new Error(`${sourceFilePath} is not valid YAML: ${doc.errors[0].message}`);
  }
  const lineOf = (node: unknown) => {
    const start = (node as Node | null)?.range?.[0];
    return start === undefined ? undefined : lineCounter.linePos(start).line;
  };

  const duplicates = findDuplicateKeys(doc, lineOf);
  if (duplicates.length > 0) {
    throw new Error(`Duplicate keys in ${sourceFilePath}:\n  - ${duplicates.join('\n  - ')}`);
  }

  const parsed: unknown = doc.toJS();
  const mapping = (parsed as Record<string, unknown> | null)?.[objectName];
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
    throw new Error(
      `${sourceFilePath} has no "${objectName}" object with "ENV_KEY: secret-name" entries`,
    );
  }

  const entries = Object.entries(mapping);
  if (entries.length === 0) {
    throw new Error(`"${objectName}" in ${sourceFilePath} is empty`);
  }

  // Line numbers for entries written directly in the object (entries merged in via `<<` have none).
  const node = doc.get(objectName, true);
  const lineOfEntry = new Map(
    isMap(node) ? node.items.map(pair => [keyText(pair.key), lineOf(pair.key)]) : [],
  );
  const problems = entries.flatMap(entry => {
    const problem = checkEntry(entry);
    if (problem === undefined) return [];
    const line = lineOfEntry.get(entry[0]);
    return [line === undefined ? problem : `line ${line}: ${problem}`];
  });
  if (problems.length > 0) {
    throw new Error(`Invalid entries in ${sourceFilePath}:\n  - ${problems.join('\n  - ')}`);
  }

  return mapping as Record<string, string>;
};

export const getVaultSecrets = async (
  sourceFilePath: string,
  azVault: string,
  objectName: string,
) => {
  if (!VAULT_NAME.test(azVault)) {
    throw new Error(`"${azVault}" is not a valid Key Vault name (3-24 letters, digits, dashes)`);
  }

  const mapping = readSecretMapping(
    await readFile(sourceFilePath, 'utf-8'),
    objectName,
    sourceFilePath,
  );

  log.info(`Fetching ${Object.keys(mapping).length} secrets from ${azVault}...`);
  const secrets: Record<string, string> = {};
  const failed: string[] = [];

  for (const [envKey, secretName] of Object.entries(mapping)) {
    try {
      log.info(`Fetching value of ${secretName}...`);
      // No shell, so args are never interpreted. Windows needs a shell to resolve az.cmd; names are validated above.
      const { stdout } = await execFile(
        'az',
        [
          'keyvault',
          'secret',
          'show',
          '--name',
          secretName,
          '--vault-name',
          azVault,
          '--query',
          'value',
          '-o',
          'json',
        ],
        { shell: process.platform === 'win32' },
      );
      secrets[envKey] = JSON.parse(stdout);
    } catch (error) {
      const reason = (error as { stderr?: string }).stderr?.trim() || (error as Error).message;
      log.error(`Could not fetch ${secretName} for ${envKey}: ${reason}`);
      failed.push(envKey);
    }
  }

  return { secrets, failed };
};
