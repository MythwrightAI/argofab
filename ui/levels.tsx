// The plan in levels (the Levels view, beside the flat Graph of graph.tsx), from start to finish: the top level is the cards that are no card's part (the
// epics, and what stands alone), each laid out by what it waits on (left to right), a lane for each workstream, each
// milestone a band over its columns, the longest chain drawn strong and what can start now marked. Going into a card
// with parts (Enter, a double click, or its "parts" mark) drills down: the camera goes toward it, the level passes
// by and fades as it goes, and the card's parts come in toward the person; going up (Backspace, Esc, a crumb) is the
// same backwards. Reduced motion and the plainer tiers have a cross-fade and no movement.
//
// The depth is CSS's own 3D (a perspective, and each level moved along it), which the browser composes on the GPU,
// over the cards as HTML: moon glass's GPU ladder or its three.js view would draw them as pictures, and lose what
// HTML gives each card here (its text, focus and keys, a screen reader's reading, and pins).
//
// It zooms, pans and drags as every surface of moon glass does. A card dragged onto another makes that one wait on
// it; Shift and a drag makes it a part of the other instead; a card dropped on a crumb becomes a part of that level
// (the top: of none). Mythwright refuses what it does not allow, with its sentence. A click opens a card's details.
// The cards move to where a change of the plan puts them, rather than being drawn again from nothing.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { NavTarget, View2D } from '../../moonglass/src/core/navigate.ts';
import { actualSize, fitBox, panBy, toContent, toSurface, zoomAbout } from '../../moonglass/src/core/navigate.ts';
import { navigate } from '../../moonglass/src/nav/index.ts';
import type { Board, Layout, PlanCard } from '../shared/plan.ts';
import { CARD_H, CARD_W, criticalPath, layout, wouldCircle } from '../shared/plan.ts';
import type { Marks } from './plan.tsx';
import { Chips } from './plan.tsx';
import { animationsOff } from './motion.ts';

interface Props {
  app: MoonGlass;
  board: Board;
  cards: PlanCard[];
  marks: Marks;
  open: (id: string) => void;
  act: (body: Record<string, unknown>) => Promise<boolean>;
  pinned: (card: PlanCard, face: ComponentChildren) => ComponentChildren;
  commenting: boolean;
}

const LIMITS = { min: 0.15, max: 2.5 };
const TAKES_MS = 520;

/** The cards of a level: the parts of `parent`, or at the top those that are no shown card's part. */
export function levelOf(cards: readonly PlanCard[], parent: string): PlanCard[] {
  return parent ? cards.filter((one) => one.partOf === parent) : cards.filter((one) => !one.partOf || !cards.some((other) => other.id === one.partOf));
}

/** Whether the movement is left out: the person asks for less motion, or the tier is a plainer one. */
const still = () => animationsOff() || ['reduced', 'flat'].includes(document.documentElement.dataset.tier ?? '');

interface Leaving {
  cards: PlanCard[];
  laid: Layout;
  view: View2D;
  way: 'in' | 'out';
  /** Where the camera goes (in) or comes from (out), on the surface. */
  origin: { x: number; y: number };
}

export function LevelsView({ app, board, cards, marks, open, act, pinned, commenting }: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLDivElement>(null);
  const passing = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState<string[]>([]);
  const [view, setView] = useState<View2D>({ x: 0, y: 0, scale: 1 });
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [link, setLink] = useState<{ from: string; x: number; y: number; over: string | null; parent: boolean } | null>(null);
  // A level whose card was taken away, or moved out of it, is left for the nearest that is still there.
  const parent = [...path].reverse().find((id) => cards.some((one) => one.id === id)) ?? '';
  const shown = useMemo(() => levelOf(cards, parent), [cards, parent]);
  const laid = useMemo(() => layout(shown), [shown]);
  const chain = useMemo(() => criticalPath(shown), [shown]);
  const latest = useRef({ view, laid, shown, board, act, open, parent });
  latest.current = { view, laid, shown, board, act, open, parent };
  const fitted = useRef('');

  const size = () => ({ width: surface.current?.clientWidth ?? 0, height: surface.current?.clientHeight ?? 0 });
  const fitOf = (of: Layout) => {
    const { width, height } = size();
    return width && height ? fitBox({ x: 0, y: 0, width: of.width, height: of.height }, width, height, 32, { min: LIMITS.min, max: 1.2 }) : null;
  };
  const fit = () => {
    const next = fitOf(latest.current.laid);
    if (next) setView(next);
  };
  // Each level is fitted the first time it is seen whole (the pane is drawn hidden until chosen).
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const seen = new ResizeObserver(() => {
      if (fitted.current !== latest.current.parent && element.clientWidth) {
        fitted.current = latest.current.parent;
        fit();
      }
    });
    seen.observe(element);
    return () => seen.disconnect();
  }, []);

  /** Into a card's parts, or up to a level of the path (its index; -1 the top). */
  const go = (to: string[], way: 'in' | 'out', origin?: { x: number; y: number }) => {
    const { width, height } = size();
    setLeaving({ cards: latest.current.shown, laid: latest.current.laid, view: latest.current.view, way, origin: origin ?? { x: width / 2, y: height / 2 } });
    setPath(to);
    const next = layout(levelOf(cards, to.at(-1) ?? ''));
    const fitted2 = fitOf(next);
    if (fitted2) setView(fitted2);
    fitted.current = to.at(-1) ?? '';
    requestAnimationFrame(() => surface.current?.querySelector<HTMLElement>('.plan-level.is-current .plan-node-face')?.focus({ preventScroll: true }));
  };
  const into = (id: string) => {
    if (!marks.parts.has(id)) return open(id);
    const spot = latest.current.laid.nodes.find((one) => one.id === id);
    const at = spot ? toSurface(latest.current.view, spot.x + CARD_W / 2, spot.y + CARD_H / 2) : undefined;
    go([...path.slice(0, path.indexOf(parent) + 1), id], 'in', at);
  };
  const up = (to = path.indexOf(parent) - 1) => {
    if (!parent) return;
    go(path.slice(0, to + 1), 'out');
  };

  // The passing: the level gone through goes past (in) or away (out) and fades, the next comes toward the person.
  useLayoutEffect(() => {
    if (!leaving) return;
    const gone = passing.current;
    const come = current.current;
    const done = () => setLeaving(null);
    if (!gone || !come) return done();
    const plain = still();
    const near = 'translateZ(420px)';
    const far = 'translateZ(-900px)';
    const out = plain ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'translateZ(0)', opacity: 1 }, { transform: leaving.way === 'in' ? near : far, opacity: 0 }];
    const inn = plain ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: leaving.way === 'in' ? far : near, opacity: 0 }, { transform: 'translateZ(0)', opacity: 1 }];
    if (surface.current) surface.current.style.perspectiveOrigin = `${leaving.origin.x}px ${leaving.origin.y}px`;
    gone.animate(out, { duration: TAKES_MS, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' });
    const coming = come.animate(inn, { duration: TAKES_MS, delay: plain ? 0 : 90, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' });
    coming.onfinish = done;
    coming.oncancel = done;
    return () => coming.cancel();
  }, [leaving]);

  // Laid on before the page is painted, so a click on what comment mode shows is heard as comment mode hears it.
  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    const hit = (x: number, y: number) => latest.current.laid.nodes.find((one) => x >= one.x && x <= one.x + CARD_W && y >= one.y && y <= one.y + CARD_H)?.id ?? null;
    let drag: { from: string; moved: number; x: number; y: number; parent: boolean; client: { x: number; y: number } } | null = null;
    const pointed = (event: PointerEvent) => {
      if (!drag) return;
      drag.client = { x: event.clientX, y: event.clientY };
      drag.parent = event.shiftKey;
    };
    window.addEventListener('pointermove', pointed, true);
    const shiftOn = { now: false };
    const shift = (event: PointerEvent) => (shiftOn.now = event.shiftKey);
    window.addEventListener('pointerdown', shift, true);
    const target: NavTarget = {
      zoomBy: (factor, where) => setView((was) => zoomAbout(was, factor, where ?? { x: size().width / 2, y: size().height / 2 }, LIMITS)),
      panBy: (dx, dy) => setView((was) => panBy(was, dx, dy)),
      fit,
      actualSize: () => setView((was) => actualSize(was, size().width, size().height)),
      // The arrows go from card to card of the level (the nearest that way), panning where no card has the keyboard.
      nudge: (dx, dy) => {
        const focused = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('.plan-level.is-current [data-card]');
        const nodes = latest.current.laid.nodes;
        const from = nodes.find((one) => one.id === focused?.dataset.card);
        if (!from) return false;
        const ahead = nodes
          .filter((one) => one.id !== from.id && (dx ? Math.sign(one.x - from.x) === Math.sign(dx) : Math.sign(one.y - from.y) === Math.sign(dy)))
          .sort((a, b) => Math.hypot(a.x - from.x, (a.y - from.y) * 2) - Math.hypot(b.x - from.x, (b.y - from.y) * 2))[0];
        if (ahead) element.querySelector<HTMLElement>(`.plan-level.is-current [data-card="${ahead.id}"]`)?.focus({ preventScroll: true });
        return true;
      },
      dragStart: (where) => {
        if (commenting) return false;
        const point = toContent(latest.current.view, where.x, where.y);
        const from = hit(point.x, point.y);
        if (!from) return false;
        const box = element.getBoundingClientRect();
        drag = { from, moved: 0, ...point, parent: shiftOn.now, client: { x: box.left + where.x, y: box.top + where.y } };
        return true;
      },
      dragMove: (dx, dy) => {
        if (!drag) return;
        const scale = latest.current.view.scale;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        drag.x += dx / scale;
        drag.y += dy / scale;
        if (drag.moved > 4) setLink({ from: drag.from, x: drag.x, y: drag.y, over: hit(drag.x, drag.y), parent: drag.parent });
      },
      dragEnd: () => {
        const done = drag;
        drag = null;
        setLink(null);
        if (!done) return;
        if (done.moved <= 4) return latest.current.open(done.from);
        const { board, act } = latest.current;
        // Dropped on a crumb: a part of that level's card (the top: of none).
        const crumb = document.elementFromPoint(done.client.x, done.client.y)?.closest<HTMLElement>('[data-level]');
        if (crumb) return void act({ id: done.from, partOf: crumb.dataset.level ?? '' });
        const onto = hit(done.x, done.y);
        const card = board.cards.find((one) => one.id === onto);
        if (!card || card.id === done.from) return;
        if (done.parent) return void act({ id: done.from, partOf: card.id });
        if (!card.after.includes(done.from)) void act({ id: card.id, after: [...card.after, done.from] });
      },
      dragCancel: () => {
        drag = null;
        setLink(null);
      },
    };
    const away = navigate(app, element, target, { wheel: 'pan', leftPans: !commenting });
    return () => {
      away();
      window.removeEventListener('pointermove', pointed, true);
      window.removeEventListener('pointerdown', shift, true);
    };
  }, [app, commenting]);

  const title = (id: string) => board.cards.find((one) => one.id === id)?.title ?? id;
  const circle = link && !link.parent && link.over && link.over !== link.from ? wouldCircle(board.cards, link.over, link.from) : null;
  const crumbs = [{ id: '', title: 'Plan' }, ...path.slice(0, path.indexOf(parent) + 1).map((id) => ({ id, title: title(id) }))];
  return (
    <div class="plan-graph-holder">
      <nav class="plan-crumbs" aria-label="The levels of the plan">
        {crumbs.map((one, index) => (
          <span key={one.id || 'top'} class="plan-crumb-holder">
            {index > 0 && <span class="dim" aria-hidden="true">›</span>}
            <button class={`plan-crumb ${index === crumbs.length - 1 ? 'is-here' : ''}`} data-level={one.id} aria-current={index === crumbs.length - 1 ? 'location' : undefined} onClick={() => index < crumbs.length - 1 && up(index - 1)}>
              {one.title}
            </button>
          </span>
        ))}
        <span class="dim plan-crumbs-say">{parent ? `${shown.length} parts · Backspace goes up` : 'Enter goes into a card with parts'}</span>
      </nav>
      <div
        class={`plan-graph plan-depth ${commenting ? 'is-commenting' : ''}`}
        ref={surface}
        aria-label="The plan in levels: Enter goes into a card's parts, Backspace up; drag a card onto another to make that one wait on it, with Shift to make it its part"
        // Moved by its view, never scrolled: focusing a card would scroll it, and the view would no longer say where it is.
        onScroll={(event) => ((event.currentTarget as HTMLElement).scrollTop = (event.currentTarget as HTMLElement).scrollLeft = 0)}
        onKeyDown={(event) => {
          if ((event.key === 'Backspace' || event.key === 'Escape') && parent && !(event.target as Element).closest('input, textarea, .mg-pin-dialog')) {
            event.preventDefault();
            up();
          }
        }}
      >
        {leaving && (
          <div class="plan-level is-passing" ref={passing} aria-hidden="true">
            <Level laid={leaving.laid} view={leaving.view} cards={leaving.cards} board={board} marks={marks} chain={[]} />
          </div>
        )}
        <div class="plan-level is-current" ref={current} key={parent || 'top'}>
          <Level
            laid={laid}
            view={view}
            cards={shown}
            board={board}
            marks={marks}
            chain={chain}
            link={link}
            circle={circle}
            node={(card, face) => pinned(card, face)}
            onNodeKey={(card, event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                into(card.id);
              }
            }}
            onInto={into}
          />
        </div>
      </div>
      {link && circle && (
        <p class="plan-graph-say" role="status">
          "{title(link.over!)}" cannot wait on "{title(link.from)}": they would wait on each other in a circle.
        </p>
      )}
      {link?.parent && link.over && (
        <p class="plan-graph-say is-quiet" role="status">
          "{title(link.from)}" becomes a part of "{title(link.over)}".
        </p>
      )}
      <div class="plan-graph-corner">
        <span class="dim">{Math.round(view.scale * 100)}%</span>
        <button class="mg-button quiet" onClick={fit} title="Zoom to fit (0)">
          Fit
        </button>
      </div>
    </div>
  );
}

/** One level of the plan: its bands, lanes, the edges of what waits on what, and its cards. */
function Level({
  laid,
  view,
  cards,
  board,
  marks,
  chain,
  link,
  circle,
  node,
  onNodeKey,
  onInto,
}: {
  laid: Layout;
  view: View2D;
  cards: PlanCard[];
  board: Board;
  marks: Marks;
  chain: string[];
  link?: { from: string; x: number; y: number; over: string | null; parent: boolean } | null;
  circle?: string[] | null;
  node?: (card: PlanCard, face: ComponentChildren) => ComponentChildren;
  onNodeKey?: (card: PlanCard, event: KeyboardEvent) => void;
  onInto?: (id: string) => void;
}) {
  const at = new Map(laid.nodes.map((one) => [one.id, one]));
  const title = (id: string) => board.cards.find((one) => one.id === id)?.title ?? id;
  const onChain = (from: string, to: string) => {
    const here = chain.indexOf(to);
    return here > 0 && chain[here - 1] === from;
  };
  const edges = cards.flatMap((card) => card.after.filter((one) => at.has(one)).map((from) => ({ from, to: card.id })));
  const curve = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const bend = Math.max(40, (to.x - from.x) / 2);
    return `M${from.x},${from.y} C${from.x + bend},${from.y} ${to.x - bend},${to.y} ${to.x},${to.y}`;
  };
  return (
    <div class="plan-world" style={{ transform: `scale(${view.scale}) translate(${-view.x}px, ${-view.y}px)`, width: `${laid.width}px`, height: `${laid.height}px` }}>
      {laid.milestones.map((one) => (
        <div key={one.name} class="plan-band" style={{ left: `${one.x}px`, width: `${one.width}px`, height: `${laid.height}px` }}>
          <span class="plan-band-name">{one.name}</span>
        </div>
      ))}
      {laid.lanes.map((one) => (
        <div key={one.name} class="plan-lane" style={{ top: `${one.y}px`, height: `${one.height}px`, width: `${laid.width}px` }}>
          <span class="plan-lane-name">{one.name}</span>
        </div>
      ))}
      <svg class="plan-edges" width={laid.width} height={laid.height} aria-hidden="true">
        <defs>
          <marker id="plan-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" class="plan-arrow" />
          </marker>
          <marker id="plan-arrow-strong" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" class="plan-arrow is-strong" />
          </marker>
        </defs>
        {edges.map(({ from, to }) => {
          const a = at.get(from)!;
          const b = at.get(to)!;
          const strong = onChain(from, to);
          return (
            <path key={`${from}-${to}`} class={`plan-edge ${strong ? 'is-strong' : ''} ${marks.done.has(from) ? 'is-done' : ''}`} d={curve({ x: a.x + CARD_W, y: a.y + CARD_H / 2 }, { x: b.x - 2, y: b.y + CARD_H / 2 })} marker-end={`url(#${strong ? 'plan-arrow-strong' : 'plan-arrow'})`}>
              <title>
                {title(to)} waits on {title(from)}
              </title>
            </path>
          );
        })}
        {link && at.get(link.from) && <path class={`plan-edge is-linking ${circle ? 'is-refused' : ''} ${link.parent ? 'is-parenting' : ''}`} d={curve({ x: at.get(link.from)!.x + CARD_W, y: at.get(link.from)!.y + CARD_H / 2 }, { x: link.x, y: link.y })} />}
      </svg>
      {cards.map((card) => {
        const spot = at.get(card.id);
        if (!spot) return null;
        const parts = marks.parts.get(card.id);
        const done = parts?.filter((id) => marks.done.has(id)).length ?? 0;
        const face = (
          <div
            class={`plan-node-face ${marks.done.has(card.id) ? 'is-done' : ''} ${marks.ready.has(card.id) && !marks.done.has(card.id) ? 'is-ready' : ''} ${marks.critical.has(card.id) ? 'is-critical' : ''} ${parts ? 'is-epic' : ''}`}
            data-card={card.id}
            title={card.title}
            tabIndex={node ? 0 : -1}
            role="button"
            aria-label={`${card.title}${parts ? `, ${parts.length} parts, ${done} done: Enter goes into them` : ''}${card.after.length ? `, waits on ${card.after.map(title).join(', ')}` : ''}${marks.ready.has(card.id) ? ', can start now' : ''}`}
            onKeyDown={(event) => onNodeKey?.(card, event)}
            onDblClick={() => onInto?.(card.id)}
          >
            <Chips card={card} marks={{ ...marks, critical: new Set() }} />
            <span class="plan-node-title">{card.title}</span>
            {parts && (
              <span class="plan-node-parts">
                {done} of {parts.length} parts ›
              </span>
            )}
          </div>
        );
        return (
          <div
            key={card.id}
            // A pin's marker and its thread are pressed as themselves, not as the surface that zooms and pans.
            onPointerDown={(event) => (event.target as Element).closest('.mg-pin, .mg-pin-dialog, .mg-pins-resolved') && event.stopPropagation()}
            class={`plan-node ${link?.over === card.id && link.over !== link.from ? (circle ? 'is-refusing' : 'is-target') : ''}`}
            style={{ left: `${spot.x}px`, top: `${spot.y}px`, width: `${CARD_W}px`, height: `${CARD_H}px` }}
          >
            {node ? node(card, face) : face}
          </div>
        );
      })}
    </div>
  );
}
