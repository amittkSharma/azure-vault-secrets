import { existsSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { SOURCE_FILENAME, TARGET_FILENAME, TOP_OBJECT_NAME } from '../constants';
import type { ConfigFile } from '../types';

export const HELP = `Usage: azure-keyvault-env [options]

Fetches the Key Vault secrets listed in values.yaml and writes them to .env.
Without options it uses azureVault.yaml, or asks interactively on first run.

Options:
  --vault <name>     Key Vault name (overrides --env and azureVault.yaml)
  --env <name>       Use the vault mapped to <name> under "environments:" in azureVault.yaml
  --source <path>    values.yaml file, or a directory containing it   (alias: --path)
  --target <path>    .env file, or a directory to write .env into
  --outDir <dir>     Directory to write .env into
  --object <name>    Top-level YAML object with the secret mapping (default: serviceConfig)
  --config <file>    Configuration file (default: ./azureVault.yaml)
  -h, --help         Show this help
  -v, --version      Show the version

Precedence: flags > --env > azureVault.yaml > defaults. Exits 1 on any failure.
`;

export interface CliFlags {
  vault?: string;
  env?: string;
  source?: string;
  target?: string;
  object?: string;
  config?: string;
}

// --path / --outDir keep scripts written for the common create-env-file pattern working unchanged.
export const parseCliArgs = (args: string[]): CliFlags => {
  const { values } = parseArgs({
    args,
    strict: true,
    options: {
      vault: { type: 'string' },
      env: { type: 'string' },
      source: { type: 'string' },
      path: { type: 'string' },
      target: { type: 'string' },
      outDir: { type: 'string' },
      object: { type: 'string' },
      config: { type: 'string' },
    },
  });
  return {
    vault: values.vault,
    env: values.env,
    source: values.source ?? values.path,
    target:
      values.target ??
      (values.outDir === undefined ? undefined : join(values.outDir, TARGET_FILENAME)),
    object: values.object,
    config: values.config,
  };
};

export const resolveVault = (
  flags: CliFlags,
  config: ConfigFile | undefined,
  configPath: string,
) => {
  if (flags.vault) return flags.vault;
  if (flags.env) {
    const environments = config?.environments;
    if (!environments) {
      throw new Error(`--env "${flags.env}" needs an "environments:" map in ${configPath}`);
    }
    const vault = environments[flags.env];
    if (!vault) {
      throw new Error(
        `Unknown --env "${flags.env}" (known in ${configPath}: ${Object.keys(environments).join(', ') || 'none'})`,
      );
    }
    return vault;
  }
  return config?.azVault;
};

// A directory, or a path ending in a separator, means "the default file inside it".
// Check the raw path: resolve() drops the trailing separator.
const fileIn = (path: string, defaultName: string) => {
  const absolute = resolve(path);
  return path.endsWith('/') ||
    path.endsWith(sep) ||
    (existsSync(absolute) && statSync(absolute).isDirectory())
    ? join(absolute, defaultName)
    : absolute;
};

export const resolvePaths = (flags: CliFlags, config: ConfigFile | undefined) => ({
  source: fileIn(flags.source ?? config?.completeSourceFilePath ?? '.', SOURCE_FILENAME),
  target: fileIn(flags.target ?? config?.completeTargetFilePath ?? '.', TARGET_FILENAME),
  objectName: flags.object ?? config?.objectName ?? TOP_OBJECT_NAME,
});
