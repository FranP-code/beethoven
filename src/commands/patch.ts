import type { Command } from 'commander';

import { BeethovenError } from '../lib/errors.js';
import { runGit } from '../lib/git.js';
import type { PatchOptions } from '../lib/types.js';
import { resolveWorkspace } from '../lib/workspace.js';

const AUTO_COMMIT_MESSAGE = 'bethooven: auto-commit uncommitted changes';

async function hasWorkspaceChanges(workspaceDir: string): Promise<boolean> {
  const status = await runGit(['status', '--porcelain'], { cwd: workspaceDir });
  return status.trim().length > 0;
}

async function autoCommitIfDirty(workspaceDir: string): Promise<void> {
  if (!(await hasWorkspaceChanges(workspaceDir))) {
    return;
  }

  await runGit(['add', '-A'], { cwd: workspaceDir });
  await runGit(['commit', '-m', AUTO_COMMIT_MESSAGE], { cwd: workspaceDir });
}

async function applyPatchToSource(patch: string, sourceDir: string, workspaceId: string): Promise<void> {
  try {
    await runGit(['apply', '--stat', '-'], { cwd: sourceDir, input: patch });
    await runGit(['apply', '-'], { cwd: sourceDir, input: patch });
  } catch (error) {
    throw new BeethovenError(
      `Failed to apply patch. Try: bethooven patch --dry-run ${workspaceId} | git apply --3way`,
      { cause: error },
    );
  }
}

async function runPatchCommand(aliasOrId: string, options: PatchOptions): Promise<void> {
  const workspace = await resolveWorkspace(aliasOrId);
  const sourceDir = workspace.meta.source.trim();
  const fromRef = workspace.meta.from_ref?.trim();

  if (!sourceDir) {
    throw new BeethovenError('Workspace metadata is missing source; cannot run patch.');
  }

  if (!fromRef) {
    throw new BeethovenError('Workspace metadata is missing from_ref; cannot run patch.');
  }

  await autoCommitIfDirty(workspace.dir);
  const patch = await runGit(['diff', `${fromRef}..HEAD`], { cwd: workspace.dir });

  if (options.dryRun) {
    process.stdout.write(patch);
    return;
  }

  await applyPatchToSource(patch, sourceDir, workspace.id);
}

export function registerPatchCommand(program: Command): void {
  program
    .command('patch <aliasOrId>')
    .description('Generate and apply workspace changes back to the source repository.')
    .option('--dry-run', 'Print the generated patch instead of applying it.')
    .action(async (aliasOrId: string, options: PatchOptions) => {
      await runPatchCommand(aliasOrId, options);
    });
}
