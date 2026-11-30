# Changelog

All notable changes to this project will be documented in this file. See [commit-and-tag-version](https://github.com/absolute-version/commit-and-tag-version) for commit guidelines.

## 0.1.3 (2026-12-01)


### Features

* duplicate keys are listed by name, full path and line numbers (e.g. `serviceConfig.KEY_42 (lines 45, 204, 206)`), all in one run, anywhere in the file
* every entry error includes its line number
* special-character errors name the exact characters found (shown escaped, so tabs and newlines are visible)


### Bug Fixes

* the special-character rule is stated explicitly: only `_` in variable names and `-` in secret names are allowed besides letters and digits; covered by a test for every printable special character plus space, tab and newline

## 0.1.2 (2026-12-01)


### Features

* YAML files (the secrets file and `--config`) must end in `.yaml` or `.yml`
* Helm-style merge keys (`<<: *anchor`) are supported in the secrets file
* `azureVault.yaml` settings are checked to be text


### Bug Fixes

* clear messages for non-text values: numbers (with a hint to quote them), booleans, empty values, lists and nested objects; previously e.g. `"[object Object]" is not a valid Key Vault secret name`
* error for a missing secrets file reads `<path> not found`

## 0.1.1 (2026-12-01)


### Bug Fixes

* interactive setup accepts any YAML file name and location (file or folder), like `--source`; previously it always looked for `<folder>/values.yaml`
* interactive setup creates missing nested output folders and no longer saves a configuration pointing to a missing file
* the published package contains only `build/`, README, LICENSE and CHANGELOG (no editor, lint or TypeScript config files)

## 0.1.0 (2026-11-30)


### ⚠ BREAKING CHANGES

* package renamed from `azure-vault-secrets` to `azure-keyvault-env`; commands are now `azure-keyvault-env` and `akv-env` (`pullAzureSecrets` kept as an alias) ([38f52ea](https://github.com/amittkSharma/azure-vault-secrets/commit/38f52ea5aae7a3c8d3055d38ee6b99c1f700b10e))
* the process exits with code `1` on any failure, including when some secrets could not be fetched ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* `.env` values are now written quoted and managed keys are updated in place instead of appended ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* paths in `azureVault.yaml` are resolved relative to the configuration file (absolute paths still work) ([00499ef](https://github.com/amittkSharma/azure-vault-secrets/commit/00499ef08b5ee00dbc9d063477fd2ec666e7ee83))


### Features

* command-line flags `--vault`, `--source`/`--path`, `--target`, `--outDir`, `--object`, `--config`, `--help` for non-interactive use ([00499ef](https://github.com/amittkSharma/azure-vault-secrets/commit/00499ef08b5ee00dbc9d063477fd2ec666e7ee83))
* `--env <name>` selects the vault from an `environments:` map in `azureVault.yaml` ([00499ef](https://github.com/amittkSharma/azure-vault-secrets/commit/00499ef08b5ee00dbc9d063477fd2ec666e7ee83))
* prompt only when no vault is known and the terminal is interactive; never hang in CI ([00499ef](https://github.com/amittkSharma/azure-vault-secrets/commit/00499ef08b5ee00dbc9d063477fd2ec666e7ee83))
* validate `values.yaml` (missing/empty object, invalid variable or secret names) with clear errors ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* report all secrets that could not be fetched, while still writing the ones that were ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))


### Bug Fixes

* `bin` pointed to an invalid path, so the CLI could not be run after install ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* compiled output required `tslib`, which was only a devDependency ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* shell injection: `az` is now called without a shell and vault/secret names are validated ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* re-running appended duplicate keys to `.env` ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* multiline and special-character values (e.g. PEM keys, `#`) corrupted `.env` ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* `azureVault.yaml` stored absolute paths and could not be shared ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* file writes were not awaited and errors were swallowed ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* `.env` is written with owner-only permissions (`0600`) ([00499ef](https://github.com/amittkSharma/azure-vault-secrets/commit/00499ef08b5ee00dbc9d063477fd2ec666e7ee83))
* README typo ("Project toot directory") ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))


### Chores

* replace ESLint (unpublished `eslint-prettier-configs`) with Biome for linting; keep Prettier for formatting ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))
* add tests (`node:test`) and a `types` script ([4753c64](https://github.com/amittkSharma/azure-vault-secrets/commit/4753c649d4f2c426f2dd9107c75aacf1bc3818ae))

## 0.0.6 (2024-07-27)


### Features

* add user input for top object name ([7a1a95f](https://github.com/amittkSharma/azure-vault-secrets/commit/7a1a95fda51b853de56c1e885d4a67b76ba3b246))
* added npm ignore fle ([645203a](https://github.com/amittkSharma/azure-vault-secrets/commit/645203a5327ee885efa0689ad224b22553dea887))
* adding bin command to the package ([0b50c7f](https://github.com/amittkSharma/azure-vault-secrets/commit/0b50c7f5c832defbaa8f4ad57dd36daef1f37200))
* asking user input and validating it. ([5e38ae4](https://github.com/amittkSharma/azure-vault-secrets/commit/5e38ae4dda880784a15ca77b76bd7c6ce245ae2c))
* first end to end implementation for getting secrets ([bd99dec](https://github.com/amittkSharma/azure-vault-secrets/commit/bd99deccdb516f73063053251769aa3d67894e69))
* package to work with configuration file ([3cd1917](https://github.com/amittkSharma/azure-vault-secrets/commit/3cd19174d0131626e645a043d18f4e33dda7264d))
* solution setup for the package ([aeab1f3](https://github.com/amittkSharma/azure-vault-secrets/commit/aeab1f3dcc145dc3f4f95e2d808bab148acd855b))
* verify source dir and file existence. verify and create target dir ([257409b](https://github.com/amittkSharma/azure-vault-secrets/commit/257409b22883fa8fc0649defe86deedf5fd04b99))


### Bug Fixes

* build path ([513ec7a](https://github.com/amittkSharma/azure-vault-secrets/commit/513ec7a279054237bfead6182fd27cf30ebd6ca2))
* log dependencies ([68fca6b](https://github.com/amittkSharma/azure-vault-secrets/commit/68fca6b9d46d77922f00cb648257ee19693ed627))
* package json errors ([a6a0577](https://github.com/amittkSharma/azure-vault-secrets/commit/a6a0577f14cfd30c91ca43cdf4434f2733b405a2))
* refactoring and user inputs ([0c0b090](https://github.com/amittkSharma/azure-vault-secrets/commit/0c0b09001b257fee0d893ee2f2f7ea66c0649787))
* the name of the config to fetch the secret name ([d4ee2eb](https://github.com/amittkSharma/azure-vault-secrets/commit/d4ee2ebf3f632d57b5981f708bc0d5cfba6f6dd6))

## 0.0.5 (2024-07-08)


### Features

* added npm ignore fle ([645203a](https://github.com/amittkSharma/azure-vault-secrets/commit/645203a5327ee885efa0689ad224b22553dea887))
* adding bin command to the package ([0b50c7f](https://github.com/amittkSharma/azure-vault-secrets/commit/0b50c7f5c832defbaa8f4ad57dd36daef1f37200))
* asking user input and validating it. ([5e38ae4](https://github.com/amittkSharma/azure-vault-secrets/commit/5e38ae4dda880784a15ca77b76bd7c6ce245ae2c))
* first end to end implementation for getting secrets ([bd99dec](https://github.com/amittkSharma/azure-vault-secrets/commit/bd99deccdb516f73063053251769aa3d67894e69))
* solution setup for the package ([aeab1f3](https://github.com/amittkSharma/azure-vault-secrets/commit/aeab1f3dcc145dc3f4f95e2d808bab148acd855b))
* verify source dir and file existence. verify and create target dir ([257409b](https://github.com/amittkSharma/azure-vault-secrets/commit/257409b22883fa8fc0649defe86deedf5fd04b99))


### Bug Fixes

* build path ([513ec7a](https://github.com/amittkSharma/azure-vault-secrets/commit/513ec7a279054237bfead6182fd27cf30ebd6ca2))
* log dependencies ([68fca6b](https://github.com/amittkSharma/azure-vault-secrets/commit/68fca6b9d46d77922f00cb648257ee19693ed627))
* package json errors ([a6a0577](https://github.com/amittkSharma/azure-vault-secrets/commit/a6a0577f14cfd30c91ca43cdf4434f2733b405a2))
* refactoring and user inputs ([0c0b090](https://github.com/amittkSharma/azure-vault-secrets/commit/0c0b09001b257fee0d893ee2f2f7ea66c0649787))
* the name of the config to fetch the secret name ([d4ee2eb](https://github.com/amittkSharma/azure-vault-secrets/commit/d4ee2ebf3f632d57b5981f708bc0d5cfba6f6dd6))

## 0.0.4 (2024-07-08)


### Features

* added npm ignore fle ([645203a](https://github.com/amittkSharma/azure-vault-secrets/commit/645203a5327ee885efa0689ad224b22553dea887))
* asking user input and validating it. ([5e38ae4](https://github.com/amittkSharma/azure-vault-secrets/commit/5e38ae4dda880784a15ca77b76bd7c6ce245ae2c))
* first end to end implementation for getting secrets ([bd99dec](https://github.com/amittkSharma/azure-vault-secrets/commit/bd99deccdb516f73063053251769aa3d67894e69))
* solution setup for the package ([aeab1f3](https://github.com/amittkSharma/azure-vault-secrets/commit/aeab1f3dcc145dc3f4f95e2d808bab148acd855b))
* verify source dir and file existence. verify and create target dir ([257409b](https://github.com/amittkSharma/azure-vault-secrets/commit/257409b22883fa8fc0649defe86deedf5fd04b99))


### Bug Fixes

* build path ([513ec7a](https://github.com/amittkSharma/azure-vault-secrets/commit/513ec7a279054237bfead6182fd27cf30ebd6ca2))
* log dependencies ([68fca6b](https://github.com/amittkSharma/azure-vault-secrets/commit/68fca6b9d46d77922f00cb648257ee19693ed627))
* package json errors ([a6a0577](https://github.com/amittkSharma/azure-vault-secrets/commit/a6a0577f14cfd30c91ca43cdf4434f2733b405a2))
* refactoring and user inputs ([0c0b090](https://github.com/amittkSharma/azure-vault-secrets/commit/0c0b09001b257fee0d893ee2f2f7ea66c0649787))

## 0.0.3 (2024-07-08)


### Features

* added npm ignore fle ([645203a](https://github.com/amittkSharma/azure-vault-secrets/commit/645203a5327ee885efa0689ad224b22553dea887))
* asking user input and validating it. ([5e38ae4](https://github.com/amittkSharma/azure-vault-secrets/commit/5e38ae4dda880784a15ca77b76bd7c6ce245ae2c))
* first end to end implementation for getting secrets ([bd99dec](https://github.com/amittkSharma/azure-vault-secrets/commit/bd99deccdb516f73063053251769aa3d67894e69))
* solution setup for the package ([aeab1f3](https://github.com/amittkSharma/azure-vault-secrets/commit/aeab1f3dcc145dc3f4f95e2d808bab148acd855b))
* verify source dir and file existence. verify and create target dir ([257409b](https://github.com/amittkSharma/azure-vault-secrets/commit/257409b22883fa8fc0649defe86deedf5fd04b99))


### Bug Fixes

* build path ([513ec7a](https://github.com/amittkSharma/azure-vault-secrets/commit/513ec7a279054237bfead6182fd27cf30ebd6ca2))
* log dependencies ([68fca6b](https://github.com/amittkSharma/azure-vault-secrets/commit/68fca6b9d46d77922f00cb648257ee19693ed627))
* package json errors ([a6a0577](https://github.com/amittkSharma/azure-vault-secrets/commit/a6a0577f14cfd30c91ca43cdf4434f2733b405a2))
* refactoring and user inputs ([0c0b090](https://github.com/amittkSharma/azure-vault-secrets/commit/0c0b09001b257fee0d893ee2f2f7ea66c0649787))

## 0.0.2 (2024-07-08)


### Features

* added npm ignore fle ([645203a](https://github.com/amittkSharma/azure-vault-secrets/commit/645203a5327ee885efa0689ad224b22553dea887))
* asking user input and validating it. ([5e38ae4](https://github.com/amittkSharma/azure-vault-secrets/commit/5e38ae4dda880784a15ca77b76bd7c6ce245ae2c))
* first end to end implementation for getting secrets ([bd99dec](https://github.com/amittkSharma/azure-vault-secrets/commit/bd99deccdb516f73063053251769aa3d67894e69))
* solution setup for the package ([aeab1f3](https://github.com/amittkSharma/azure-vault-secrets/commit/aeab1f3dcc145dc3f4f95e2d808bab148acd855b))
* verify source dir and file existence. verify and create target dir ([257409b](https://github.com/amittkSharma/azure-vault-secrets/commit/257409b22883fa8fc0649defe86deedf5fd04b99))


### Bug Fixes

* build path ([513ec7a](https://github.com/amittkSharma/azure-vault-secrets/commit/513ec7a279054237bfead6182fd27cf30ebd6ca2))
* refactoring and user inputs ([0c0b090](https://github.com/amittkSharma/azure-vault-secrets/commit/0c0b09001b257fee0d893ee2f2f7ea66c0649787))

## 0.0.1 (2024-06-22)
