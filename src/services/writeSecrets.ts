import { chmod, readFile, writeFile } from 'node:fs/promises';
import { log } from '../utils';

const KEY_LINE = /^\s*(?:export\s+)?([\w.-]+)\s*=/;

// Quote so `dotenv` reads the exact value back. Single quotes are literal; double quotes expand \n.
export const encodeValue = (key: string, value: string) => {
  const multiline = /[\r\n]/.test(value);
  if (!multiline && !value.includes("'")) return `'${value}'`;
  if (!value.includes('"') && !/\\[nr]/.test(value)) {
    return `"${value.replace(/\r/g, '\\r').replace(/\n/g, '\\n')}"`;
  }
  if (!multiline && !value.includes('`')) return `\`${value}\``;
  throw new Error(
    `${key}: value can't be written to .env safely (contains newlines plus quotes or "\\n")`,
  );
};

// Vault-managed keys are updated in place (first occurrence) and later duplicates dropped; other lines are kept.
export const mergeEnv = (existing: string, secrets: Record<string, string>) => {
  const written = new Set<string>();
  const lines = existing.split(/\r?\n/).flatMap(line => {
    const key = line.match(KEY_LINE)?.[1];
    if (key === undefined || !(key in secrets)) return [line];
    if (written.has(key)) return [];
    written.add(key);
    return [`${key}=${encodeValue(key, secrets[key])}`];
  });

  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  for (const key of Object.keys(secrets)) {
    if (!written.has(key)) lines.push(`${key}=${encodeValue(key, secrets[key])}`);
  }

  return `${lines.join('\n')}\n`;
};

export const writeSecrets = async (secrets: Record<string, string>, filePath: string) => {
  if (Object.keys(secrets).length === 0) return;

  const existing = await readFile(filePath, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });

  // Owner-only: `mode` applies when the file is created, chmod also tightens an existing .env.
  await writeFile(filePath, mergeEnv(existing, secrets), { mode: 0o600 });
  await chmod(filePath, 0o600);
  const count = Object.keys(secrets).length;
  log.info(`Done! ✨ ${count} secret${count === 1 ? '' : 's'} written to ${filePath}`);
};
