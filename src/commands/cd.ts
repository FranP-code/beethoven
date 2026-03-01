import type { Command } from 'commander';

import { CD_SENTINEL } from '../lib/constants.js';
import { resolveWorkspace } from '../lib/workspace.js';

async function runCdCommand(aliasOrId: string): Promise<void> {
  const workspace = await resolveWorkspace(aliasOrId);
  console.log(`${CD_SENTINEL}${workspace.dir}`);
}

export function registerCdCommand(program: Command): void {
  program
    .command('cd <aliasOrId>')
    .description('Print shell sentinel for changing into a workspace.')
    .action(async (aliasOrId: string) => {
      await runCdCommand(aliasOrId);
    });
}
