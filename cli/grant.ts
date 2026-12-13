// `grant` (the person's): the panel's own key for a Mythwright factory, asked of Mythwright once. Mythwright is the only
// authority (its decision 0043): the person's `mw`, signed in as them, makes a key named after this program with only
// the scopes the panel needs (`KEY_SCOPES`), and it is kept where the panel reads it, a file only the person may read.
// The panel never reads the person's own sign-in; `mw keys` lists the key and `mw key revoke` takes it away, which
// stops the panel at once.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { brand, dataDir, env } from '../shared/brand.ts';
import { DEFAULT_URL, KEY_SCOPES, keyFile, trim } from '../server/mythwright.ts';
import { TEMPLATE, templateText, templateWanted } from '../server/channelled.ts';
import { settings } from '../server/uploads.ts';

/** The factory the panel is pointed at, as the server finds it: `--factory`, the environment, the settings, else 7700. */
export function factoryAsked(said: string | undefined, data: string): string {
  return trim(said || env('MW_URL') || settings(data).factoryUrl || process.env.MW_URL || DEFAULT_URL);
}

export async function grantCommand(flags: Record<string, string | boolean | undefined>): Promise<number> {
  const data = typeof flags.data === 'string' ? flags.data : dataDir();
  const url = factoryAsked(typeof flags.factory === 'string' ? flags.factory : undefined, data);
  const program = env('MW') ?? 'mw';
  const file = keyFile(url);
  // A key granted before that the factory still takes is kept (a second would be one more to revoke); only the
  // template is seen to again.
  const held = existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
  const takes = held && (await fetch(`${url}/api/me`, { headers: { authorization: `Bearer ${held}` }, signal: AbortSignal.timeout(30_000) }).then((answer) => answer.ok, () => false));
  const key = takes ? held : make(program, url);
  if (!key) return 1;
  if (!takes) keep(file, key);
  await template(program, url, file, key);
  console.log(takes ? `${brand.name} holds its own key for ${url} already, in ${file}: ${KEY_SCOPES.join(', ')}.` : `${brand.name} holds its own key for ${url} now, kept in ${file} for you alone: ${KEY_SCOPES.join(', ')}.`);
  console.log(`Mythwright names what it does as the key ${brand.id}. mw keys lists it; mw key revoke <id> takes it away, and ${brand.name} stops at once.`);
  return 0;
}

/** A new key, made by the person's own mw; empty where it made none (it said why). */
function make(program: string, url: string): string {
  const args = ['key', brand.id, ...KEY_SCOPES.flatMap((scope) => ['--scope', scope]), '--url', url];
  // The key comes on standard output alone (piped, mw prints nothing else there); what mw says of it goes to the
  // person's terminal as it is.
  const made = spawnSync(program, args, { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] });
  if ((made.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') {
    console.error(`grant: there is no \`${program}\` here: install Mythwright, or say where its mw is with ${brand.id.toUpperCase()}_MW.`);
    return '';
  }
  const key = made.stdout.trim();
  if (made.status !== 0 || !key) {
    console.error(`grant: Mythwright made no key at ${url} (it said why above). Sign in there as yourself first (mw login), then run this again.`);
    return '';
  }
  return key;
}

/** The key kept where the panel reads it, for the person alone. */
function keep(file: string, key: string): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const next = `${file}.${process.pid}`;
  try {
    writeFileSync(next, `${key}\n`, { mode: 0o600 });
    renameSync(next, file);
  } catch (error) {
    rmSync(next, { force: true });
    throw error;
  }
}

/** The interviewer's template (decision 0031), saved as the person where the factory has none or an earlier panel's:
 *  a template is the factory's owner's to save, never the key's. */
async function template(program: string, url: string, file: string, key: string): Promise<void> {
  const kept = await fetch(`${url}/api/agent/templates/${encodeURIComponent(TEMPLATE)}`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30_000) })
    .then(async (answer) => (answer.status === 404 ? null : answer.ok ? String(((await answer.json()) as { template?: { text?: string } }).template?.text ?? '') : undefined))
    .catch(() => undefined);
  if (kept !== undefined && templateWanted(kept)) {
    const text = `${file}.template.toml`;
    writeFileSync(text, templateText(), { mode: 0o600 });
    const saved = spawnSync(program, ['agent', 'template', 'save', TEMPLATE, '--file', text, '--url', url], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] });
    rmSync(text, { force: true });
    if (saved.status !== 0) console.error(`grant: the interviewer's template (${TEMPLATE}) was not saved (mw said why above); an interview held in a channel needs it. Run grant again once you may.`);
  }
}
