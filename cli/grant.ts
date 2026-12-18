// `grant` (the person's): a key for a Mythwright they run and connect in place of the panel's own (decision 0044; its own
// needs none), asked of it once. Mythwright is the only
// authority (its decision 0043): the person's `mw`, signed in as them, makes a key named after this program with only
// the scopes the panel needs (`KEY_SCOPES`), and it is kept where the panel reads it, a file only the person may read.
// The panel never reads the person's own sign-in; `mw keys` lists the key and `mw key revoke` takes it away, which
// stops the panel at once.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { brand, dataDir, env } from '../shared/brand.ts';
import { KEY_SCOPES, keyFile, lacking, trim } from '../server/mythwright.ts';
import { TEMPLATE, templateText, templateWanted } from '../server/channelled.ts';
import { settings } from '../server/uploads.ts';

/** The Mythwright of their own the person connects: `--factory`, else the one the settings name; empty where neither. */
export function factoryAsked(said: string | undefined, data: string): string {
  return trim(said || settings(data).factoryUrl);
}

export async function grantCommand(flags: Record<string, string | boolean | undefined>): Promise<number> {
  const data = typeof flags.data === 'string' ? flags.data : dataDir();
  const url = factoryAsked(typeof flags.factory === 'string' ? flags.factory : undefined, data);
  if (!url) {
    console.error(`grant: ${brand.name} builds with a Mythwright of its own inside it, which needs no key. To build in one you run instead, say its address: grant --factory http://127.0.0.1:<its port>, and the same as factory_url in the data folder's settings.toml.`);
    return 1;
  }
  const program = env('MW') ?? 'mw';
  const file = keyFile(url);
  // A key granted before that the factory still takes, and that holds what the panel needs now, is kept (a second
  // would be one more to revoke); only the template is seen to again.
  const held = existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
  const me = held ? await fetch(`${url}/api/me`, { headers: { authorization: `Bearer ${held}` }, signal: AbortSignal.timeout(30_000) }).then((answer) => (answer.ok ? answer.json() : null), () => null) : null;
  const lacks = me ? lacking(me) : [];
  const takes = Boolean(me) && !lacks.length;
  const key = takes ? held : make(program, url);
  if (!key) return 1;
  if (!takes) keep(file, key);
  const unsaved = await template(program, url, file, key);
  console.log(takes ? `${brand.name} holds its own key for ${url} already, in ${file}: ${KEY_SCOPES.join(', ')}.` : `${brand.name} holds its own key for ${url} now, kept in ${file} for you alone: ${KEY_SCOPES.join(', ')}.`);
  console.log(`Mythwright names what it does as the key ${brand.id}. mw keys lists it; mw key revoke <id> takes it away, and ${brand.name} stops at once.`);
  if (lacks.length) console.log(`The one it held before lacked ${lacks.join(', ')}: take it away with mw key revoke ${me.principal?.key ?? '<id>'}.`);
  // The key is granted all the same: what the template's absence costs is said once, as what is so, never as an error.
  if (unsaved) console.log(unsaved);
  return 0;
}

/** A new key, made by the person's own mw; empty where it made none (it said why). */
function make(program: string, url: string): string {
  const args = ['key', brand.id, ...KEY_SCOPES.flatMap((scope) => ['--scope', scope]), '--url', url];
  // The key comes on standard output alone (piped, mw prints nothing else there). What mw says of it on standard error
  // ("This is shown once") is about a key shown, and this one never is: it goes to the file. It is said only where mw
  // made no key, since then it says why (argofab-45).
  const made = spawnSync(program, args, { encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'] });
  if ((made.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') {
    console.error(`grant: there is no \`${program}\` here: run this where the mw of that Mythwright is.`);
    return '';
  }
  const key = made.stdout.trim();
  if (made.status !== 0 || !key) {
    if (made.stderr.trim()) console.error(made.stderr.trimEnd());
    console.error(`grant: Mythwright made no key at ${url}${made.stderr.trim() ? ' (it said why above)' : ''}. Sign in there as yourself first (mw login), then run this again.`);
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

/**
 * The interviewer's template (decision 0031), saved as the person where Mythwright has none or an earlier panel's: a
 * template is its owner's to save, never the key's. What is to be said where it could not be saved comes back, to be
 * said once after the key (argofab-45); nothing where it was saved or was not needed.
 */
async function template(program: string, url: string, file: string, key: string): Promise<string> {
  const kept = await fetch(`${url}/api/agent/templates/${encodeURIComponent(TEMPLATE)}`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30_000) })
    .then(async (answer) => (answer.status === 404 ? null : answer.ok ? String(((await answer.json()) as { template?: { text?: string } }).template?.text ?? '') : undefined))
    .catch(() => undefined);
  if (kept === undefined || !templateWanted(kept)) return '';
  const text = `${file}.template.toml`;
  writeFileSync(text, templateText(), { mode: 0o600 });
  const saved = spawnSync(program, ['agent', 'template', 'save', TEMPLATE, '--file', text, '--url', url], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'] });
  rmSync(text, { force: true });
  return saved.status === 0 ? '' : unsavedSaid(saved.stderr ?? '');
}

/** What grant says where Mythwright did not save the interviewer's template, from what mw said of it. */
export function unsavedSaid(said: string): string {
  // Mythwright keeps a template of one's own as a file of its application project, which a new installation has not got.
  if (/application project/i.test(said))
    return `Everything works with this key but an interview held in a channel, which needs the interviewer's template (${TEMPLATE}). Mythwright keeps templates of your own in its application project, which it has not got yet: make it with mw part set-up, then run grant again.`;
  const why = said
    .trim()
    .split('\n')
    .map((line) => line.replace(/^error:\s*/, '').trim())
    .filter(Boolean)
    .join(' ');
  return `Everything works with this key but an interview held in a channel, which needs the interviewer's template (${TEMPLATE}); Mythwright did not save it${why ? `: ${why}` : ''}. Run grant again once it may.`;
}
