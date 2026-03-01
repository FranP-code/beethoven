export interface WorkspaceMeta {
  id: string;
  alias: string;
  source: string;
  created_at: string;
  from_ref: string | null;
  from_branch: string | null;
  branch: string | null;
}

export interface SpawnOptions {
  alias?: string;
  from?: string;
  create?: string;
  checkout?: string;
}

export interface OpenOptions {
  editor?: string;
}

export interface PatchOptions {
  dryRun?: boolean;
}

export interface ForceOptions {
  force?: boolean;
}
