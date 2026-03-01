import { rm as removeDir } from 'node:fs/promises';

import inquirer from 'inquirer';
import type { Command } from 'commander';

import { runGit } from '../lib/git.js';
import type { ForceOptions } from '../lib/types.js';
import { resolveWorkspace } from '../lib/workspace.js';

interface RemovePromptAnswer {
  shouldRemove: boolean;
}

async function hasWorkspaceChanges(workspaceDir: string): Promise<boolean> {
  const status = await runGit(['status', '--porcelain'], { cwd: workspaceDir });
  return status.trim().length > 0;
}

async function confirmWorkspaceRemoval(workspaceId: string): Promise<boolean> {
  const answer = await inquirer.prompt<RemovePromptAnswer>([
    {
      type: 'confirm',
      name: 'shouldRemove',
      message: `Workspace ${workspaceId} has uncommitted changes. Remove anyway?`,
      default: false,
    },
  ]);

  return answer.shouldRemove;
}

async function runRmCommand(aliasOrId: string, options: ForceOptions): Promise<void> {
  const workspace = await resolveWorkspace(aliasOrId);

  if (!options.force && (await hasWorkspaceChanges(workspace.dir))) {
    const shouldRemove = await confirmWorkspaceRemoval(workspace.id);
    if (!shouldRemove) {
      return;
    }
  }

  await removeDir(workspace.dir, { recursive: true, force: true });
  console.log(`Removed workspace ${workspace.id} (${workspace.meta.alias}).`);
}

export function registerRmCommand(program: Command): void {
  program
    .command('rm <aliasOrId>')
    .description('Remove a workspace by alias or ID.')
    .option('-f, --force', 'Remove without confirmation, even if the workspace is dirty.')
    .action(async (aliasOrId: string, options: ForceOptions) => {
      await runRmCommand(aliasOrId, options);
    });
}
