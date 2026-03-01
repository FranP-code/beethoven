import { rm as removeDir } from 'node:fs/promises';

import chalk from 'chalk';
import type { Command } from 'commander';
import inquirer from 'inquirer';

import type { ForceOptions } from '../lib/types.js';
import { listWorkspaces } from '../lib/workspace.js';

interface CleanupPromptAnswer {
  shouldRemoveAll: boolean;
}

function printRemovalList(workspaces: Awaited<ReturnType<typeof listWorkspaces>>): void {
  console.log('The following workspaces will be removed:');
  for (const workspace of workspaces) {
    console.log(`- ${workspace.meta.alias} (${workspace.id})`);
  }
}

async function confirmCleanup(): Promise<boolean> {
  const answer = await inquirer.prompt<CleanupPromptAnswer>([
    {
      type: 'confirm',
      name: 'shouldRemoveAll',
      message: 'Remove all listed workspaces?',
      default: false,
    },
  ]);

  return answer.shouldRemoveAll;
}

async function runCleanupCommand(options: ForceOptions): Promise<void> {
  const workspaces = await listWorkspaces();

  if (workspaces.length === 0) {
    console.log(chalk.dim('No workspaces found.'));
    return;
  }

  if (!options.force) {
    printRemovalList(workspaces);
    const shouldRemoveAll = await confirmCleanup();
    if (!shouldRemoveAll) {
      return;
    }
  }

  for (const [index, workspace] of workspaces.entries()) {
    await removeDir(workspace.dir, { recursive: true, force: true });
    console.log(`Removed workspace ${index + 1}/${workspaces.length}: ${workspace.id} (${workspace.meta.alias})`);
  }
}

export function registerCleanupCommand(program: Command): void {
  program
    .command('cleanup')
    .description('Remove all managed workspaces.')
    .option('-f, --force', 'Remove all workspaces without confirmation.')
    .action(async (options: ForceOptions) => {
      await runCleanupCommand(options);
    });
}
