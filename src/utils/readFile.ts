import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import type { UserInput } from '../types';

export const readConfigFile = (fileName: string): UserInput | undefined => {
  const filePath = path.join(process.cwd(), fileName);

  if (!existsSync(filePath)) {
    return undefined;
  }

  // A broken config is an error, not a reason to silently fall back to the prompts.
  try {
    return parse(readFileSync(filePath, 'utf-8'));
  } catch (error) {
    throw new Error(`Failed to read ${filePath}: ${(error as Error).message}`);
  }
};
