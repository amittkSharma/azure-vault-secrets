#!/usr/bin/env node
import { launchProcess } from './services';
import { log } from './utils';

launchProcess()
  .then(() => log.info(`Successfully fetched the secrets from the vault`))
  .catch((error: Error) => {
    log.error(`Failed to fetch the secrets from the vault, because: ${error.message}`);
    process.exitCode = 1;
  });
