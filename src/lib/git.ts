import { spawn } from 'node:child_process';

import { BeethovenError } from './errors.js';

interface RunGitOptions {
  cwd?: string;
  stdio?: 'pipe' | 'inherit';
  input?: string;
  trimOutput?: boolean;
}

interface RunGitResult {
  code: number | null;
  signal: NodeJS.Signals | null;
}

export async function runGit(args: string[], options: RunGitOptions = {}): Promise<string> {
  const stdio = options.stdio ?? 'pipe';
  const trimOutput = options.trimOutput ?? false;
  const child = spawn('git', args, {
    cwd: options.cwd,
    stdio,
  });

  let stdout = '';
  let stderr = '';

  if (child.stdout) {
    child.stdout.on('data', (chunk: Buffer | string) => {
      stdout += chunk.toString();
    });
  }

  if (child.stderr) {
    child.stderr.on('data', (chunk: Buffer | string) => {
      stderr += chunk.toString();
    });
  }

  if (options.input !== undefined && child.stdin) {
    child.stdin.write(options.input);
    child.stdin.end();
  }

  const result = await new Promise<RunGitResult>((resolve, reject) => {
    child.once('error', (error: Error) => {
      reject(new BeethovenError(`Failed to run git: ${error.message}`, { cause: error }));
    });

    child.once('close', (code: number | null, signal: NodeJS.Signals | null) => {
      resolve({ code, signal });
    });
  });

  if (result.code !== 0) {
    const failureDetails = stderr.trim() || stdout.trim();
    const reason = result.signal ? `terminated by signal ${result.signal}` : `exited with code ${result.code}`;
    const message = [`git ${args.join(' ')}`, reason, failureDetails].filter(Boolean).join(': ');
    throw new BeethovenError(message);
  }

  return trimOutput ? stdout.trim() : stdout;
}

export async function getCurrentRef(cwd: string): Promise<string> {
  return runGit(['rev-parse', 'HEAD'], { cwd, trimOutput: true });
}

export async function getCurrentBranch(cwd: string): Promise<string | null> {
  const branch = await runGit(['rev-parse', '--abbrev-ref', 'HEAD'], {
    cwd,
    trimOutput: true,
  });

  return branch === 'HEAD' ? null : branch;
}
