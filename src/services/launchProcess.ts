import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { input } from '@inquirer/prompts';
import { CONFIGURATION_FILE_NAME } from '../constants';
import { log } from '../utils';
import { readConfigFile } from '../utils/readFile';
import { getUserInput } from './getUserInput';
import { parseCliArgs, resolvePaths, resolveVault } from './options';
import { validateSourceFile } from './validateInputFile';
import { getVaultSecrets } from './vaultSecrets';
import { writeSecrets } from './writeSecrets';

const pull = async (vault: string, source: string, target: string, objectName: string) => {
  validateSourceFile(source);
  await mkdir(dirname(target), { recursive: true });

  const { secrets, failed } = await getVaultSecrets(source, vault, objectName);
  await writeSecrets(secrets, target);

  if (failed.length > 0) {
    throw new Error(
      `${failed.length} secret${failed.length === 1 ? '' : 's'} could not be fetched: ${failed.join(', ')}`,
    );
  }
};

export const launchProcess = async (args: string[]) => {
  log.info(`Launching process for getting the secrets from azure vault`);

  const flags = parseCliArgs(args);
  const configPath = resolve(flags.config ?? CONFIGURATION_FILE_NAME);
  const config = readConfigFile(configPath);
  if (flags.config && !config) {
    throw new Error(`${configPath} not found`);
  }

  let vault = resolveVault(flags, config, configPath);
  const interactive = process.stdin.isTTY === true;

  // Nothing configured at all: the first-run wizard (offers to save azureVault.yaml).
  if (!vault && !config && Object.values(flags).every(v => v === undefined) && interactive) {
    const answers = await getUserInput();
    return pull(
      answers.azVault,
      answers.completeSourceFilePath,
      answers.completeTargetFilePath,
      answers.objectName,
    );
  }

  if (!vault) {
    if (!interactive) {
      throw new Error(
        'No vault given. Pass --vault <name> or --env <name>, or set azVault in azureVault.yaml (see --help)',
      );
    }
    vault = await input({ message: 'Enter the vault name from where secrets will be fetched' });
    if (!vault) throw new Error(`"vaultName" can not be empty. It is a mandatory field`);
  }

  const { source, target, objectName } = resolvePaths(flags, config);
  await pull(vault, source, target, objectName);
};
