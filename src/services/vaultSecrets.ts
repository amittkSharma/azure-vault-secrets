import { execFile as callbackExecFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { log } from '../utils';

const execFile = promisify(callbackExecFile);

// Azure naming rules. Anything outside them can't be a real vault/secret, so it never reaches `az`.
const VAULT_NAME = /^[a-zA-Z][a-zA-Z0-9-]{1,22}[a-zA-Z0-9]$/;
const SECRET_NAME = /^[0-9a-zA-Z-]{1,127}$/;
const ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const readSecretMapping = (
  yamlContent: string,
  objectName: string,
  sourceFilePath: string,
) => {
  let parsed: unknown;
  try {
    parsed = parse(yamlContent);
  } catch (error) {
    throw new Error(`${sourceFilePath} is not valid YAML: ${(error as Error).message}`);
  }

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

  const problems = entries.flatMap(([envKey, secretName]) => {
    if (!ENV_KEY.test(envKey)) return [`"${envKey}" is not a valid environment variable name`];
    if (typeof secretName !== 'string' || !SECRET_NAME.test(secretName)) {
      return [
        `${envKey}: "${secretName}" is not a valid Key Vault secret name (letters, digits, dashes)`,
      ];
    }
    return [];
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
