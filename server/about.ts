// What this server is: the commit it runs, the moon glass and the Mythwright it was checked with, and the build of the
// page it serves.

import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../shared/brand.ts';

/** The commit the server runs, for Help and settings' About; empty where this is no git checkout. */
export const COMMIT = (() => {
  const said = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
  return said.status === 0 ? said.stdout.trim() : '';
})();
/** The version of `name` that checked-with.toml, the one place it is written, says everything here was checked with. */
export function checkedWith(name: 'moonglass' | 'mythwright', text?: string): string {
  try {
    return (text ?? readFileSync(join(ROOT, 'checked-with.toml'), 'utf8')).match(new RegExp(`^${name}\\s*=\\s*"([^"]+)"`, 'm'))?.[1] ?? '';
  } catch {
    return '';
  }
}

/** The moon glass everything here was last checked with. */
export const MOONGLASS = checkedWith('moonglass');
/** The Mythwright the panel's own engine was last tested with (decision 0048). */
export const MYTHWRIGHT = checkedWith('mythwright');

/** The build of the page in `dist`: when its script was written and how long it is. */
export function buildOf(dist: string): string {
  try {
    const made = statSync(join(dist, 'main.js'));
    return `${made.mtimeMs.toFixed(0)}-${made.size}`;
  } catch {
    return 'none';
  }
}
