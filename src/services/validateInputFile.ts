import { existsSync } from 'node:fs';
import { assertYamlExtension } from '../utils/readFile';

export const validateSourceFile = (sourceFilePath: string) => {
  assertYamlExtension(sourceFilePath);
  if (!existsSync(sourceFilePath)) {
    throw new Error(`${sourceFilePath} not found`);
  }
};
