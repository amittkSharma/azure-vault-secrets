import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parse } from 'yaml';
import type { ConfigFile } from '../types';

const isMap = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export const assertYamlExtension = (filePath: string) => {
  if (!/\.ya?ml$/i.test(filePath)) {
    throw new Error(`${filePath} must be a .yaml or .yml file`);
  }
};

const STRING_KEYS = [
  'azVault',
  'objectName',
  'completeSourceFilePath',
  'completeTargetFilePath',
] as const;

// Paths inside the config are resolved relative to the config file, so it works from anywhere.
export const readConfigFile = (filePath: string): ConfigFile | undefined => {
  assertYamlExtension(filePath);
  if (!existsSync(filePath)) {
    return undefined;
  }

  // A broken config is an error, not a reason to silently fall back to the prompts.
  let config: unknown;
  try {
    config = parse(readFileSync(filePath, 'utf-8'));
  } catch (error) {
    throw new Error(`Failed to read ${filePath}: ${(error as Error).message}`);
  }
  if (!isMap(config)) {
    throw new Error(`${filePath} must be a YAML mapping`);
  }
  const notText = STRING_KEYS.filter(key => key in config && typeof config[key] !== 'string');
  if (notText.length > 0) {
    throw new Error(`${notText.join(', ')} in ${filePath} must be text`);
  }
  const { environments } = config;
  if (
    environments !== undefined &&
    (!isMap(environments) || Object.values(environments).some(v => typeof v !== 'string'))
  ) {
    throw new Error(`"environments" in ${filePath} must map environment names to vault names`);
  }

  const { completeSourceFilePath: source, completeTargetFilePath: target } = config as ConfigFile;
  const dir = dirname(filePath);
  return {
    ...(config as ConfigFile),
    completeSourceFilePath: source && resolve(dir, source),
    completeTargetFilePath: target && resolve(dir, target),
  };
};
