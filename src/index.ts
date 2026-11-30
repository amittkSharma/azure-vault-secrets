#!/usr/bin/env node
import { launchProcess } from './services';
import { HELP } from './services/options';
import { log } from './utils';

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(HELP);
} else {
  launchProcess(args)
    .then(() => log.info(`Successfully fetched the secrets from the vault`))
    .catch((error: Error) => {
      log.error(`Failed to fetch the secrets from the vault, because: ${error.message}`);
      process.exitCode = 1;
    });
}
