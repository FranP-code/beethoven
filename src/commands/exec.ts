import type { Command } from 'commander';

import { EXEC_SENTINEL } from '../lib/constants.js';
import { BeethovenError } from '../lib/errors.js';
import { resolveWorkspace } from '../lib/workspace.js';

async function runExecCommand(aliasOrId: string, commandParts: string[]): Promise<void> {
  if (commandParts.length === 0) {
    throw new BeethovenError('A command is required for exec.');
  }

  const workspace = await resolveWorkspace(aliasOrId);
  console.log(`${EXEC_SENTINEL}${workspace.dir}\n${commandParts.join(' ')}`);
}

export function registerExecCommand(program: Command): void {
  program
    .command('exec <aliasOrId> <command...>')
    .description('Print shell sentinel for executing a command inside a workspace.')
    .allowUnknownOption()
    .passThroughOptions()
    .action(async (aliasOrId: string, commandParts: string[]) => {
      await runExecCommand(aliasOrId, commandParts);
    });
}
