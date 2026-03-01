import type { Command } from 'commander';

import { registerSpawnCommand } from './spawn.js';

export function registerCommands(program: Command): void {
  registerSpawnCommand(program);
}

