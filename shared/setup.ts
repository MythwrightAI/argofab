// What Mythwright sets up for the application being built, as plain values: a list the person's agent proposes after
// the plan (environments, pipelines that record what happens, feature flags, the project's pages, its design
// library, channels, comparisons, how long recorded tables are kept, and anything else `mw help` lists that fits),
// each a line on what it gives the application and the `mw` command that sets it up, which the person sees and keeps
// or leaves. Start building runs those kept, as the person, before the team takes any card. What Mythwright offers is
// read from `mw help` when the agent asks, never listed here; what is held here is only which of `mw`'s commands a
// setup may run (those that make or set something in the project) and the words that take something away. Pure.

import type { Row } from './toml.ts';
import { readToml, tomlValue } from './toml.ts';

export const SETUP_KINDS = ['environment', 'pipeline', 'flag', 'pages', 'design', 'channel', 'comparison', 'retention', 'other'] as const;

export interface SetupItem {
  /** Its name in the list, short. */
  name: string;
  kind: string;
  /** What it gives the application, in a line. */
  gives: string;
  /** The `mw` command that sets it up, word by word; `{project}` stands for the project's id. */
  run: string[];
  /** Whether the person keeps it: one left is not set up. */
  keep: boolean;
}

/** A sentence saying why a setup cannot be taken. */
export class SetupRefused extends Error {}

/** The `mw` commands a setup may run: those that make or set something of the project. */
export const MAY_RUN = ['project', 'pipeline', 'flag', 'page', 'design', 'channel', 'compare', 'settings', 'record', 'board', 'blueprint', 'apply', 'logs', 'follow', 'file', 'workspace'];
/** Words that take something away, or reach past the project, which no setup says. */
const NEVER = ['remove', 'forget', 'unset', 'revoke', 'withdraw', 'stop', 'rename', 'move', 'archive', 'leave', 'distrust', 'trust', 'down', 'delete', 'redact', '--force', '--url', '--profile', '--as'];

/** A command as one line of text split into its words: quotes keep spaces in a word. */
export function words(line: string): string[] {
  const said: string[] = [];
  let at = '';
  let quote = '';
  let begun = false;
  for (const one of line.trim()) {
    if (quote) {
      if (one === quote) quote = '';
      else at += one;
    } else if (one === '"' || one === "'") {
      quote = one;
      begun = true;
    } else if (/\s/.test(one)) {
      if (begun || at) said.push(at);
      at = '';
      begun = false;
    } else at += one;
  }
  if (quote) throw new SetupRefused(`The command "${line}" has a quote that is never closed.`);
  if (begun || at) said.push(at);
  return said.filter((one, index) => index > 0 || one !== 'mw');
}

/** A command's words as one line, quoted where a word holds a space. */
export function line(run: readonly string[]): string {
  return run.map((one) => (/[\s"']/.test(one) || !one ? `"${one.replace(/"/g, "'")}"` : one)).join(' ');
}

/** A setup read from rows (a setup.toml's [[item]]s, or what the panel sends), checked. */
export function checkSetup(rows: readonly Record<string, unknown>[]): SetupItem[] {
  if (rows.length > 30) throw new SetupRefused(`That is ${rows.length} things to set up; keep it to what this application needs, 30 at most.`);
  const items: SetupItem[] = [];
  for (const row of rows) {
    const name = String(row.name ?? '').trim();
    if (!name || name.length > 60) throw new SetupRefused(`Each thing set up has a short name${name ? `; "${name.slice(0, 30)}…" is ${name.length} characters` : ''}.`);
    if (items.some((one) => one.name.toLowerCase() === name.toLowerCase())) throw new SetupRefused(`Two things are called "${name}".`);
    const kind = String(row.kind ?? 'other').trim().toLowerCase();
    if (!(SETUP_KINDS as readonly string[]).includes(kind)) throw new SetupRefused(`"${name}" is of the kind "${kind}"; a kind is one of ${SETUP_KINDS.join(', ')}.`);
    const run = Array.isArray(row.run) ? row.run.map(String) : words(String(row.run ?? ''));
    if (!run.length) throw new SetupRefused(`"${name}" has no command: the mw command that sets it up, as \`project environment {project} dev add\`.`);
    if (!MAY_RUN.includes(run[0]!)) throw new SetupRefused(`"${name}" runs \`mw ${run[0]}\`; a setup makes or sets something of the project with one of: ${MAY_RUN.join(', ')}.`);
    const never = run.find((one) => NEVER.includes(one.toLowerCase()));
    if (never) throw new SetupRefused(`"${name}" says "${never}": a setup only makes and sets things in the project, as the person; it takes nothing away and reaches nothing else.`);
    if (run.length > 40 || run.some((one) => one.length > 2000)) throw new SetupRefused(`"${name}" has a command too long; put a long text in a file and name the file.`);
    items.push({ name, kind, gives: String(row.gives ?? '').trim().slice(0, 300), run, keep: row.keep !== false });
  }
  return items;
}

/** A command as it is run for a project. */
export const argv = (item: SetupItem, project: string) => item.run.map((one) => one.replaceAll('{project}', project));

/** One request of Mythwright's HTTP API. */
export interface ApiRequest {
  method: 'POST';
  path: string;
  body: Record<string, unknown>;
}

/**
 * A command's words read as `mw` reads them: the words before any flag, and each flag `takes` names with its value
 * (`text`) or as a switch (`on`); null where a flag is not named there or said twice, a value is missing or a word
 * comes after the flags, so a command read here never means less than `mw` would make of it.
 */
function flagged(said: readonly string[], takes: Record<string, 'text' | 'on'>): { words: string[]; flags: Record<string, string | true> } | null {
  const words: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let at = 0; at < said.length; at++) {
    const one = said[at]!;
    if (!one.startsWith('--')) {
      if (Object.keys(flags).length) return null;
      words.push(one);
      continue;
    }
    const name = one.slice(2);
    const kind = takes[name];
    if (!kind || name in flags) return null;
    if (kind === 'on') {
      flags[name] = true;
      continue;
    }
    const value = said[++at];
    if (value === undefined || value.startsWith('--')) return null;
    flags[name] = value;
  }
  return { words, flags };
}

const path = (part: string) => encodeURIComponent(part);

/**
 * What a setup's command asks of Mythwright as the one request of its HTTP API that does it (decision 0021), where the
 * command's shape is known here exactly: an environment, a channel, a page. Null for any other command, or a flag not
 * read here, which `mw` runs as it is said. Each `mw` started costs its own
 * start, sign-in and connection (about 10 ms; a setup of eight items 318 ms against 239 ms through the client, card
 * argofab-4). Pure.
 */
export function request(run: readonly string[]): ApiRequest | null {
  const [first, second, ...rest] = run;
  if (first === 'project' && second === 'environment' && rest.length === 3 && rest[2] === 'add' && !rest.some((one) => one.startsWith('--')))
    return { method: 'POST', path: `/api/projects/${path(rest[0]!)}/environments`, body: { name: rest[1] } };
  if (first === 'channel' && second === 'create') {
    const read = flagged(rest, { project: 'text', workspace: 'text', kept: 'on', topic: 'text' });
    if (!read || read.words.length !== 1 || (read.flags.project && read.flags.workspace)) return null;
    return { method: 'POST', path: '/api/channels', body: { name: read.words[0], ...read.flags } };
  }
  if (first === 'page' && second === 'make') {
    const read = flagged(rest, { body: 'text', discussion: 'on', status: 'text', workspace: 'text', project: 'text' });
    if (!read || !read.words.length || (read.flags.project && read.flags.workspace)) return null;
    return { method: 'POST', path: '/api/pages', body: { title: read.words.join(' '), ...read.flags } };
  }
  // A blueprint applied (`apply`, `design init`, `pipeline set`) stays with `mw`: it waits for the run and fails where
  // the run fails, which `/api/apply` is not said to do.
  return null;
}

/** What changed from one setup to another, in a few words. */
export function setupChange(was: readonly SetupItem[] | null, now: readonly SetupItem[]): string {
  if (!was) return `proposed ${now.map((one) => one.name).join(', ') || 'nothing'}`;
  const said: string[] = [];
  for (const one of now) {
    const before = was.find((other) => other.name === one.name);
    if (!before) said.push(`added ${one.name}`);
    else if (before.keep !== one.keep) said.push(`${one.keep ? 'kept' : 'left out'} ${one.name}`);
    else if (JSON.stringify(before) !== JSON.stringify(one)) said.push(`changed ${one.name}`);
  }
  for (const one of was) if (!now.some((other) => other.name === one.name)) said.push(`took away ${one.name}`);
  return said.join('; ') || 'nothing';
}

/** The setup written as setup.toml, as `setup propose` reads it back. */
export function writeSetup(items: readonly SetupItem[]): string {
  const lines = ['# What Mythwright sets up for the application: an [[item]] each, its mw command word by word ({project} for the project).', ''];
  for (const one of items) {
    lines.push('[[item]]', `name = ${tomlValue(one.name)}`, `kind = ${tomlValue(one.kind)}`, `gives = ${tomlValue(one.gives)}`, `run = ${tomlValue(one.run)}`);
    if (!one.keep) lines.push('keep = false');
    lines.push('');
  }
  return lines.join('\n');
}

/** A setup.toml read into rows for checkSetup, or a sentence saying which line is wrong. */
export function readSetup(text: string, file = 'setup.toml'): Row[] {
  try {
    return readToml(text, file).arrays.item ?? [];
  } catch (error) {
    throw new SetupRefused(error instanceof Error ? error.message : String(error));
  }
}
