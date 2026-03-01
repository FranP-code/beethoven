import type { Command } from 'commander';

import { registerCdCommand } from './cd.js';
import { registerCleanupCommand } from './cleanup.js';
import { registerDiffCommand } from './diff.js';
import { registerExecCommand } from './exec.js';
import { registerListCommand } from './list.js';
import { registerOpenCommand } from './open.js';
import { registerPatchCommand } from './patch.js';
import { registerPushCommand } from './push.js';
import { registerRmCommand } from './rm.js';
import { registerSpawnCommand } from './spawn.js';

export function registerCommands(program: Command): void {
  registerSpawnCommand(program);
  registerListCommand(program);
  registerCdCommand(program);
  registerExecCommand(program);
  registerOpenCommand(program);
  registerDiffCommand(program);
  registerPatchCommand(program);
  registerPushCommand(program);
  registerRmCommand(program);
  registerCleanupCommand(program);
}
