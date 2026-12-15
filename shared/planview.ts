// Where the plan's map stands as it is opened and as a card is pressed (argofab-83): a view is the content point at the
// surface's top left and the scale. Pure; graph.tsx and levels.tsx hold the view.

import { CARD_H, CARD_W } from './plan.ts';
import type { Layout } from './plan.ts';

export interface View {
  x: number;
  y: number;
  scale: number;
}

/** The smallest a card is still read at, and what a plan too large for that is opened at. */
export const READS_AT = 0.8;
export const OPENS_AT = 0.95;
/** What stays in view over a card: its lane's first line and the milestone's name. */
const HEAD = 78;

/**
 * Where the map opens: whole, where every card can be read so (`whole`); else at a size to read, where most of the cards
 * that can start now are in view at once, the earliest place where several do as well.
 */
export function openingView(laid: Layout, ready: ReadonlySet<string>, room: { width: number; height: number }, whole: View): View {
  if (whole.scale >= READS_AT) return whole;
  const scale = OPENS_AT;
  const [width, height] = [room.width / scale, room.height / scale];
  const start = laid.nodes.filter((one) => ready.has(one.id));
  const wanted = start.length ? start : laid.nodes;
  const lead = Math.min(...laid.nodes.map((one) => one.x), 0);
  const least = Math.min(...laid.nodes.map((one) => one.x));
  // The lanes' names are kept in view where the cards are the first columns'.
  const xs = [lead, ...wanted.map((one) => (one.x === least ? lead : one.x - 24))];
  const ys = [0, ...wanted.map((one) => Math.max(0, one.y - HEAD))];
  let best = { x: lead, y: 0, seen: -1 };
  for (const x of xs)
    for (const y of ys) {
      const seen = wanted.filter((one) => one.x >= x && one.x + CARD_W <= x + width && one.y >= y && one.y + CARD_H <= y + height).length;
      if (seen > best.seen || (seen === best.seen && x + y < best.x + best.y)) best = { x, y, seen };
    }
  return { x: best.x, y: best.y, scale };
}

/** The view moved only as far as brings a card whole into the room, `margin` pixels clear of its edges. */
export function broughtIn(view: View, card: { x: number; y: number }, room: { width: number; height: number }, margin = 24): View {
  const along = (at: number, size: number, from: number, length: number) => {
    const edge = margin / view.scale;
    if (at - edge < from) return at - edge;
    if (at + size + edge > from + length) return at + size + edge - length;
    return from;
  };
  return { ...view, x: along(card.x, CARD_W, view.x, room.width / view.scale), y: along(card.y, CARD_H, view.y, room.height / view.scale) };
}
