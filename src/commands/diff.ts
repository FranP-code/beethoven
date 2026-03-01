import chalk from 'chalk';
import type { Command } from 'commander';

import { BeethovenError } from '../lib/errors.js';
import { runGit } from '../lib/git.js';
import { resolveWorkspace } from '../lib/workspace.js';

interface DiffSection {
  header: string;
  output: string;
}

function printSection(section: DiffSection): void {
  console.log(chalk.bold.cyan(section.header));
  process.stdout.write(section.output.endsWith('\n') ? section.output : `${section.output}\n`);
}

async function runDiffCommand(aliasOrId: string): Promise<void> {
  const workspace = await resolveWorkspace(aliasOrId);
  const fromRef = workspace.meta.from_ref?.trim();

  if (!fromRef) {
    throw new BeethovenError('Workspace metadata is missing from_ref; cannot run diff.');
  }

  const sections: DiffSection[] = [
    {
      header: `git diff ${fromRef}..HEAD`,
      output: await runGit(['diff', `${fromRef}..HEAD`], { cwd: workspace.dir }),
    },
    {
      header: 'git diff --cached',
      output: await runGit(['diff', '--cached'], { cwd: workspace.dir }),
    },
    {
      header: 'git diff',
      output: await runGit(['diff'], { cwd: workspace.dir }),
    },
  ];

  const nonEmptySections = sections.filter((section) => section.output.trim().length > 0);

  if (nonEmptySections.length === 0) {
    console.log('No changes detected.');
    return;
  }

  nonEmptySections.forEach((section, index) => {
    if (index > 0) {
      console.log('');
    }

    printSection(section);
  });
}

export function registerDiffCommand(program: Command): void {
  program
    .command('diff <aliasOrId>')
    .description('Show committed, staged, and unstaged changes for a workspace.')
    .action(async (aliasOrId: string) => {
      await runDiffCommand(aliasOrId);
    });
}
