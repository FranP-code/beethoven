import { spawn } from 'node:child_process';

import type { Command } from 'commander';

import { DEFAULT_EDITOR } from '../lib/constants.js';
import { BeethovenError } from '../lib/errors.js';
import type { OpenOptions } from '../lib/types.js';
import { resolveWorkspace } from '../lib/workspace.js';

async function runOpenCommand(aliasOrId: string, options: OpenOptions): Promise<void> {
  const workspace = await resolveWorkspace(aliasOrId);
  const editor = options.editor?.trim() || DEFAULT_EDITOR;

  await new Promise<void>((resolve, reject) => {
    const child = spawn(editor, ['.'], {
      cwd: workspace.dir,
      stdio: 'inherit',
      shell: true,
    });

    child.once('error', (error) => {
      reject(new BeethovenError(`Failed to launch editor "${editor}".`, { cause: error }));
    });

    child.once('exit', (code, signal) => {
      if (signal) {
        reject(new BeethovenError(`Editor process terminated by signal ${signal}.`));
        return;
      }

      if (code !== 0) {
        reject(new BeethovenError(`Editor process exited with code ${code ?? 'unknown'}.`));
        return;
      }

      resolve();
    });
  });
}

export function registerOpenCommand(program: Command): void {
  program
    .command('open <aliasOrId>')
    .description('Open a workspace in an editor.')
    .option('-e, --editor <cmd>', 'Editor command to launch.')
    .action(async (aliasOrId: string, options: OpenOptions) => {
      await runOpenCommand(aliasOrId, options);
    });
}
