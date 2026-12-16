// The plan shown by kind (argofab-94): the kinds its board has, in the board's order, named in the plural with how many
// cards each has; which cards the kinds picked and the words written leave in sight. The kinds are Mythwright's board's
// own, so none is written here. Plain values and pure functions.

import type { Board, PlanCard } from './plan.ts';

/** A kind's name for many of them: `feature` is "Features", `story` "Stories", `fix` "Fixes". */
export function pluralOf(kind: string): string {
  const many = /[^aeiou]y$/i.test(kind) ? `${kind.slice(0, -1)}ies` : /(s|x|z|ch|sh)$/i.test(kind) ? `${kind}es` : `${kind}s`;
  return many.charAt(0).toUpperCase() + many.slice(1);
}

export interface KindCount {
  kind: string;
  name: string;
  count: number;
}

/** The kinds the board's cards are of, those with none left out; a card of no kind, or one the board no longer has, last. */
export function kindsOf(board: Pick<Board, 'cards' | 'kinds'>): KindCount[] {
  const counts = new Map<string, number>();
  for (const card of board.cards) counts.set(card.kind, (counts.get(card.kind) ?? 0) + 1);
  const known = board.kinds.map((one) => one.name).filter((one) => counts.has(one));
  const rest = [...counts.keys()].filter((one) => !known.includes(one)).sort();
  return [...known, ...rest].map((kind) => ({ kind, name: kind ? pluralOf(kind) : 'No kind', count: counts.get(kind)! }));
}

/** What the button over the plan says: "All cards", or the kinds shown ("Features, Bugs"), past three how many. */
export function kindsSaid(all: readonly KindCount[], picked: readonly string[]): string {
  const shown = all.filter((one) => picked.includes(one.kind));
  if (!shown.length) return 'All cards';
  return shown.length > 3 ? `${shown.length} kinds` : shown.map((one) => one.name).join(', ');
}

/** The cards in sight: of the kinds picked (all, where none is), and with every word written somewhere in them, the
 *  workstream and what they are part of too. */
export function inSight(cards: readonly PlanCard[], picked: readonly string[], words: string): PlanCard[] {
  const asked = words.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const there = picked.filter((kind) => cards.some((one) => one.kind === kind));
  const titles = new Map(cards.map((one) => [one.id, one.title]));
  return cards.filter((one) => {
    if (there.length && !there.includes(one.kind)) return false;
    const all = [one.title, one.kind, one.priority, one.milestone, one.id, ...one.labels, titles.get(one.partOf ?? '') ?? ''].join(' ').toLowerCase();
    return asked.every((word) => all.includes(word));
  });
}
