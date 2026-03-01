#!/usr/bin/env node

import { Command } from 'commander';

import { registerCommands } from './commands/index.js';
import { exitWithError } from './lib/errors.js';

const program = new Command();

program
  .name('bethooven')
  .description('Parallel Agent Workspace Tool - run multiple agents in isolated repo copies');

registerCommands(program);

try {
  await program.parseAsync(process.argv);
} catch (error) {
  exitWithError(error);
}
