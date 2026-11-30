"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getVaultSecrets = exports.readSecretMapping = void 0;
const node_child_process_1 = require("node:child_process");
const promises_1 = require("node:fs/promises");
const node_util_1 = require("node:util");
const yaml_1 = require("yaml");
const utils_1 = require("../utils");
const execFile = (0, node_util_1.promisify)(node_child_process_1.execFile);
// Azure naming rules. Anything outside them can't be a real vault/secret, so it never reaches `az`.
const VAULT_NAME = /^[a-zA-Z][a-zA-Z0-9-]{1,22}[a-zA-Z0-9]$/;
const SECRET_NAME = /^[0-9a-zA-Z-]{1,127}$/;
const ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
const describe = (value) => {
    if (value === null)
        return 'an empty value';
    if (Array.isArray(value))
        return 'a list';
    if (typeof value === 'object')
        return 'a nested object';
    return `a ${typeof value} (${value}); put it in quotes if it is the secret name`;
};
const checkEntry = ([envKey, secretName]) => {
    if (!ENV_KEY.test(envKey)) {
        return `"${envKey}" is not a valid environment variable name (letters, digits, _; not starting with a digit)`;
    }
    if (typeof secretName !== 'string')
        return `${envKey}: expected a secret name, got ${describe(secretName)}`;
    if (secretName === '')
        return `${envKey}: secret name is empty`;
    if (!SECRET_NAME.test(secretName)) {
        return `${envKey}: "${secretName}" is not a valid Key Vault secret name (1-127 letters, digits, dashes)`;
    }
    return undefined;
};
const readSecretMapping = (yamlContent, objectName, sourceFilePath) => {
    let parsed;
    try {
        // merge: Helm values files often share blocks with `<<: *anchor`.
        parsed = (0, yaml_1.parse)(yamlContent, { merge: true });
    }
    catch (error) {
        throw new Error(`${sourceFilePath} is not valid YAML: ${error.message}`);
    }
    const mapping = parsed?.[objectName];
    if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
        throw new Error(`${sourceFilePath} has no "${objectName}" object with "ENV_KEY: secret-name" entries`);
    }
    const entries = Object.entries(mapping);
    if (entries.length === 0) {
        throw new Error(`"${objectName}" in ${sourceFilePath} is empty`);
    }
    const problems = entries.map(checkEntry).filter(problem => problem !== undefined);
    if (problems.length > 0) {
        throw new Error(`Invalid entries in ${sourceFilePath}:\n  - ${problems.join('\n  - ')}`);
    }
    return mapping;
};
exports.readSecretMapping = readSecretMapping;
const getVaultSecrets = async (sourceFilePath, azVault, objectName) => {
    if (!VAULT_NAME.test(azVault)) {
        throw new Error(`"${azVault}" is not a valid Key Vault name (3-24 letters, digits, dashes)`);
    }
    const mapping = (0, exports.readSecretMapping)(await (0, promises_1.readFile)(sourceFilePath, 'utf-8'), objectName, sourceFilePath);
    utils_1.log.info(`Fetching ${Object.keys(mapping).length} secrets from ${azVault}...`);
    const secrets = {};
    const failed = [];
    for (const [envKey, secretName] of Object.entries(mapping)) {
        try {
            utils_1.log.info(`Fetching value of ${secretName}...`);
            // No shell, so args are never interpreted. Windows needs a shell to resolve az.cmd; names are validated above.
            const { stdout } = await execFile('az', [
                'keyvault',
                'secret',
                'show',
                '--name',
                secretName,
                '--vault-name',
                azVault,
                '--query',
                'value',
                '-o',
                'json',
            ], { shell: process.platform === 'win32' });
            secrets[envKey] = JSON.parse(stdout);
        }
        catch (error) {
            const reason = error.stderr?.trim() || error.message;
            utils_1.log.error(`Could not fetch ${secretName} for ${envKey}: ${reason}`);
            failed.push(envKey);
        }
    }
    return { secrets, failed };
};
exports.getVaultSecrets = getVaultSecrets;
