export interface UserInput {
  azVault: string;
  completeSourceFilePath: string;
  completeTargetFilePath: string;
  objectName: string;
}

// azureVault.yaml: everything optional so flags can fill the gaps. `environments` maps --env names to vault names.
export type ConfigFile = Partial<UserInput> & { environments?: Record<string, string> };
