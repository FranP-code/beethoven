import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { BEETHOVEN_IGNORE_FILENAME, DEFAULT_IGNORE_PATTERNS } from './constants.js';

function parseIgnoreFile(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
}

export function loadIgnorePatterns(sourceDir: string): string[] {
  const patterns = [...DEFAULT_IGNORE_PATTERNS];
  const ignoreFilePath = join(sourceDir, BEETHOVEN_IGNORE_FILENAME);

  if (!existsSync(ignoreFilePath)) {
    return patterns;
  }

  const fileContent = readFileSync(ignoreFilePath, 'utf8');
  return patterns.concat(parseIgnoreFile(fileContent));
}
