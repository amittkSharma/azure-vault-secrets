"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.launchProcess = void 0;
const node_path_1 = require("node:path");
const constants_1 = require("../constants");
const utils_1 = require("../utils");
const readFile_1 = require("../utils/readFile");
const getUserInput_1 = require("./getUserInput");
const vaultSecrets_1 = require("./vaultSecrets");
const writeSecrets_1 = require("./writeSecrets");
const launchProcess = async () => {
    utils_1.log.info(`Launching process for getting the secrets from azure vault`);
    const userInput = (0, readFile_1.readConfigFile)(constants_1.CONFIGURATION_FILE_NAME) ?? (await (0, getUserInput_1.getUserInput)());
    // Saved configs hold paths relative to the project root (older ones are absolute; resolve handles both).
    const { secrets, failed } = await (0, vaultSecrets_1.getVaultSecrets)((0, node_path_1.resolve)(userInput.completeSourceFilePath), userInput.azVault, userInput.objectName);
    await (0, writeSecrets_1.writeSecrets)(secrets, (0, node_path_1.resolve)(userInput.completeTargetFilePath));
    if (failed.length > 0) {
        throw new Error(`${failed.length} secret(s) could not be fetched: ${failed.join(', ')}`);
    }
};
exports.launchProcess = launchProcess;
