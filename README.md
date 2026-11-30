# azure-keyvault-env

> Formerly published as `azure-vault-secrets`.

## Introduction

This module "azure-keyvault-env" will enhance the developer experience working with [Azure Key Vault](https://learn.microsoft.com/en-us/azure/key-vault/general/overview). This module will fetch secrets from the azure key vault and create a environment (.env) file.

In order to use this module, there are few pre-requisites that must be observed on the development/deployment machines

### Pre-requisites

- Must have Azure subscription or Azure free account
- Install Azure CLI, [Installation Guide](https://learn.microsoft.com/en-us/cli/azure/install-azure-cli)

### Features

- Enhance developer experience
- Minimum mandatory input from the user
- Re-running updates the keys it manages in place; any other lines in an existing .env are kept
- Values are quoted so multiline secrets (e.g. PEM keys) and special characters survive
- Secret keys should be present in yaml format, in "values.yaml" file
- An environment file (.env) file will be created for the secret values

### Usage

```sh
npx azure-keyvault-env
# or, once installed: akv-env
```

The command exits with a non-zero code if anything fails, including when some secrets could not be fetched.

### Parameters

Only a minimal set of input is required by the module to complete it's task effectively and efficiently. The module also provides hints and will work with default values in case optional parameters are not provided.

| S.No | Parameter Name  | Input     | Default Value          | Description                                                                                                                                                                                                                                           |
| ---- | --------------- | --------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.   | Vault Name      | Mandatory | -                      | Name of the azure key vault from where secrets will be fetched                                                                                                                                                                                        |
| 2.   | Source Location | Optional  | Project root directory | It is the location of the yaml file that contains the secret keys. If the location is not provided the module will look for "values.yaml" file in project root directory. <b>Note:</b> The secret keys must be present in the file name "values.yaml" |
| 3.   | Target Location | Optional  | Project root directory | It is the location of .env file creation, if location is not provided the file will be created in the root directory|
| 4.   | Object Name     | Optional  | serviceConfig| This is the top object under which other secret keys are present                                                              |

### Configuration

- The package also works with a configuration file 'azureVault.yaml'
- Package will ask user confirmation, if provided the configuration file will be created in the root directory
- Paths in the configuration file are relative to the project root, so it can be committed and shared with the team
- If the configuration file is present no questions will be asked

### License

MIT
