// Changes asked for as one entry of several, with the things they are about (argofab-85): read in an interview that has
// them, and taken at `/api/changes`. The panel sends none now: what should change is said in Chat (argofab-88). Plain values.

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
