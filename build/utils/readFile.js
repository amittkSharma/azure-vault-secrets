"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.readConfigFile = void 0;
const node_fs_1 = require("node:fs");
const node_path_1 = __importDefault(require("node:path"));
const yaml_1 = require("yaml");
const readConfigFile = (fileName) => {
    const filePath = node_path_1.default.join(process.cwd(), fileName);
    if (!(0, node_fs_1.existsSync)(filePath)) {
        return undefined;
    }
    // A broken config is an error, not a reason to silently fall back to the prompts.
    try {
        return (0, yaml_1.parse)((0, node_fs_1.readFileSync)(filePath, 'utf-8'));
    }
    catch (error) {
        throw new Error(`Failed to read ${filePath}: ${error.message}`);
    }
};
exports.readConfigFile = readConfigFile;
