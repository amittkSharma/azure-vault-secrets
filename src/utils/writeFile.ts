import * as path from 'node:path';
import writeYamlFile from 'write-yaml-file';

export const writeFile = async (fileName: string, content: object) => {
  const filePath = path.join(process.cwd(), fileName);
  try {
    await writeYamlFile(filePath, content);
  } catch (error) {
    throw new Error(`Failed to create ${filePath}: ${(error as Error).message}`);
  }
};
