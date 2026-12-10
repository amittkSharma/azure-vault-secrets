# azure-keyvault-env

Pull secrets from [Azure Key Vault](https://learn.microsoft.com/en-us/azure/key-vault/general/overview) into a local
`.env` file in one command, driven by the `values.yaml` your Helm chart already has.

> Published on npm as `@amittksharma/azure-keyvault-env`. Formerly published as `azure-vault-secrets`. See [Migrating from azure-vault-secrets 0.0.x](#migrating-from-azure-vault-secrets-00x).

```sh
npx @amittksharma/azure-keyvault-env --vault my-vault
# Done! ✨ 30 secrets written to /path/to/project/.env
```

## Contents

- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [The values.yaml file](#the-valuesyaml-file)
- [Command-line options](#command-line-options)
- [Configuration file (azureVault.yaml)](#configuration-file-azurevaultyaml)
- [Environments (--env)](#environments---env)
- [How the .env file is written](#how-the-env-file-is-written)
- [Exit codes](#exit-codes)
- [Integration](#integration)
- [Migrating from azure-vault-secrets 0.0.x](#migrating-from-azure-vault-secrets-00x)
- [Security](#security)
- [Development](#development)

## How it works

1. Reads a mapping of `ENV_VAR_NAME: key-vault-secret-name` from a YAML file (by default the `serviceConfig` object in
   `values.yaml`).
2. Fetches each secret from the Key Vault with your Azure CLI login.
3. Writes them to `.env`, updating keys it manages in place and keeping every other line.

## Requirements

- Node.js 22.22 or later, 24.15 or later, or 26+ (required by the interactive prompts)
- [Azure CLI](https://learn.microsoft.com/en-us/cli/azure/install-azure-cli), signed in (`az login`)
- Read access to the secrets: the **Key Vault Secrets User** role (RBAC vaults) or a `get` secret access policy

## Installation

Run it without installing:

```sh
npx @amittksharma/azure-keyvault-env --help
```

Or add it to a project so everyone uses the same version:

```sh
npm install --save-dev @amittksharma/azure-keyvault-env
# or: yarn add -D @amittksharma/azure-keyvault-env
```

The package installs two equivalent commands: `azure-keyvault-env` and the short `akv-env`
(plus `pullAzureSecrets` for backwards compatibility).

## Quick start

**Interactive (first time):** run it without arguments in a terminal. It asks for the vault, the YAML file with the
secret names, where to write `.env`, and the YAML object name, and offers to save the answers to `azureVault.yaml` so
later runs need no input. Both paths accept a file (any name, e.g. `config/secrets.yml`) or a folder (meaning
`<folder>/values.yaml` and `<folder>/.env`), the same as `--source` and `--target`. Missing output folders are created.

```sh
npx @amittksharma/azure-keyvault-env
```

**Non-interactive (scripts and CI):** pass what you need as flags. Nothing is ever prompted when there is no terminal.

```sh
npx @amittksharma/azure-keyvault-env --vault my-vault --path serviceConfig/values.yaml --outDir .
```

## The values.yaml file

Any file name and location works, but it must end in **`.yaml` or `.yml`** (any case). Each entry under the object
(default `serviceConfig`, change it with `--object`) maps an environment variable name to a Key Vault secret name.
Other top-level keys, such as a Helm `app:` block, are ignored.

```yaml
app:                      # ignored
  replicas: 2

serviceConfig:
  DATABASE_URL: my-service-database-url
  REDIS_KEY: 'shared-redis-key'   # quotes are optional
  CERT_ID: '123'                  # numeric names must be quoted
```

Comments, anchors and Helm-style merge keys work:

```yaml
shared: &shared
  REDIS_KEY: shared-redis-key

serviceConfig:
  <<: *shared             # adds REDIS_KEY
  DATABASE_URL: my-service-database-url
```

The file is checked before anything is fetched, and `az` is never called if a check fails. Every problem is reported in
one run with its line number, and nothing is written.

| Rule | Example error |
| --- | --- |
| Valid YAML, a single document | `values.yaml is not valid YAML: …` |
| No duplicate keys anywhere in the file (all listed, with path and lines) | `Duplicate keys in values.yaml:`<br>`- serviceConfig.KEY_42 (lines 45, 204, 206)` |
| The object exists, is a mapping and is not empty | `values.yaml has no "serviceConfig" object …` / `"serviceConfig" in values.yaml is empty` |
| Variable names: letters, digits and `_` only; not starting with a digit | `line 4: "MY-KEY" contains "-"; variable names may only use letters, digits and _` |
| Values are text, not numbers, booleans, lists, nested objects or empty | `line 2: A: expected a secret name, got a number (123); put it in quotes if it is the secret name` |
| Secret names: letters, digits and `-` only, up to 127 characters (Azure's naming rules) | `line 5: DB: secret name "x; rm -rf ~" contains ";" " " "~"; Key Vault secret names may only use letters, digits and -` |

**Special characters:** apart from letters and digits, the only characters accepted are `_` in variable names and `-` in
secret names. Everything else (spaces, tabs, newlines, quotes, `$ ; & | = # ~` and all other symbols) is rejected, and
the error names the exact character. Variable names can't contain `-` because shells and `docker --env-file` don't
accept it; secret names can't contain `_` because Azure doesn't allow it.

Whether each secret exists in the vault is only known when fetching: missing secrets are listed at the end and the
command exits with `1`.

## Command-line options

| Option | Description | Default |
| --- | --- | --- |
| `--vault <name>` | Key Vault name. Overrides `--env` and `azureVault.yaml`. | from config |
| `--env <name>` | Use the vault mapped to `<name>` under `environments:` in `azureVault.yaml`. | — |
| `--source <path>` | `values.yaml` file, or a directory containing it. Alias: `--path`. | `.` |
| `--target <path>` | `.env` file, or a directory to write `.env` into (a path ending in `/` is a directory). | `.` |
| `--outDir <dir>` | Directory to write `.env` into. | — |
| `--object <name>` | Top-level YAML object that holds the mapping. | `serviceConfig` |
| `--config <file>` | Configuration file (`.yaml`/`.yml`). Must exist when given explicitly. | `./azureVault.yaml` |
| `-h`, `--help` | Show help. | — |
| `-v`, `--version` | Show the installed version. | — |

**Precedence:** flags > `--env` > `azureVault.yaml` > defaults.

**When does it prompt?** Only when no vault is known **and** it runs in an interactive terminal:

- nothing configured and no flags → the full first-run wizard (can save `azureVault.yaml`);
- flags given but no vault → asks for the vault only.

Without a terminal it fails with a clear message instead of waiting for input. Unknown or misspelled flags are rejected.

## Configuration file (azureVault.yaml)

All keys are optional; flags fill in or override anything missing. The file must end in `.yaml` or `.yml`, and every
setting must be text.

| Key | Description |
| --- | --- |
| `azVault` | Vault used when neither `--vault` nor `--env` is given. |
| `objectName` | YAML object holding the mapping (default `serviceConfig`). |
| `completeSourceFilePath` | Path to `values.yaml`. |
| `completeTargetFilePath` | Path to the `.env` file to write. |
| `environments` | Map of environment name → vault name, used by `--env`. |

Paths are resolved **relative to the configuration file itself**, so the file can be committed and works on every
machine and from any working directory. (Absolute paths written by 0.0.x still work.)

```yaml
azVault: my-test-vault
objectName: serviceConfig
completeSourceFilePath: serviceConfig/values.yaml
completeTargetFilePath: .env
environments:
  test: my-test-vault
  stage: my-stage-vault
  prod: my-prod-vault
```

## Environments (--env)

With an `environments:` map in `azureVault.yaml`:

```sh
npx @amittksharma/azure-keyvault-env               # azVault (my-test-vault)
npx @amittksharma/azure-keyvault-env --env stage   # my-stage-vault
npx @amittksharma/azure-keyvault-env --env prod --target .env.prod
npx @amittksharma/azure-keyvault-env --env prod --vault other-vault   # --vault wins
```

An unknown name fails and lists the configured ones.

## How the .env file is written

- **Merged, not appended.** Keys from the mapping are updated in place (keeping their position); duplicates of those keys
  left by older tools are removed. Every other line — your own variables, comments — is kept. Running it twice gives the
  same file.
- **Keys removed from `values.yaml` are not deleted** from `.env`; remove them by hand if needed.
- **Values are quoted** so special characters (`#`, `=`, spaces, quotes) and multiline values such as PEM keys load
  exactly through [dotenv](https://github.com/motdotla/dotenv) and other dotenv-compatible loaders. Values that cannot be
  written safely stop the run with an error instead of corrupting the file. Note that `docker --env-file` does not
  understand quotes.
- **Owner-only permissions.** The file is created with mode `0600`, and an existing `.env` is tightened to `0600`.
- **Secret values are never logged.** Logs contain secret names only.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | All secrets fetched and written. |
| `1` | Anything failed: invalid input or configuration, Azure error, or **some secrets could not be fetched**. Secrets that were fetched are still written; the error lists the missing keys. |

## Integration

### package.json script

```json
{
  "scripts": {
    "pull-secrets": "azure-keyvault-env --path=serviceConfig/values.yaml"
  }
}
```

Arguments after the script name are passed through, so with an `environments:` map:

```sh
yarn pull-secrets              # default vault
yarn pull-secrets --env=stage  # npm: npm run pull-secrets -- --env=stage
```

### Replacing a custom "create .env from values.yaml" script

Many teams have a script that loops over `values.yaml` and calls `az keyvault secret show`. The common flags map
directly:

| Typical script | azure-keyvault-env |
| --- | --- |
| `--path=serviceConfig/values.yaml` | `--path=serviceConfig/values.yaml` |
| `--outDir=out` | `--outDir=out` |
| `--env=stage` with vault names hard-coded in the script | `--env=stage` with an `environments:` map in `azureVault.yaml` |

Existing `.env` files keep working: managed keys are updated in place, other lines (including marker comments from the
old script) are kept.

### GitHub Actions

```yaml
permissions:
  id-token: write
  contents: read
steps:
  - uses: actions/checkout@v4
  - uses: azure/login@v2
    with:
      client-id: ${{ secrets.AZURE_CLIENT_ID }}
      tenant-id: ${{ secrets.AZURE_TENANT_ID }}
      subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}
  - run: npx @amittksharma/azure-keyvault-env --env test
```

### Azure Pipelines

```yaml
- task: AzureCLI@2
  inputs:
    azureSubscription: my-service-connection
    scriptType: bash
    scriptLocation: inlineScript
    inlineScript: npx @amittksharma/azure-keyvault-env --env test
```

## Migrating from azure-vault-secrets 0.0.x

| 0.0.x | 0.1.0 |
| --- | --- |
| `npm i azure-vault-secrets` | `npm i @amittksharma/azure-keyvault-env` |
| `pullAzureSecrets` (did not install correctly) | `azure-keyvault-env` / `akv-env` (`pullAzureSecrets` still works) |
| Values written unquoted, appended on every run | Values quoted; keys updated in place |
| Exit code `0` even when secrets failed | Exit code `1` on any failure |
| `azureVault.yaml` stored absolute paths | Relative to the config file (old absolute paths still work) |
| Always interactive without a config | Flags for non-interactive use; `--env` profiles |

Your existing `azureVault.yaml` and `values.yaml` work unchanged. The first run rewrites the managed keys in `.env` in the
new quoted format and removes the duplicates older versions appended.

## Security

- `az` is called without a shell, and vault and secret names are validated against Azure's naming rules before any call,
  so values from `values.yaml` cannot inject shell commands.
- `.env` is owner-only (`0600`) and should be in `.gitignore`.
- Secret values never appear in logs.

## Development

```sh
npm ci
npm run build      # compile to build/
npm test           # node:test
npm run lint       # Biome (lint) + Prettier (format check)
npm run lint:fix
npm run types      # tsc --noEmit
```

## License

MIT
