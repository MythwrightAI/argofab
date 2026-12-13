// A session's objectives (its steps) as a plain file, its folder's `steps.toml`, shaped as Mythwright mirrors a
// table's rows (decision 0017): a [table] saying its fields and their kinds, then a [[step]] for each row with a typed
// value per field. Written from the transcript after each entry, for people and other programs to read.
//
// Only this shape is read: [table] and [[step]] headers, `key = "string"` (with \" \\ \n \t escapes) and
// `key = number`, comments and blank lines. Anything else is a sentence saying which line.

import type { Step } from '../shared/steps.ts';
import { newStepId } from '../shared/steps.ts';

/** The table's fields, as a Mythwright table names them: an id, a kind, and what the person reads. */
export const FIELDS = [
  { id: 'order', kind: 'number', name: 'Order' },
  { id: 'id', kind: 'text', name: 'Id' },
  { id: 'name', kind: 'text', name: 'Step' },
  { id: 'learn', kind: 'text', name: 'What to learn there' },
] as const;

export const quote = (text: string) => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t')}"`;

export function writeSteps(steps: readonly Step[]): string {
  const lines = [
    "# The interview's objectives, as the panel's Objectives table holds them. Each [[step]] is a row; `order` puts them",
    '# in order, `id` stays as one is renamed, `learn` is what to learn or do there, and `group` (where set) the left',
    "# column's group it stands in (by default Initial setup, or Build setup for those every interview ends with).",
    '',
    '[table]',
    'name = "steps"',
    ...FIELDS.map((field) => `field.${field.id} = ${quote(field.kind)}`),
    '',
  ];
  steps.forEach((step, at) => lines.push('[[step]]', `order = ${at + 1}`, `id = ${quote(step.id)}`, `name = ${quote(step.name)}`, `learn = ${quote(step.learn)}`, ...(step.group ? [`group = ${quote(step.group)}`] : []), ''));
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
      const group = String(row.group ?? '').trim();
      steps.push({ id, name, learn: String(row.learn ?? '').trim(), ...(group ? { group } : {}) });
    });
  if (!steps.length) throw new Error(`${file}: holds no [[step]]`);
  return steps;
}
