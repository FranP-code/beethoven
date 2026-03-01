import chalk from 'chalk';
import Table from 'cli-table3';
import type { Command } from 'commander';

import { dirSize, humanSize } from '../lib/fs-utils.js';
import { listWorkspaces } from '../lib/workspace.js';

function formatCreatedAt(createdAt: string): string {
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.valueOf())) {
    return createdAt;
  }

  return parsed.toISOString();
}

async function runListCommand(): Promise<void> {
  const workspaces = await listWorkspaces();

  if (workspaces.length === 0) {
    console.log(chalk.dim('No workspaces found.'));
    return;
  }

  const table = new Table({
    head: ['ALIAS', 'ID', 'BRANCH', 'SIZE', 'CREATED'],
    style: {
      head: ['cyan'],
      border: [],
    },
  });

  const rows = await Promise.all(
    workspaces.map(async (workspace) => {
      const size = await dirSize(workspace.dir);

      return [
        workspace.meta.alias,
        workspace.id,
        workspace.meta.branch ?? '',
        humanSize(size),
        formatCreatedAt(workspace.meta.created_at),
      ];
    }),
  );

  table.push(...rows);
  console.log(table.toString());
}

export function registerListCommand(program: Command): void {
  program
    .command('list')
    .alias('ls')
    .description('List existing workspaces.')
    .action(async () => {
      await runListCommand();
    });
}
