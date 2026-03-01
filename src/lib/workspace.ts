import type { Dirent } from 'node:fs';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';

import { META_FILENAME, WORKSPACES_DIR } from './constants.js';
import { BeethovenError } from './errors.js';
import type { WorkspaceMeta } from './types.js';

export interface WorkspaceRecord {
  id: string;
  dir: string;
  meta: WorkspaceMeta;
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNullableString(value: unknown): value is string | null {
  return value === null || isString(value);
}

function isErrnoWithCode(error: unknown, code: string): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    error.code === code
  );
}

function escapeRegex(value: string): string {
  return value.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
}

function parseWorkspaceMeta(content: string, sourcePath: string): WorkspaceMeta {
  let parsed: unknown;

  try {
    parsed = JSON.parse(content);
  } catch (error) {
    throw new BeethovenError(`Invalid workspace metadata JSON in ${sourcePath}`, { cause: error });
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BeethovenError(`Invalid workspace metadata in ${sourcePath}`);
  }

  const candidate = parsed as Record<string, unknown>;

  if (!isString(candidate.id) || candidate.id.length === 0) {
    throw new BeethovenError(`Invalid workspace metadata field "id" in ${sourcePath}`);
  }

  if (!isString(candidate.alias) || candidate.alias.length === 0) {
    throw new BeethovenError(`Invalid workspace metadata field "alias" in ${sourcePath}`);
  }

  if (!isString(candidate.source) || candidate.source.length === 0) {
    throw new BeethovenError(`Invalid workspace metadata field "source" in ${sourcePath}`);
  }

  if (!isString(candidate.created_at) || candidate.created_at.length === 0) {
    throw new BeethovenError(`Invalid workspace metadata field "created_at" in ${sourcePath}`);
  }

  if (!isNullableString(candidate.from_ref)) {
    throw new BeethovenError(`Invalid workspace metadata field "from_ref" in ${sourcePath}`);
  }

  if (!isNullableString(candidate.from_branch)) {
    throw new BeethovenError(`Invalid workspace metadata field "from_branch" in ${sourcePath}`);
  }

  if (!isNullableString(candidate.branch)) {
    throw new BeethovenError(`Invalid workspace metadata field "branch" in ${sourcePath}`);
  }

  return {
    id: candidate.id,
    alias: candidate.alias,
    source: candidate.source,
    created_at: candidate.created_at,
    from_ref: candidate.from_ref,
    from_branch: candidate.from_branch,
    branch: candidate.branch,
  };
}

function getMetaPath(workspaceDir: string): string {
  return join(workspaceDir, META_FILENAME);
}

export async function readMeta(workspaceDir: string): Promise<WorkspaceMeta> {
  const metaPath = getMetaPath(workspaceDir);

  let content: string;

  try {
    content = await readFile(metaPath, 'utf8');
  } catch (error) {
    if (isErrnoWithCode(error, 'ENOENT')) {
      throw new BeethovenError(`Workspace metadata not found: ${metaPath}`);
    }

    throw new BeethovenError(`Failed to read workspace metadata: ${metaPath}`, {
      cause: error,
    });
  }

  return parseWorkspaceMeta(content, metaPath);
}

export async function writeMeta(workspaceDir: string, meta: WorkspaceMeta): Promise<void> {
  const metaPath = getMetaPath(workspaceDir);

  try {
    await writeFile(metaPath, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
  } catch (error) {
    throw new BeethovenError(`Failed to write workspace metadata: ${metaPath}`, {
      cause: error,
    });
  }
}

export async function listWorkspaces(): Promise<WorkspaceRecord[]> {
  let entries: Dirent[];

  try {
    entries = await readdir(WORKSPACES_DIR, { withFileTypes: true });
  } catch (error) {
    if (isErrnoWithCode(error, 'ENOENT')) {
      return [];
    }

    throw new BeethovenError(`Failed to list workspaces in ${WORKSPACES_DIR}`, {
      cause: error,
    });
  }

  const directoryEntries = entries
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  const workspaces: WorkspaceRecord[] = [];

  for (const entry of directoryEntries) {
    const workspaceDir = join(WORKSPACES_DIR, entry.name);
    const meta = await readMeta(workspaceDir);

    workspaces.push({
      id: entry.name,
      dir: workspaceDir,
      meta,
    });
  }

  return workspaces;
}

export async function resolveWorkspace(aliasOrId: string): Promise<WorkspaceRecord> {
  const target = aliasOrId.trim();

  if (target.length === 0) {
    throw new BeethovenError('Workspace selector cannot be empty.');
  }

  const workspaces = await listWorkspaces();

  const aliasMatches = workspaces.filter((workspace) => workspace.meta.alias === target);
  if (aliasMatches.length === 1) {
    return aliasMatches[0];
  }

  if (aliasMatches.length > 1) {
    throw new BeethovenError(
      `Ambiguous workspace alias "${target}". Matching IDs: ${aliasMatches.map((item) => item.id).join(', ')}`,
    );
  }

  const idMatches = workspaces.filter((workspace) => workspace.id === target || workspace.meta.id === target);
  if (idMatches.length === 1) {
    return idMatches[0];
  }

  const prefixMatches = workspaces.filter((workspace) => workspace.id.startsWith(target));
  if (prefixMatches.length === 1) {
    return prefixMatches[0];
  }

  if (prefixMatches.length > 1) {
    throw new BeethovenError(
      `Ambiguous workspace ID prefix "${target}". Matching IDs: ${prefixMatches.map((item) => item.id).join(', ')}`,
    );
  }

  throw new BeethovenError(`Workspace not found for selector: ${target}`);
}

export async function nextAlias(sourceDir: string): Promise<string> {
  const sourceBaseName = basename(resolve(sourceDir)) || 'workspace';
  const aliasPattern = new RegExp(`^${escapeRegex(sourceBaseName)}_(\\d+)$`);

  const workspaces = await listWorkspaces();
  let maxAliasNumber = 0;

  for (const workspace of workspaces) {
    const match = aliasPattern.exec(workspace.meta.alias);
    if (!match) {
      continue;
    }

    const value = Number.parseInt(match[1], 10);
    if (!Number.isNaN(value) && value > maxAliasNumber) {
      maxAliasNumber = value;
    }
  }

  return `${sourceBaseName}_${maxAliasNumber + 1}`;
}
