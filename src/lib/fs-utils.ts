import { lstat, mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';

import { WORKSPACES_DIR } from './constants.js';

export async function ensureWorkspacesDir(): Promise<string> {
  await mkdir(WORKSPACES_DIR, { recursive: true });
  return WORKSPACES_DIR;
}

export async function dirSize(directory: string): Promise<number> {
  let total = 0;
  const pending = [directory];

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current) {
      continue;
    }

    const entries = await readdir(current, { withFileTypes: true });

    for (const entry of entries) {
      const entryPath = join(current, entry.name);

      if (entry.isDirectory()) {
        pending.push(entryPath);
        continue;
      }

      const stat = await lstat(entryPath);
      total += stat.size;
    }
  }

  return total;
}

export function humanSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  if (unitIndex === 0) {
    return `${Math.floor(value)} ${units[unitIndex]}`;
  }

  const precision = value >= 10 ? 1 : 2;
  return `${value.toFixed(precision)} ${units[unitIndex]}`;
}
