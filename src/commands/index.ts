import type { Command } from 'commander';

import { registerListCommand } from './list.js';
import { registerSpawnCommand } from './spawn.js';

export function registerCommands(program: Command): void {
  registerSpawnCommand(program);
  registerListCommand(program);
}
