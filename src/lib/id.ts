import { randomBytes } from 'node:crypto';

const SHORT_ID_BYTES = 4;

export function shortId(): string {
  return randomBytes(SHORT_ID_BYTES).toString('hex');
}
