import { confirm, input } from '@inquirer/prompts';

import { relative } from 'node:path';
import { CONFIGURATION_FILE_NAME, TOP_OBJECT_NAME } from '../constants';
import type { UserInput } from '../types';
import { log, writeFile } from '../utils';
import { resolvePaths } from './options';
import { validateSourceFile } from './validateInputFile';

export const getUserInput = async (): Promise<UserInput> => {
  const azVault = await input({
    message: 'Enter the vault name from where secrets will be fetched',
  });
  if (!azVault) {
    throw new Error(`"vaultName" can not be empty. It is a mandatory field`);
  }

  const source = await input({
    message: 'Path to the YAML file with the secret names (file, or folder containing values.yaml)',
    default: '.',
  });

  const target = await input({
    message: 'Path to write the .env file to (file, or folder)',
    default: '.',
  });

  const objectName = await input({
    message: 'Please provide the name of top object',
    default: TOP_OBJECT_NAME,
  });

  const confirmConfigFileCreation = await confirm({
    message: 'Do you want to save the configuration?',
    default: true,
  });

  // Same file-or-folder rules as --source / --target. The target folder is created when writing.
  const paths = resolvePaths({ source, target, object: objectName }, undefined);
  validateSourceFile(paths.source);

  const userInput: UserInput = {
    azVault,
    objectName: paths.objectName,
    completeSourceFilePath: paths.source,
    completeTargetFilePath: paths.target,
  };

  if (confirmConfigFileCreation) {
    // Relative paths keep azureVault.yaml portable across machines and clones.
    await writeFile(CONFIGURATION_FILE_NAME, {
      ...userInput,
      completeSourceFilePath: relative(process.cwd(), paths.source),
      completeTargetFilePath: relative(process.cwd(), paths.target),
    });
  } else {
    log.warn(`In the absence of configuration file, questions will be asked again!!!`);
  }

  return userInput;
};
