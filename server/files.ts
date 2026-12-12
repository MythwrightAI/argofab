// Writing a file of the data folder: whole or not at all, readable by its owner alone.

import { renameSync, writeFileSync } from 'node:fs';

export function writeWhole(path: string, text: string): void {
  const part = `${path}.part`;
  writeFileSync(part, text, { mode: 0o600 });
  renameSync(part, path);
}
