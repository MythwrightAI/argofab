// What the person attaches: mockups, references, documents. Each file is kept in its session's `files/` folder, as
// `<id>-<name>`, with `<id>.json` beside it saying what it is; it is recorded in the transcript with the answer (or
// message, or first words) it came with. The agent reads them from disk, since it runs as the person.
//
// How large a file may be is a setting: `max_file_mb` in `<data>/settings.toml` (20 to start). The same file says
// which Mythwright factory the spec is built in (`factory_url`).

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import type { Attached } from '../shared/session.ts';
import { writeWhole } from './files.ts';

export interface Settings {
  maxFileMb: number;
  /** The Mythwright factory the approved spec is built in, where `mw` would not find it by itself; empty: as mw finds it. */
  factoryUrl: string;
}

/** The data folder's settings, written with their defaults the first time they are read. */
export function settings(data: string): Settings {
  const file = join(data, 'settings.toml');
  if (!existsSync(file)) {
    writeWhole(file, `# What the panel's server holds to. Read each time it is needed, so a change holds at once.\n\n# How large one attached file may be, in megabytes.\nmax_file_mb = 20\n\n# The Mythwright factory the approved spec is built in (decision 0019), as http://127.0.0.1:7700; empty: the one\n# \`mw\` finds by itself.\nfactory_url = ""\n`);
    return { maxFileMb: 20, factoryUrl: '' };
  }
  const text = readFileSync(file, 'utf8');
  const found = text.match(/^\s*max_file_mb\s*=\s*(\d+(?:\.\d+)?)/m);
  const factory = text.match(/^\s*factory_url\s*=\s*"([^"]*)"/m);
  return { maxFileMb: found ? Number(found[1]) : 20, factoryUrl: factory?.[1]?.trim() ?? '' };
}

/** Pictures the panel shows as thumbnails, and the types they are served as; anything else is a download. */
export const PICTURES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.bmp': 'image/bmp' };

const safe = (name: string) =>
  name
    .replace(/[/\\\0]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120) || 'file';

/** Keeps a file in a session's folder and says what it is. */
export function keep(sessionDir: string, name: string, type: string, bytes: Buffer): Attached {
  const folder = join(sessionDir, 'files');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const taken = readdirSync(folder).filter((one) => one.endsWith('.json')).length;
  const id = `f${taken + 1}`;
  const path = resolve(folder, `${id}-${safe(name)}`);
  writeFileSync(path, bytes, { mode: 0o600 });
  const attached: Attached = { id, name: safe(name), size: bytes.length, type: type.slice(0, 100) || 'application/octet-stream', path };
  writeWhole(join(folder, `${id}.json`), `${JSON.stringify(attached)}\n`);
  return attached;
}

/** The files of a session by their ids, or a sentence naming one that is not there. */
export function kept(sessionDir: string, ids: unknown): Attached[] {
  if (!Array.isArray(ids)) return [];
  return ids.map((id) => {
    const file = join(sessionDir, 'files', `${String(id).replace(/[^a-z0-9]/gi, '')}.json`);
    if (!existsSync(file)) throw new Error(`There is no attached file ${String(id)} in this interview; attach it again.`);
    return JSON.parse(readFileSync(file, 'utf8')) as Attached;
  });
}

export function isPicture(name: string): boolean {
  return Boolean(PICTURES[extname(name).toLowerCase()]);
}
