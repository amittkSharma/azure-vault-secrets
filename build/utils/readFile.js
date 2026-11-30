"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readConfigFile = void 0;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const yaml_1 = require("yaml");
const isMap = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
// Paths inside the config are resolved relative to the config file, so it works from anywhere.
const readConfigFile = (filePath) => {
    if (!(0, node_fs_1.existsSync)(filePath)) {
        return undefined;
    }
    // A broken config is an error, not a reason to silently fall back to the prompts.
    let config;
    try {
        config = (0, yaml_1.parse)((0, node_fs_1.readFileSync)(filePath, 'utf-8'));
    }
    catch (error) {
        throw new Error(`Failed to read ${filePath}: ${error.message}`);
    }
    if (!isMap(config)) {
        throw new Error(`${filePath} must be a YAML mapping`);
    }
    const { environments } = config;
    if (environments !== undefined &&
        (!isMap(environments) || Object.values(environments).some(v => typeof v !== 'string'))) {
        throw new Error(`"environments" in ${filePath} must map environment names to vault names`);
    }
    const { completeSourceFilePath: source, completeTargetFilePath: target } = config;
    const dir = (0, node_path_1.dirname)(filePath);
    return {
        ...config,
        completeSourceFilePath: source && (0, node_path_1.resolve)(dir, source),
        completeTargetFilePath: target && (0, node_path_1.resolve)(dir, target),
    };
};
exports.readConfigFile = readConfigFile;
