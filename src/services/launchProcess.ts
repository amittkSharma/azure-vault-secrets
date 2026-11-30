import { resolve } from 'node:path';
import { CONFIGURATION_FILE_NAME } from '../constants';
import type { UserInput } from '../types';
import { log } from '../utils';
import { readConfigFile } from '../utils/readFile';
import { getUserInput } from './getUserInput';
import { getVaultSecrets } from './vaultSecrets';
import { writeSecrets } from './writeSecrets';

export const launchProcess = async () => {
  log.info(`Launching process for getting the secrets from azure vault`);

  const userInput: UserInput = readConfigFile(CONFIGURATION_FILE_NAME) ?? (await getUserInput());
  // Saved configs hold paths relative to the project root (older ones are absolute; resolve handles both).
  const { secrets, failed } = await getVaultSecrets(
    resolve(userInput.completeSourceFilePath),
    userInput.azVault,
    userInput.objectName,
  );
  await writeSecrets(secrets, resolve(userInput.completeTargetFilePath));

  if (failed.length > 0) {
    throw new Error(`${failed.length} secret(s) could not be fetched: ${failed.join(', ')}`);
  }
};
