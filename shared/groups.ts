// The left column's groups (the owner, 2026-12-13: the setup steps folded away once done; the initial instructions
// still there, mattering less as the process goes on). Groups are data: each objective names its group (`group` in the
// session's steps, which the agent or the person may set), and one that names none is in the group its kind is in:
// "Initial setup" holds the initial instructions, the agent's objectives up to approving the spec and Edit
// objectives; "Build setup" the objectives every interview ends with. A group a step names that is not one of these
// is added after them, in the order its first step comes. Pure.

import type { Step } from './steps.ts';

export interface Group {
  id: string;
  name: string;
  /** Its lines in order: `start` (Initial instructions), an objective's id, or `edit` (Edit objectives). */
  lines: string[];
}

export const SETUP_GROUP = 'setup';
export const BUILD_GROUP = 'build';
const NAMES: Record<string, string> = { [SETUP_GROUP]: 'Initial setup', [BUILD_GROUP]: 'Build setup' };

/** A group's id from its name, as a step may give either. */
const idOf = (said: string) => {
  const known = Object.entries(NAMES).find(([id, name]) => id === said || name.toLowerCase() === said.trim().toLowerCase());
  return known ? known[0] : said.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || SETUP_GROUP;
};

/** The groups of the column for these objectives, with the initial instructions where there are some to show. */
export function groupsOf(steps: readonly Step[], start: boolean): Group[] {
  const groups = new Map<string, Group>();
  const into = (id: string, name: string) => groups.get(id) ?? (groups.set(id, { id, name, lines: [] }), groups.get(id)!);
  into(SETUP_GROUP, NAMES[SETUP_GROUP]!);
  if (start) into(SETUP_GROUP, '').lines.push('start');
  for (const step of steps) {
    const id = step.group ? idOf(step.group) : step.fixed ? BUILD_GROUP : SETUP_GROUP;
    into(id, NAMES[id] ?? step.group!.trim()).lines.push(step.id);
  }
  into(SETUP_GROUP, '').lines.push('edit');
  // Initial setup first, Build setup next, then any other in the order its first step came.
  const order = [SETUP_GROUP, BUILD_GROUP];
  return [...groups.values()].filter((one) => one.lines.length).sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
}

/** How far a group has come, as its heading counts it: its lines done, of its lines (Edit objectives not counted). */
export function countOf(group: Group, done: (line: string) => boolean): { done: number; of: number } {
  const counted = group.lines.filter((one) => one !== 'edit');
  return { done: counted.filter(done).length, of: counted.length };
}
