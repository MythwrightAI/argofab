// The default steps as a plain file, `<data>/steps.toml`, that the person may edit by hand or from the panel ("Make
// these the defaults"). TOML, as Mythwright mirrors a table's rows (decision 0017): a [table] saying its fields and
// their kinds, then a [[step]] for each row with a typed value per field. A new session copies the file's steps; a
// session already begun keeps its own, so changing the defaults never rewrites one.
//
// Only this shape is read: [table] and [[step]] headers, `key = "string"` (with \" \\ \n \t escapes) and
// `key = number`, comments and blank lines. Anything else is a sentence saying which line.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Step } from '../shared/steps.ts';
import { DEFAULT_STEPS, newStepId } from '../shared/steps.ts';
import { writeWhole } from './files.ts';

/** The table's fields, as a Mythwright table names them: an id, a kind, and what the person reads. */
export const FIELDS = [
  { id: 'order', kind: 'number', name: 'Order' },
  { id: 'id', kind: 'text', name: 'Id' },
  { id: 'name', kind: 'text', name: 'Step' },
  { id: 'learn', kind: 'text', name: 'What to learn there' },
] as const;

const quote = (text: string) => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t')}"`;

export function writeSteps(steps: readonly Step[]): string {
  const lines = [
    "# The interview's default steps: a new interview starts with a copy of these. Edit them here or in the panel",
    '# (Edit steps, then "Make these the defaults"). Each [[step]] is a row; `order` puts them in order, `id` stays as a',
    '# step is renamed, `learn` is the sentence of guidance the agent reads there.',
    '',
    '[table]',
    'name = "steps"',
    ...FIELDS.map((field) => `field.${field.id} = ${quote(field.kind)}`),
    '',
  ];
  steps.forEach((step, at) => lines.push('[[step]]', `order = ${at + 1}`, `id = ${quote(step.id)}`, `name = ${quote(step.name)}`, `learn = ${quote(step.learn)}`, ''));
  return lines.join('\n');
}

function unquote(raw: string, where: string): string {
  if (!/^"(?:[^"\\]|\\.)*"$/.test(raw)) throw new Error(`${where}: a text value is written in double quotes`);
  return raw.slice(1, -1).replace(/\\(.)/g, (_, one: string) => ({ n: '\n', t: '\t' })[one] ?? one);
}

/** The steps a steps.toml holds, in their order, or a sentence saying what is wrong where. */
export function readSteps(text: string, file = 'steps.toml'): Step[] {
  const rows: Record<string, string | number>[] = [];
  let section: 'none' | 'table' | 'step' = 'none';
  text.split('\n').forEach((line, index) => {
    const where = `${file}, line ${index + 1}`;
    const bare = line.replace(/^\s+|\s+$/g, '');
    if (!bare || bare.startsWith('#')) return;
    if (bare === '[table]') return void (section = 'table');
    if (bare === '[[step]]') {
      section = 'step';
      rows.push({});
      return;
    }
    const found = bare.match(/^([A-Za-z0-9_.-]+)\s*=\s*(.+?)\s*(#.*)?$/);
    if (!found) throw new Error(`${where}: expected [[step]], [table] or key = value`);
    if (section !== 'step') return;
    const [, key, raw] = found as unknown as [string, string, string];
    rows[rows.length - 1]![key] = /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : unquote(raw, where);
  });
  const steps: Step[] = [];
  rows
    .map((row, at) => ({ row, at }))
    .sort((a, b) => (Number(a.row.order ?? a.at + 1) - Number(b.row.order ?? b.at + 1)) || a.at - b.at)
    .forEach(({ row, at }) => {
      const name = String(row.name ?? '').trim();
      if (!name) throw new Error(`${file}: step ${at + 1} has no name`);
      const id = String(row.id ?? '').trim() || newStepId(name, steps);
      if (steps.some((one) => one.id === id)) throw new Error(`${file}: two steps have the id "${id}"`);
      steps.push({ id, name, learn: String(row.learn ?? '').trim() });
    });
  if (!steps.length) throw new Error(`${file}: holds no [[step]]`);
  return steps;
}

/** The defaults: the data folder's steps.toml, written from the built-in steps the first time it is asked for. */
export function defaultSteps(data: string): Step[] {
  const file = join(data, 'steps.toml');
  if (!existsSync(file)) {
    writeWhole(file, writeSteps(DEFAULT_STEPS));
    return [...DEFAULT_STEPS];
  }
  return readSteps(readFileSync(file, 'utf8'), file);
}

export function saveDefaultSteps(data: string, steps: readonly Step[]): void {
  writeWhole(join(data, 'steps.toml'), writeSteps(steps));
}
