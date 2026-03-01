import { appendFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

import chalk from 'chalk';
import type { Command } from 'commander';

import { META_FILENAME } from '../lib/constants.js';
import { copyDir } from '../lib/copy.js';
import { BeethovenError } from '../lib/errors.js';
import { ensureWorkspacesDir } from '../lib/fs-utils.js';
import { getCurrentBranch, getCurrentRef, runGit } from '../lib/git.js';
import { shortId } from '../lib/id.js';
import type { SpawnOptions, WorkspaceMeta } from '../lib/types.js';
import { nextAlias, writeMeta } from '../lib/workspace.js';

async function ensureInsideGitWorkTree(sourceDir: string): Promise<void> {
  let result: string;

  try {
    result = await runGit(['rev-parse', '--is-inside-work-tree'], {
      cwd: sourceDir,
      trimOutput: true,
    });
  } catch (error) {
    throw new BeethovenError('Current directory is not inside a git work tree.', {
      cause: error,
    });
  }

  if (result !== 'true') {
    throw new BeethovenError('Current directory is not inside a git work tree.');
  }
}

async function appendMetaToExclude(workspaceDir: string): Promise<void> {
  const excludeFilePath = join(workspaceDir, '.git', 'info', 'exclude');
  await appendFile(excludeFilePath, `\n${META_FILENAME}\n`, 'utf8');
}

async function rollbackWorkspace(workspaceDir: string): Promise<void> {
  await rm(workspaceDir, { recursive: true, force: true });
}

function printSpawnSummary(meta: WorkspaceMeta, workspaceDir: string): void {
  const branchLabel = meta.branch ?? '(detached HEAD)';
  const fromRefLabel = meta.from_ref ?? '(none)';

  console.log('');
  console.log(chalk.bold.cyan('Spawned workspace'));
  console.log(`Alias: ${meta.alias}`);
  console.log(`Path: ${workspaceDir}`);
  console.log(`Branch: ${branchLabel}`);
  console.log(`From ref: ${fromRefLabel}`);
  console.log('');
  console.log(chalk.dim('Usage hints:'));
  console.log(chalk.dim(`  bethooven cd ${meta.alias}`));
  console.log(chalk.dim(`  bethooven exec ${meta.alias} <command>`));
}

async function runSpawnCommand(options: SpawnOptions): Promise<void> {
  if (options.create && options.checkout) {
    throw new BeethovenError('Options --create/-b and --checkout/-c cannot be used together.');
  }

  const sourceDir = process.cwd();
  await ensureInsideGitWorkTree(sourceDir);

  const id = shortId();
  const alias = options.alias?.trim() || (await nextAlias(sourceDir));

  if (alias.length === 0) {
    throw new BeethovenError('Workspace alias cannot be empty.');
  }

  const workspacesDir = await ensureWorkspacesDir();
  const workspaceDir = join(workspacesDir, id);
  await mkdir(workspaceDir, { recursive: false });

  let shouldRollback = true;

  try {
    await copyDir(sourceDir, workspaceDir);

    if (options.from) {
      await runGit(['checkout', options.from], { cwd: workspaceDir });
    }

    const fromRef = await getCurrentRef(workspaceDir);
    const fromBranch = await getCurrentBranch(workspaceDir);

    if (options.create) {
      await runGit(['checkout', '-b', options.create], { cwd: workspaceDir });
    } else if (options.checkout) {
      await runGit(['checkout', options.checkout], { cwd: workspaceDir });
    }

    const branch = await getCurrentBranch(workspaceDir);

    const meta: WorkspaceMeta = {
      id,
      alias,
      source: sourceDir,
      created_at: new Date().toISOString(),
      from_ref: fromRef,
      from_branch: fromBranch,
      branch,
    };

    await writeMeta(workspaceDir, meta);
    await appendMetaToExclude(workspaceDir);

    shouldRollback = false;
    printSpawnSummary(meta, workspaceDir);
  } catch (error) {
    if (shouldRollback) {
      try {
        await rollbackWorkspace(workspaceDir);
      } catch (rollbackError) {
        throw new BeethovenError(
          `Spawn failed and rollback failed for workspace at ${workspaceDir}`,
          { cause: rollbackError },
        );
      }
    }

    throw error;
  }
}

export function registerSpawnCommand(program: Command): void {
  program
    .command('spawn')
    .description('Create an isolated workspace copy.')
    .option('-a, --alias <alias>', 'Set a custom workspace alias.')
    .option('--from <ref>', 'Checkout this git ref in the new workspace before capture.')
    .option('-b, --create <branch>', 'Create and checkout a new branch in the workspace.')
    .option('-c, --checkout <branch>', 'Checkout an existing branch in the workspace.')
    .action(async (options: SpawnOptions) => {
      await runSpawnCommand(options);
    });
}

