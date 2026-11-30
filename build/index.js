#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const services_1 = require("./services");
const utils_1 = require("./utils");
(0, services_1.launchProcess)()
    .then(() => utils_1.log.info(`Successfully fetched the secrets from the vault`))
    .catch((error) => {
    utils_1.log.error(`Failed to fetch the secrets from the vault, because: ${error.message}`);
    process.exitCode = 1;
});
