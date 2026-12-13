// The name and id, read from brand.toml where they are written once (decision 0011), and the places the wizard keeps
// things, each of which an environment variable named after the id may move (`ARGOFAB_DATA` while the id is
// `argofab`). Node only: the panel reads the name from `/api/meta`.

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repository's top folder. */
export const ROOT = fileURLToPath(new URL('..', import.meta.url));

const toml = readFileSync(join(ROOT, 'brand.toml'), 'utf8');

function said(key: string): string {
  const found = toml.match(new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, 'm'));
  if (!found?.[1]) throw new Error(`brand.toml says no ${key}; it holds the name and the id, written once`);
  return found[1];
}

export const brand = { name: said('name'), id: said('id') };

/** The environment variable of that purpose, named after the id: `env('DATA')` reads `ARGOFAB_DATA`. */
export function envName(what: string): string {
  return `${brand.id.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${what}`;
}

export function env(what: string): string | undefined {
  const value = process.env[envName(what)];
  return value ? value : undefined;
}

/** The port the panel is served on unless one is said. */
export const PORT = 7794;

/** Where sessions, the invitation and the agent's credential (as a hash) are kept: the repository's own `data/`. */
export function dataDir(): string {
  return env('DATA') ?? join(ROOT, 'data');
}

/** Where the agent's command line keeps its credential: the person's own settings, never the repository. */
export function configDir(): string {
  return env('CONFIG_DIR') ?? join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), brand.id);
}

/** The agent's command line, as the instructions name it. */
export const CLI = join(ROOT, brand.id);

/** The one rule that keeps the agent listening (decision 0023): pasted, first in the instructions, and printed last
 *  by `connect` and by a `wait` that found nothing. */
export const keepWaiting = (cli: string) => `Between messages, keep \`${cli} wait --forever\` running in the background so my messages wake you.`;
