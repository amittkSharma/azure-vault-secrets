"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.writeSecrets = exports.mergeEnv = exports.encodeValue = void 0;
const promises_1 = require("node:fs/promises");
const utils_1 = require("../utils");
const KEY_LINE = /^\s*(?:export\s+)?([\w.-]+)\s*=/;
// Quote so `dotenv` reads the exact value back. Single quotes are literal; double quotes expand \n.
const encodeValue = (key, value) => {
    const multiline = /[\r\n]/.test(value);
    if (!multiline && !value.includes("'"))
        return `'${value}'`;
    if (!value.includes('"') && !/\\[nr]/.test(value)) {
        return `"${value.replace(/\r/g, '\\r').replace(/\n/g, '\\n')}"`;
    }
    if (!multiline && !value.includes('`'))
        return `\`${value}\``;
    throw new Error(`${key}: value can't be written to .env safely (contains newlines plus quotes or "\\n")`);
};
exports.encodeValue = encodeValue;
// Vault-managed keys are updated in place (first occurrence) and later duplicates dropped; other lines are kept.
const mergeEnv = (existing, secrets) => {
    const written = new Set();
    const lines = existing.split(/\r?\n/).flatMap(line => {
        const key = line.match(KEY_LINE)?.[1];
        if (key === undefined || !(key in secrets))
            return [line];
        if (written.has(key))
            return [];
        written.add(key);
        return [`${key}=${(0, exports.encodeValue)(key, secrets[key])}`];
    });
    while (lines.length > 0 && lines[lines.length - 1].trim() === '')
        lines.pop();
    for (const key of Object.keys(secrets)) {
        if (!written.has(key))
            lines.push(`${key}=${(0, exports.encodeValue)(key, secrets[key])}`);
    }
    return `${lines.join('\n')}\n`;
};
exports.mergeEnv = mergeEnv;
const writeSecrets = async (secrets, filePath) => {
    if (Object.keys(secrets).length === 0)
        return;
    const existing = await (0, promises_1.readFile)(filePath, 'utf8').catch((error) => {
        if (error.code === 'ENOENT')
            return '';
        throw error;
    });
    // Owner-only: `mode` applies when the file is created, chmod also tightens an existing .env.
    await (0, promises_1.writeFile)(filePath, (0, exports.mergeEnv)(existing, secrets), { mode: 0o600 });
    await (0, promises_1.chmod)(filePath, 0o600);
    utils_1.log.info(`Done! ✨ ${Object.keys(secrets).length} secrets written to ${filePath}`);
};
exports.writeSecrets = writeSecrets;
