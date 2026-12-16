// The lines of the plan's map (graph.tsx, levels.tsx): what waits on what, the longest chain drawn strong. With a card
// open, its own lines are lit and every other dimmed (argofab-83), so they can be followed.

import type { ComponentChildren } from 'preact';
import type { Layout, PlanCard } from '../shared/plan.ts';
import { CARD_H, CARD_W } from '../shared/plan.ts';

interface Point {
  x: number;
  y: number;
}

/** A line from a card's right edge to another's left. */
export function lineOf(from: Point, to: Point): string {
  const bend = Math.max(40, (to.x - from.x) / 2);
  return `M${from.x},${from.y} C${from.x + bend},${from.y} ${to.x - bend},${to.y} ${to.x},${to.y}`;
}

/** Where a line leaves a card. */
export const leaves = (card: Point): Point => ({ x: card.x + CARD_W, y: card.y + CARD_H / 2 });

export function Lines({ laid, cards, chain, done, dim, opened, title, children }: { laid: Layout; cards: readonly PlanCard[]; chain: readonly string[]; done: ReadonlySet<string>; dim: ReadonlySet<string>; opened: string | null; title: (id: string) => string; children?: ComponentChildren }) {
  const at = new Map(laid.nodes.map((one) => [one.id, one]));
  const onChain = (from: string, to: string) => {
    const here = chain.indexOf(to);
    return here > 0 && chain[here - 1] === from;
  };
  const all = cards.flatMap((card) => card.after.filter((one) => at.has(one) && at.has(card.id)).map((from) => ({ from, to: card.id, lit: opened !== null && (from === opened || card.id === opened) })));
  const lit = all.some((one) => one.lit);
  return (
    <svg class={`plan-edges ${lit ? 'has-lit' : ''}`} width={laid.width} height={laid.height} aria-hidden="true">
      <defs>
        {(['', 'strong', 'lit'] as const).map((one) => (
          <marker key={one} id={`plan-arrow${one && `-${one}`}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0,0 L8,4 L0,8 z" class={`plan-arrow ${one && `is-${one}`}`} />
          </marker>
        ))}
      </defs>
      {/* The lit ones last, over the rest. */}
      {[...all.filter((one) => !one.lit), ...all.filter((one) => one.lit)].map(({ from, to, lit: shines }) => {
        const strong = onChain(from, to);
        const b = at.get(to)!;
        return (
          <path key={`${from}-${to}`} class={`plan-edge ${strong ? 'is-strong' : ''} ${shines ? 'is-lit' : ''} ${done.has(from) ? 'is-done' : ''} ${dim.has(from) || dim.has(to) ? 'is-dim' : ''}`} d={lineOf(leaves(at.get(from)!), { x: b.x - 2, y: b.y + CARD_H / 2 })} marker-end={`url(#plan-arrow${shines ? '-lit' : strong ? '-strong' : ''})`}>
            <title>
              {title(to)} waits on {title(from)}
            </title>
          </path>
        );
      })}
      {children}
    </svg>
  );
}
