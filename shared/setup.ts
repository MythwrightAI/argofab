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
