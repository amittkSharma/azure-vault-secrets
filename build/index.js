#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const services_1 = require("./services");
const options_1 = require("./services/options");
const utils_1 = require("./utils");
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
    process.stdout.write(options_1.HELP);
}
else {
    (0, services_1.launchProcess)(args)
        .then(() => utils_1.log.info(`Successfully fetched the secrets from the vault`))
        .catch((error) => {
        utils_1.log.error(`Failed to fetch the secrets from the vault, because: ${error.message}`);
        process.exitCode = 1;
    });
}
