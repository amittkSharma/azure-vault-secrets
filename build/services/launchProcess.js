"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.launchProcess = void 0;
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const prompts_1 = require("@inquirer/prompts");
const constants_1 = require("../constants");
const utils_1 = require("../utils");
const readFile_1 = require("../utils/readFile");
const getUserInput_1 = require("./getUserInput");
const options_1 = require("./options");
const validateInputFile_1 = require("./validateInputFile");
const vaultSecrets_1 = require("./vaultSecrets");
const writeSecrets_1 = require("./writeSecrets");
const pull = async (vault, source, target, objectName) => {
    (0, validateInputFile_1.validateSourceFile)(source);
    await (0, promises_1.mkdir)((0, node_path_1.dirname)(target), { recursive: true });
    const { secrets, failed } = await (0, vaultSecrets_1.getVaultSecrets)(source, vault, objectName);
    await (0, writeSecrets_1.writeSecrets)(secrets, target);
    if (failed.length > 0) {
        throw new Error(`${failed.length} secret(s) could not be fetched: ${failed.join(', ')}`);
    }
};
const launchProcess = async (args) => {
    utils_1.log.info(`Launching process for getting the secrets from azure vault`);
    const flags = (0, options_1.parseCliArgs)(args);
    const configPath = (0, node_path_1.resolve)(flags.config ?? constants_1.CONFIGURATION_FILE_NAME);
    const config = (0, readFile_1.readConfigFile)(configPath);
    if (flags.config && !config) {
        throw new Error(`${configPath} not found`);
    }
    let vault = (0, options_1.resolveVault)(flags, config, configPath);
    const interactive = process.stdin.isTTY === true;
    // Nothing configured at all: the first-run wizard (offers to save azureVault.yaml).
    if (!vault && !config && Object.values(flags).every(v => v === undefined) && interactive) {
        const answers = await (0, getUserInput_1.getUserInput)();
        return pull(answers.azVault, answers.completeSourceFilePath, answers.completeTargetFilePath, answers.objectName);
    }
    if (!vault) {
        if (!interactive) {
            throw new Error('No vault given. Pass --vault <name> or --env <name>, or set azVault in azureVault.yaml (see --help)');
        }
        vault = await (0, prompts_1.input)({ message: 'Enter the vault name from where secrets will be fetched' });
        if (!vault)
            throw new Error(`"vaultName" can not be empty. It is a mandatory field`);
    }
    const { source, target, objectName } = (0, options_1.resolvePaths)(flags, config);
    await pull(vault, source, target, objectName);
};
exports.launchProcess = launchProcess;
