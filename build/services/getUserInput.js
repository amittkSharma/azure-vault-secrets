"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUserInput = void 0;
const prompts_1 = require("@inquirer/prompts");
const node_path_1 = require("node:path");
const constants_1 = require("../constants");
const utils_1 = require("../utils");
const options_1 = require("./options");
const validateInputFile_1 = require("./validateInputFile");
const getUserInput = async () => {
    const azVault = await (0, prompts_1.input)({
        message: 'Enter the vault name from where secrets will be fetched',
    });
    if (!azVault) {
        throw new Error(`"vaultName" can not be empty. It is a mandatory field`);
    }
    const source = await (0, prompts_1.input)({
        message: 'Path to the YAML file with the secret names (file, or folder containing values.yaml)',
        default: '.',
    });
    const target = await (0, prompts_1.input)({
        message: 'Path to write the .env file to (file, or folder)',
        default: '.',
    });
    const objectName = await (0, prompts_1.input)({
        message: 'Please provide the name of top object',
        default: constants_1.TOP_OBJECT_NAME,
    });
    const confirmConfigFileCreation = await (0, prompts_1.confirm)({
        message: 'Do you want to save the configuration?',
        default: true,
    });
    // Same file-or-folder rules as --source / --target. The target folder is created when writing.
    const paths = (0, options_1.resolvePaths)({ source, target, object: objectName }, undefined);
    (0, validateInputFile_1.validateSourceFile)(paths.source);
    const userInput = {
        azVault,
        objectName: paths.objectName,
        completeSourceFilePath: paths.source,
        completeTargetFilePath: paths.target,
    };
    if (confirmConfigFileCreation) {
        // Relative paths keep azureVault.yaml portable across machines and clones.
        await (0, utils_1.writeFile)(constants_1.CONFIGURATION_FILE_NAME, {
            ...userInput,
            completeSourceFilePath: (0, node_path_1.relative)(process.cwd(), paths.source),
            completeTargetFilePath: (0, node_path_1.relative)(process.cwd(), paths.target),
        });
    }
    else {
        utils_1.log.warn(`In the absence of configuration file, questions will be asked again!!!`);
    }
    return userInput;
};
exports.getUserInput = getUserInput;
