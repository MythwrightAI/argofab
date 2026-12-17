// What this server is: the commit it runs, the moon glass and the Mythwright it was checked with, and the build of the
// page it serves.

import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../shared/brand.ts';

/** What a package says it was made from (`release.toml`, written by ./package): its commit, and its version once it has
 *  one; empty where this is a checkout, or the file says none. */
export function releaseOf(text?: string): { version: string; commit: string } {
  const said = text ?? (() => {
    try {
      return readFileSync(join(ROOT, 'release.toml'), 'utf8');
    } catch {
      return '';
    }
  })();
  const value = (name: string) => said.match(new RegExp(`^${name}\\s*=\\s*"([^"]*)"`, 'm'))?.[1] ?? '';
  return { version: value('version'), commit: value('commit') };
}

const RELEASE = releaseOf();
/** The version of this package, for About; empty until a release is made with one. */
export const VERSION = RELEASE.version;
/** The commit the server runs, for Help and settings' About: the one a package was made from, else the checkout's;
 *  empty where neither says. A package is asked first, since it may be unpacked inside somebody else's checkout. */
export const COMMIT = (() => {
  if (RELEASE.commit) return RELEASE.commit;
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
