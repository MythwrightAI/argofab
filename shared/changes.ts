// What a person asks to have changed (argofab-85): the things it is about, the list of changes as one entry's words, and
// what became of each asking: which version answered it. Plain values; ui/changes.tsx is the drawer they are written in.

import type { Entry, Folded, PinFolded } from './said.ts';

export type Part = 'spec' | 'prototype' | 'plan';
export const PARTS: readonly Part[] = ['spec', 'prototype', 'plan'];
export const MOST_CHANGES = 40;

/** What changes were about: the parts said, or the one word an entry from before the drawer says. */
export function aboutParts(entry: { about?: string; parts?: readonly Part[] }): Part[] {
  if (entry.parts?.length) return PARTS.filter((one) => entry.parts!.includes(one));
  return entry.about === 'both' ? ['spec', 'prototype'] : entry.about === 'prototype' ? ['prototype'] : ['spec'];
}

/** A list of changes as one text: one stands as it is written, several are numbered. */
export const changesText = (items: readonly string[]): string => (items.length === 1 ? items[0]! : items.map((one, at) => `${at + 1}. ${one}`).join('\n'));

/** What changes were about, in words: "the spec (version 2), the prototype (version 1) and the plan". */
export function partsSaid(parts: readonly Part[], versions: Partial<Record<Part, number | null>>): string {
  const all = parts.map((one) => `the ${one}${versions[one] ? ` (version ${versions[one]})` : ''}`);
  return all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
}

/** One asking: what it listed, and the versions that came of it, the first of each part after it. */
export interface Asking {
  seq: number;
  at: string;
  items: string[];
  parts: Part[];
  done: { part: Part; version: number }[];
  /** What the agent said last about it: its last words after it and before the next asking. */
  said: string | null;
}

/** Every asking for changes, the newest first. */
export function askings(entries: readonly Entry[]): Asking[] {
  const all = entries.filter((one) => one.kind === 'changes');
  return all
    .map((one, at) => {
      const parts = aboutParts(one);
      const until = all[at + 1]?.seq ?? Infinity;
      const after = entries.filter((later) => later.seq > one.seq);
      const done = parts.flatMap((part) => {
        const came = after.find((later) => later.kind === part && later.from === 'agent');
        return came && 'version' in came ? [{ part, version: came.version as number }] : [];
      });
      const said = after.findLast((later) => later.kind === 'say' && later.seq < until);
      return { seq: one.seq, at: one.at, items: one.items?.length ? [...one.items] : [one.text], parts, done, said: said?.kind === 'say' ? said.text : null };
    })
    .reverse();
}

/** The comments still open: placed and not resolved, the newest first; `answered` where the agent spoke last. */
export function openComments(state: Pick<Folded, 'pins'>): { pin: PinFolded; answered: boolean }[] {
  return state.pins
    .filter((one) => !one.resolved)
    .map((pin) => ({ pin, answered: pin.thread.at(-1)?.who === 'agent' }))
    .reverse();
}
