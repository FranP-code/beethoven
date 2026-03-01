import chalk from 'chalk';

interface BeethovenErrorOptions {
  exitCode?: number;
  cause?: unknown;
}

export class BeethovenError extends Error {
  readonly exitCode: number;

  constructor(message: string, options: BeethovenErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'BeethovenError';
    this.exitCode = options.exitCode ?? 1;
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === 'string' && error.trim().length > 0) {
    return error;
  }

  return 'Unknown error';
}

export function exitWithError(error: unknown, fallbackExitCode = 1): never {
  const message = getErrorMessage(error);
  process.stderr.write(`${chalk.red.bold('Error:')} ${message}\n`);

  if (error instanceof BeethovenError) {
    process.exit(error.exitCode);
  }

  process.exit(fallbackExitCode);
}
