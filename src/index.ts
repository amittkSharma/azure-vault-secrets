#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchProcess } from './services';
import { HELP } from './services/options';
import { log } from './utils';

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(HELP);
} else if (args.includes('--version') || args.includes('-v')) {
  // Read at runtime: package.json sits one level above both src/ and build/.
  const { version } = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'));
  process.stdout.write(`${version}\n`);
} else {
  launchProcess(args)
    .then(() => log.info(`Successfully fetched the secrets from the vault`))
    .catch((error: Error) => {
      log.error(error.message);
      process.exitCode = 1;
    });
}
