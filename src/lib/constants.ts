import { homedir } from 'node:os';
import { join } from 'node:path';

export const BETHOOVEN_HOME_DIR = join(homedir(), '.bethooven');
export const WORKSPACES_DIR = join(BETHOOVEN_HOME_DIR, 'workspaces');

export const CD_SENTINEL = '__bethooven_cd:';
export const EXEC_SENTINEL = '__bethooven_exec:';

export const DEFAULT_EDITOR = 'cursor';

export const META_FILENAME = '.beethoven-meta.json';
export const BEETHOVEN_IGNORE_FILENAME = '.beethovenignore';

export const DEFAULT_IGNORE_PATTERNS: string[] = [
  'node_modules',
  '.next',
  '.nuxt',
  'dist',
  'build',
  '.turbo',
  '.cache',
  '.parcel-cache',
  '__pycache__',
  '.pytest_cache',
  'venv',
  '.venv',
  'env',
  'target',
  'vendor',
  '.gradle',
  '.idea',
  '.DS_Store',
  '*.pyc',
  '.terraform',
  '.angular',
  'coverage',
  '.svelte-kit',
  'out',
  '.vercel',
  '.netlify',
];
