"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolvePaths = exports.resolveVault = exports.parseCliArgs = exports.HELP = void 0;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const node_util_1 = require("node:util");
const constants_1 = require("../constants");
exports.HELP = `Usage: azure-keyvault-env [options]

Fetches the Key Vault secrets listed in values.yaml and writes them to .env.
Without options it uses azureVault.yaml, or asks interactively on first run.

Options:
  --vault <name>     Key Vault name (overrides --env and azureVault.yaml)
  --env <name>       Use the vault mapped to <name> under "environments:" in azureVault.yaml
  --source <path>    values.yaml file, or a directory containing it   (alias: --path)
  --target <path>    .env file, or a directory to write .env into
  --outDir <dir>     Directory to write .env into
  --object <name>    Top-level YAML object with the secret mapping (default: serviceConfig)
  --config <file>    Configuration file (default: ./azureVault.yaml)
  -h, --help         Show this help

Precedence: flags > --env > azureVault.yaml > defaults. Exits 1 on any failure.
`;
// --path / --outDir keep scripts written for the common create-env-file pattern working unchanged.
const parseCliArgs = (args) => {
    const { values } = (0, node_util_1.parseArgs)({
        args,
        strict: true,
        options: {
            vault: { type: 'string' },
            env: { type: 'string' },
            source: { type: 'string' },
            path: { type: 'string' },
            target: { type: 'string' },
            outDir: { type: 'string' },
            object: { type: 'string' },
            config: { type: 'string' },
        },
    });
    return {
        vault: values.vault,
        env: values.env,
        source: values.source ?? values.path,
        target: values.target ??
            (values.outDir === undefined ? undefined : (0, node_path_1.join)(values.outDir, constants_1.TARGET_FILENAME)),
        object: values.object,
        config: values.config,
    };
};
exports.parseCliArgs = parseCliArgs;
const resolveVault = (flags, config, configPath) => {
    if (flags.vault)
        return flags.vault;
    if (flags.env) {
        const environments = config?.environments;
        if (!environments) {
            throw new Error(`--env "${flags.env}" needs an "environments:" map in ${configPath}`);
        }
        const vault = environments[flags.env];
        if (!vault) {
            throw new Error(`Unknown --env "${flags.env}" (known in ${configPath}: ${Object.keys(environments).join(', ') || 'none'})`);
        }
        return vault;
    }
    return config?.azVault;
};
exports.resolveVault = resolveVault;
// A directory, or a path ending in a separator, means "the default file inside it".
// Check the raw path: resolve() drops the trailing separator.
const fileIn = (path, defaultName) => {
    const absolute = (0, node_path_1.resolve)(path);
    return path.endsWith('/') ||
        path.endsWith(node_path_1.sep) ||
        ((0, node_fs_1.existsSync)(absolute) && (0, node_fs_1.statSync)(absolute).isDirectory())
        ? (0, node_path_1.join)(absolute, defaultName)
        : absolute;
};
const resolvePaths = (flags, config) => ({
    source: fileIn(flags.source ?? config?.completeSourceFilePath ?? '.', constants_1.SOURCE_FILENAME),
    target: fileIn(flags.target ?? config?.completeTargetFilePath ?? '.', constants_1.TARGET_FILENAME),
    objectName: flags.object ?? config?.objectName ?? constants_1.TOP_OBJECT_NAME,
});
exports.resolvePaths = resolvePaths;
