// A file of the data folder the server follows as it changes (`profile.toml`, `look.toml`): read when it starts, and
// again whenever the system says the file changed, never by looking (fs.watch on its folder, so a file written whole
// by a rename, made or removed is heard too). A file that cannot be read keeps the last value that could, with one
// sentence saying why for the person, also logged; a file that is not there is the defaults.

import { existsSync, readFileSync, watch } from 'node:fs';
import type { FSWatcher } from 'node:fs';
import { basename, dirname } from 'node:path';

/** How long a burst of changes (an editor's save is several) rests before the file is read again. */
const SETTLE_MS = 40;

export class Watched<T> {
  /** The value in use: the file's, the last good one while it cannot be read, or the defaults where there is none. */
  value: T;
  /** Why the file is not what is in use, as a sentence; empty while it is. */
  problem = '';
  private watcher: FSWatcher | null = null;
  private settle: ReturnType<typeof setTimeout> | undefined;
  private readonly path: string;
  private readonly read: (text: string) => T;
  private readonly defaults: T;

  constructor(path: string, read: (text: string) => T, defaults: T, changed: () => void) {
    this.path = path;
    this.read = read;
    this.defaults = defaults;
    this.value = defaults;
    this.load();
    try {
      this.watcher = watch(dirname(path), (_, name) => {
        if (name !== basename(path) && !(name?.startsWith(`${basename(path)}.`) && name.endsWith('.part'))) return;
        clearTimeout(this.settle);
        this.settle = setTimeout(() => {
          const was = JSON.stringify([this.value, this.problem]);
          this.load();
          if (JSON.stringify([this.value, this.problem]) !== was) changed();
        }, SETTLE_MS);
      });
      this.watcher.on('error', () => undefined);
    } catch {
      // No folder to follow (a data folder not made yet): the file is read again when the server is started again.
    }
  }

  /** Reads the file now (also after the server wrote it itself, so the change is in use at once). */
  load(): void {
    if (!existsSync(this.path)) {
      this.value = this.defaults;
      this.problem = '';
      return;
    }
    try {
      this.value = this.read(readFileSync(this.path, 'utf8'));
      this.problem = '';
    } catch (error) {
      this.problem = `${(error as Error).message} The last good ${basename(this.path)} is kept until it is fixed.`;
      console.error(this.problem);
    }
  }

  stop(): void {
    clearTimeout(this.settle);
    this.watcher?.close();
  }
}
