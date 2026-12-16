// Writing a file of the data folder: whole or not at all, readable by its owner alone. Each write has a file of its own
// first, so two at once leave one of the two whole and never a mix.

import { randomBytes } from 'node:crypto';
import { renameSync, rmSync, writeFileSync } from 'node:fs';

export function writeWhole(path: string, words: string | Buffer): void {
  const part = `${path}.${randomBytes(6).toString('hex')}.part`;
  try {
    writeFileSync(part, words, { mode: 0o600 });
    renameSync(part, path);
  } catch (error) {
    rmSync(part, { force: true });
    throw error;
  }
}
