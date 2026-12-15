// In an interview held in a Mythwright channel (decision 0031) the agent is known to the panel as the factory knows
// it: its Mythwright credential, never one of the panel's own. The factory hands an agent it starts the file of its
// credential (`MW_TOKEN_FILE`); an agent of the person's own that joined by an invitation keeps it where `mw agent
// join` keeps it, read as `mw --as <name>` reads it (`MW_AGENT` names it). The credential is read when a command is
// sent, never printed or kept here.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mythwrightConfig } from '../server/mythwright.ts';
import { dataDir } from '../shared/brand.ts';

/** A factory's address as `mw` names the file of a credential for it. */
export function slugOfUrl(url: string): string {
  const plain = url.replace(/\/+$/, '').toLowerCase().replace('://', '-');
  return [...plain].map((one) => (/[a-z0-9.]/.test(one) ? one : '-')).join('');
}

/** The agent's Mythwright credential, where it has one here; null where it has none. `as` names the agent. */
export function mythwrightAgent(as: string | undefined): string | null {
  const file = process.env.MW_TOKEN_FILE;
  if (file && !as) return existsSync(file) ? readFileSync(file, 'utf8').trim() || null : null;
  const name = as ?? process.env.MW_AGENT;
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) return null;
  // Joined to the Mythwright inside the panel, by the launcher it keeps for that, else to one the person runs.
  const folder = [join(dataDir(), 'engine', 'settings', 'mythwright'), mythwrightConfig()].map((one) => join(one, 'agents', name)).find(existsSync);
  if (!folder) return null;
  const url = process.env.MW_URL;
  const files = url ? [`${slugOfUrl(url)}.json`].filter((one) => existsSync(join(folder, one))) : readdirSync(folder).filter((one) => one.endsWith('.json'));
  if (files.length !== 1) return null;
  try {
    return String((JSON.parse(readFileSync(join(folder, files[0]!), 'utf8')) as { token?: string }).token ?? '') || null;
  } catch {
    return null;
  }
}
