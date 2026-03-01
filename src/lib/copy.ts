import { spawn } from 'node:child_process';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

import ora from 'ora';

import { BEETHOVEN_IGNORE_FILENAME } from './constants.js';
import { BeethovenError } from './errors.js';
import { loadIgnorePatterns } from './ignore.js';

interface PatternMatcher {
  type: 'basename' | 'path';
  regex: RegExp;
}

function isCommandNotFound(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    error.code === 'ENOENT'
  );
}

function escapeRegexCharacter(value: string): string {
  return value.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
}

function globToRegex(pattern: string): RegExp {
  let regex = '^';

  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];

    if (char === '*') {
      if (pattern[index + 1] === '*') {
        regex += '.*';
        index += 1;
      } else {
        regex += '[^/]*';
      }
      continue;
    }

    if (char === '?') {
      regex += '[^/]';
      continue;
    }

    regex += escapeRegexCharacter(char);
  }

  regex += '$';
  return new RegExp(regex);
}

function normalizePattern(pattern: string): string | null {
  let normalized = pattern.trim();

  if (normalized.length === 0) {
    return null;
  }

  if (normalized.startsWith('./')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('/')) {
    normalized = normalized.slice(1);
  }

  normalized = normalized.replace(/\\/g, '/').replace(/\/+$/, '');
  return normalized.length > 0 ? normalized : null;
}

function compilePatternMatchers(patterns: string[]): PatternMatcher[] {
  const matchers: PatternMatcher[] = [];

  for (const pattern of patterns) {
    const normalized = normalizePattern(pattern);
    if (!normalized) {
      continue;
    }

    matchers.push({
      type: normalized.includes('/') ? 'path' : 'basename',
      regex: globToRegex(normalized),
    });
  }

  return matchers;
}

function normalizeRelativePath(pathValue: string): string {
  return pathValue.split(sep).join('/');
}

function matchesIgnoredPath(
  relativePath: string,
  entryName: string,
  matchers: PatternMatcher[],
): boolean {
  return matchers.some((matcher) => {
    if (matcher.type === 'path') {
      return matcher.regex.test(relativePath);
    }

    return matcher.regex.test(entryName);
  });
}

async function runCommand(command: string, args: string[]): Promise<void> {
  const child = spawn(command, args, { stdio: 'pipe' });
  let stdout = '';
  let stderr = '';

  if (child.stdout) {
    child.stdout.on('data', (chunk: Buffer | string) => {
      stdout += chunk.toString();
    });
  }

  if (child.stderr) {
    child.stderr.on('data', (chunk: Buffer | string) => {
      stderr += chunk.toString();
    });
  }

  await new Promise<void>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code: number | null, signal: NodeJS.Signals | null) => {
      if (code === 0) {
        resolve();
        return;
      }

      const reason = signal ? `terminated by signal ${signal}` : `exited with code ${code}`;
      const details = stderr.trim() || stdout.trim();
      const message = [`${command} ${args.join(' ')}`, reason, details].filter(Boolean).join(': ');
      reject(new BeethovenError(message));
    });
  });
}

function withTrailingSlash(pathValue: string): string {
  return pathValue.endsWith('/') ? pathValue : `${pathValue}/`;
}

async function removeIgnoredPaths(destinationDir: string, patterns: string[]): Promise<void> {
  const matchers = compilePatternMatchers(patterns);
  if (matchers.length === 0) {
    return;
  }

  const pending: string[] = [destinationDir];

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current) {
      continue;
    }

    const entries = await readdir(current, { withFileTypes: true });

    for (const entry of entries) {
      const entryPath = join(current, entry.name);
      const relativePath = normalizeRelativePath(relative(destinationDir, entryPath));

      if (matchesIgnoredPath(relativePath, entry.name, matchers)) {
        await rm(entryPath, { recursive: true, force: true });
        continue;
      }

      if (entry.isDirectory()) {
        pending.push(entryPath);
      }
    }
  }
}

async function copyWithRsync(sourceDir: string, destinationDir: string, patterns: string[]): Promise<void> {
  const args = ['-a', ...patterns.map((pattern) => `--exclude=${pattern}`), withTrailingSlash(sourceDir), destinationDir];
  await runCommand('rsync', args);
}

async function copyWithCpFallback(
  sourceDir: string,
  destinationDir: string,
  patterns: string[],
): Promise<void> {
  await runCommand('cp', ['-r', join(sourceDir, '.'), destinationDir]);
  await removeIgnoredPaths(destinationDir, patterns);
}

export async function copyDir(sourceDir: string, destinationDir: string): Promise<void> {
  const spinner = ora('Copying workspace files...').start();
  const patterns = Array.from(new Set([...loadIgnorePatterns(sourceDir), BEETHOVEN_IGNORE_FILENAME]));

  try {
    await mkdir(destinationDir, { recursive: true });

    try {
      await copyWithRsync(sourceDir, destinationDir, patterns);
      spinner.succeed('Workspace copied.');
      return;
    } catch (error) {
      if (!isCommandNotFound(error)) {
        throw error;
      }

      spinner.text = 'rsync not found, falling back to cp -r...';
      await copyWithCpFallback(sourceDir, destinationDir, patterns);
      spinner.succeed('Workspace copied.');
    }
  } catch (error) {
    spinner.fail('Workspace copy failed.');

    if (error instanceof BeethovenError) {
      throw error;
    }

    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new BeethovenError(`Failed to copy directory: ${message}`, { cause: error });
  }
}
