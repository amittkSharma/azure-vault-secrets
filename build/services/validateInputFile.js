"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateSourceFile = void 0;
const node_fs_1 = require("node:fs");
const readFile_1 = require("../utils/readFile");
const validateSourceFile = (sourceFilePath) => {
    (0, readFile_1.assertYamlExtension)(sourceFilePath);
    if (!(0, node_fs_1.existsSync)(sourceFilePath)) {
        throw new Error(`${sourceFilePath} not found`);
    }
};
exports.validateSourceFile = validateSourceFile;
