import ora from 'ora';
import type { Command } from 'commander';

import { BeethovenError } from '../lib/errors.js';
import { runGit } from '../lib/git.js';
import { resolveWorkspace } from '../lib/workspace.js';

async function runPushCommand(aliasOrId: string): Promise<void> {
  const workspace = await resolveWorkspace(aliasOrId);
  const branch = workspace.meta.branch?.trim();

  if (!branch) {
    throw new BeethovenError('Workspace metadata is missing branch; cannot run push.');
  }

  const spinner = ora(`Pushing ${branch} to origin...`).start();

  try {
    await runGit(['push', '-u', 'origin', branch], {
      cwd: workspace.dir,
      stdio: 'inherit',
    });
    spinner.succeed(`Pushed ${branch} to origin.`);
  } catch (error) {
    spinner.fail(`Failed to push ${branch} to origin.`);
    throw error;
  }
}

export function registerPushCommand(program: Command): void {
  program
    .command('push <aliasOrId>')
    .description('Push the workspace branch to origin.')
    .action(async (aliasOrId: string) => {
      await runPushCommand(aliasOrId);
    });
}
