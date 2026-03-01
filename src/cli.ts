#!/usr/bin/env node

import chalk from 'chalk';
import { Command } from 'commander';

import { registerCommands } from './commands/index.js';
import { exitWithError } from './lib/errors.js';

const program = new Command();
const examples: string[] = [
  `  ${chalk.bold.cyan('bethooven spawn --from main --create feat/my-change')}`,
  `  ${chalk.bold.cyan('bethooven list')}`,
  `  ${chalk.bold.cyan('bethooven cd <alias>')}`,
  `  ${chalk.bold.cyan('bethooven exec <alias> npm test -- --watch')}`,
  `  ${chalk.bold.cyan('bethooven patch <alias>')}`,
];

program
  .name('bethooven')
  .description(
    chalk.dim('Parallel Agent Workspace Tool - run multiple agents in isolated repo copies'),
  )
  .enablePositionalOptions()
  .showHelpAfterError(chalk.dim('Use --help to see available commands and examples.'))
  .configureHelp({
    subcommandTerm: (command) => chalk.bold.cyan(command.name()),
    optionTerm: (option) => chalk.bold.cyan(option.flags),
  })
  .addHelpText(
    'after',
    `\n${chalk.bold.cyan('Examples:')}\n${examples.join('\n')}\n`,
  );

registerCommands(program);

try {
  if (process.argv.slice(2).length === 0) {
    program.outputHelp({ error: true });
    process.exit(1);
  }

  await program.parseAsync(process.argv);
} catch (error) {
  exitWithError(error);
}
