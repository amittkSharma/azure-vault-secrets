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
// Only `-` (secret names) and `_` (variable names) are allowed besides letters and digits.
const VAULT_NAME = /^[a-zA-Z][a-zA-Z0-9-]{1,22}[a-zA-Z0-9]$/;
const SECRET_NAME_CHAR = /[A-Za-z0-9-]/;
const ENV_KEY_CHAR = /[A-Za-z0-9_]/;
// JSON.stringify shows invisible characters (newline, tab) instead of printing them raw.
const show = (text) => JSON.stringify(text);
const badChars = (text, allowed) => [...new Set([...text].filter(char => !allowed.test(char)))].map(show).join(' ');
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
    const keyChars = badChars(envKey, ENV_KEY_CHAR);
    if (keyChars) {
        return `${show(envKey)} contains ${keyChars}; variable names may only use letters, digits and _`;
    }
    if (/^[0-9]/.test(envKey))
        return `${show(envKey)} must not start with a digit`;
    if (typeof secretName !== 'string') {
        return `${envKey}: expected a secret name, got ${describe(secretName)}`;
    }
    if (secretName === '')
        return `${envKey}: secret name is empty`;
    const nameChars = badChars(secretName, SECRET_NAME_CHAR);
    if (nameChars) {
        return `${envKey}: secret name ${show(secretName)} contains ${nameChars}; Key Vault secret names may only use letters, digits and -`;
    }
    if (secretName.length > 127)
        return `${envKey}: secret name is longer than 127 characters`;
    return undefined;
};
const keyText = (key) => String((0, yaml_1.isScalar)(key) ? key.value : key);
// Every key that appears more than once in the same mapping, anywhere in the file, with its path and lines.
const findDuplicateKeys = (doc, lineOf) => {
    const duplicates = [];
    (0, yaml_1.visit)(doc, {
        Map(_, map, path) {
            const lines = new Map();
            for (const pair of map.items) {
                const key = keyText(pair.key);
                lines.set(key, [...(lines.get(key) ?? []), lineOf(pair.key)]);
            }
            const parent = path.filter(yaml_1.isPair).map(pair => keyText(pair.key));
            for (const [key, at] of lines) {
                if (at.length > 1)
                    duplicates.push(`${[...parent, key].join('.')} (lines ${at.join(', ')})`);
            }
        },
    });
    return duplicates;
};
const readSecretMapping = (yamlContent, objectName, sourceFilePath) => {
    const lineCounter = new yaml_1.LineCounter();
    // merge: Helm values files often share blocks with `<<: *anchor`.
    // uniqueKeys off so all duplicates can be listed by name instead of failing on the first.
    const doc = (0, yaml_1.parseDocument)(yamlContent, { merge: true, uniqueKeys: false, lineCounter });
    if (doc.errors.length > 0) {
        throw new Error(`${sourceFilePath} is not valid YAML: ${doc.errors[0].message}`);
    }
    const lineOf = (node) => {
        const start = node?.range?.[0];
        return start === undefined ? undefined : lineCounter.linePos(start).line;
    };
    const duplicates = findDuplicateKeys(doc, lineOf);
    if (duplicates.length > 0) {
        throw new Error(`Duplicate keys in ${sourceFilePath}:\n  - ${duplicates.join('\n  - ')}`);
    }
    const parsed = doc.toJS();
    const mapping = parsed?.[objectName];
    if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
        throw new Error(`${sourceFilePath} has no "${objectName}" object with "ENV_KEY: secret-name" entries`);
    }
    const entries = Object.entries(mapping);
    if (entries.length === 0) {
        throw new Error(`"${objectName}" in ${sourceFilePath} is empty`);
    }
    // Line numbers for entries written directly in the object (entries merged in via `<<` have none).
    const node = doc.get(objectName, true);
    const lineOfEntry = new Map((0, yaml_1.isMap)(node) ? node.items.map(pair => [keyText(pair.key), lineOf(pair.key)]) : []);
    const problems = entries.flatMap(entry => {
        const problem = checkEntry(entry);
        if (problem === undefined)
            return [];
        const line = lineOfEntry.get(entry[0]);
        return [line === undefined ? problem : `line ${line}: ${problem}`];
    });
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
