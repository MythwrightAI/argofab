// The plan as a graph from start to finish: each card placed by what it waits on (left to right), a lane for each
// workstream, each milestone a band over the columns its cards stand in, the longest chain drawn strong and the cards
// that can start now marked. It zooms, pans and drags as every surface of moon glass does (Ctrl and the wheel or a
// pinch to zoom, the wheel or a drag on nothing to pan, 0 to fit, 1 for 100%). A card dragged onto another makes
// that one wait on it, written to Mythwright, which refuses a circle with a sentence; a click opens the card's details.
// The plan in levels, drilled into in depth, is the Levels view beside it (levels.tsx).

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { NavTarget, View2D } from '../../moonglass/src/core/navigate.ts';
import { actualSize, fitBox, panBy, toContent, zoomAbout } from '../../moonglass/src/core/navigate.ts';
import { navigate } from '../../moonglass/src/nav/index.ts';
import type { Board, PlanCard } from '../shared/plan.ts';
import { CARD_H, CARD_W, criticalPath, layout, wouldCircle } from '../shared/plan.ts';
import type { Marks } from './plan.tsx';
import { Chips } from './plan.tsx';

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

export function GraphView({ app, board, cards, marks, open, act, pinned, commenting }: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View2D>({ x: 0, y: 0, scale: 1 });
  const [link, setLink] = useState<{ from: string; x: number; y: number; over: string | null } | null>(null);
  // An epic is not worked itself: it is drawn as a band around its parts, which are the cards laid out.
  const drawn = useMemo(() => cards.filter((one) => !marks.parts.has(one.id)), [cards, marks]);
  const laid = useMemo(() => layout(drawn), [drawn]);
  const chain = useMemo(() => criticalPath(drawn), [drawn]);
  const at = new Map(laid.nodes.map((one) => [one.id, one]));
  // What the navigation's target reads when the pointer moves: the latest, not what was there when it was made.
  const latest = useRef({ view, laid, cards, open, act, board });
  latest.current = { view, laid, cards, open, act, board };
  const fitted = useRef(false);

  const size = () => ({ width: surface.current?.clientWidth ?? 0, height: surface.current?.clientHeight ?? 0 });
  const fit = () => {
    const { width, height } = size();
    if (!width || !height) return;
    const { laid: now } = latest.current;
    setView(fitBox({ x: 0, y: 0, width: now.width, height: now.height }, width, height, 32, { min: LIMITS.min, max: 1.2 }));
  };
  // Fitted the first time it is seen whole (the pane is drawn hidden until chosen).
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const seen = new ResizeObserver(() => {
      if (!fitted.current && element.clientWidth) {
        fitted.current = true;
        fit();
      }
    });
    seen.observe(element);
    return () => seen.disconnect();
  }, []);

  // Laid on before the page is painted, so a click on what comment mode shows is heard as comment mode hears it.
  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    const hit = (x: number, y: number) => latest.current.laid.nodes.find((one) => x >= one.x && x <= one.x + CARD_W && y >= one.y && y <= one.y + CARD_H)?.id ?? null;
    let drag: { from: string; moved: number; x: number; y: number } | null = null;
    const target: NavTarget = {
      zoomBy: (factor, where) => setView((was) => zoomAbout(was, factor, where ?? { x: size().width / 2, y: size().height / 2 }, LIMITS)),
      panBy: (dx, dy) => setView((was) => panBy(was, dx, dy)),
      fit,
      actualSize: () => setView((was) => actualSize(was, size().width, size().height)),
      dragStart: (where) => {
        if (commenting) return false;
        const point = toContent(latest.current.view, where.x, where.y);
        const from = hit(point.x, point.y);
        if (!from) return false;
        drag = { from, moved: 0, ...point };
        return true;
      },
      dragMove: (dx, dy) => {
        if (!drag) return;
        const scale = latest.current.view.scale;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        drag.x += dx / scale;
        drag.y += dy / scale;
        if (drag.moved > 4) setLink({ from: drag.from, x: drag.x, y: drag.y, over: hit(drag.x, drag.y) });
      },
      dragEnd: () => {
        const done = drag;
        drag = null;
        setLink(null);
        if (!done) return;
        if (done.moved <= 4) return latest.current.open(done.from);
        const onto = hit(done.x, done.y);
        const card = latest.current.board.cards.find((one) => one.id === onto);
        if (!card || card.id === done.from || card.after.includes(done.from)) return;
        void latest.current.act({ id: card.id, after: [...card.after, done.from] });
      },
      dragCancel: () => {
        drag = null;
        setLink(null);
      },
    };
    return navigate(app, element, target, { wheel: 'pan', leftPans: !commenting });
  }, [app, commenting]);

  const title = (id: string) => board.cards.find((one) => one.id === id)?.title ?? id;
  const onChain = (from: string, to: string) => {
    const here = chain.indexOf(to);
    return here > 0 && chain[here - 1] === from;
  };
  const edges = drawn.flatMap((card) => card.after.filter((one) => at.has(one)).map((from) => ({ from, to: card.id })));
  const epics = [...marks.parts]
    .map(([epic, parts]) => {
      const spots = parts.map((id) => at.get(id)).filter(Boolean) as { x: number; y: number }[];
      if (!spots.length) return null;
      // A halo around each part (so a card that is not one is never inside it), named over the first.
      const first = [...spots].sort((a, b) => a.y - b.y || a.x - b.x)[0]!;
      return { id: epic, title: title(epic), spots, first };
    })
    .filter(Boolean) as { id: string; title: string; spots: { x: number; y: number }[]; first: { x: number; y: number } }[];
  const path = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const bend = Math.max(40, (to.x - from.x) / 2);
    return `M${from.x},${from.y} C${from.x + bend},${from.y} ${to.x - bend},${to.y} ${to.x},${to.y}`;
  };
  const circle = link?.over && link.over !== link.from ? wouldCircle(board.cards, link.over, link.from) : null;
  return (
    <div class="plan-graph-holder">
    <div
      class={`plan-graph ${commenting ? 'is-commenting' : ''}`}
      ref={surface}
      aria-label="The plan from start to finish: drag a card onto another to make that one wait on it"
      // Moved by its view, never scrolled: focusing a card would scroll it, and the view would no longer say where it is.
      onScroll={(event) => ((event.currentTarget as HTMLElement).scrollTop = (event.currentTarget as HTMLElement).scrollLeft = 0)}
    >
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
        {epics.map((one) => (
          <div key={one.id} class="plan-epic" data-card={one.id}>
            {one.spots.map((spot, index) => (
              <div key={index} class="plan-epic-halo" style={{ left: `${spot.x - 8}px`, top: `${spot.y - 8}px`, width: `${CARD_W + 16}px`, height: `${CARD_H + 16}px` }} />
            ))}
            <span class="plan-epic-name" style={{ left: `${one.first.x}px`, top: `${one.first.y - 24}px`, color: marks.ink('epic') }}>
              {one.title}
            </span>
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
              <path key={`${from}-${to}`} class={`plan-edge ${strong ? 'is-strong' : ''} ${marks.done.has(from) ? 'is-done' : ''}`} d={path({ x: a.x + CARD_W, y: a.y + CARD_H / 2 }, { x: b.x - 2, y: b.y + CARD_H / 2 })} marker-end={`url(#${strong ? 'plan-arrow-strong' : 'plan-arrow'})`}>
                <title>
                  {title(to)} waits on {title(from)}
                </title>
              </path>
            );
          })}
          {link && at.get(link.from) && <path class={`plan-edge is-linking ${circle ? 'is-refused' : ''}`} d={path({ x: at.get(link.from)!.x + CARD_W, y: at.get(link.from)!.y + CARD_H / 2 }, { x: link.x, y: link.y })} />}
        </svg>
        {drawn.map((card) => {
          const spot = at.get(card.id);
          if (!spot) return null;
          return (
            <div
              key={card.id}
              // A pin's marker and its thread are pressed as themselves, not as the surface that zooms and pans.
              onPointerDown={(event) => (event.target as Element).closest('.mg-pin, .mg-pin-dialog, .mg-pins-resolved') && event.stopPropagation()}
              class={`plan-node ${link?.over === card.id && link.over !== link.from ? (circle ? 'is-refusing' : 'is-target') : ''}`} style={{ left: `${spot.x}px`, top: `${spot.y}px`, width: `${CARD_W}px`, height: `${CARD_H}px` }}>
              {pinned(
                card,
                <div
                  class={`plan-node-face ${marks.done.has(card.id) ? 'is-done' : ''} ${marks.ready.has(card.id) && !marks.done.has(card.id) ? 'is-ready' : ''} ${marks.critical.has(card.id) ? 'is-critical' : ''}`}
                  data-card={card.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`${card.title}${card.after.length ? `, waits on ${card.after.map(title).join(', ')}` : ''}${marks.ready.has(card.id) ? ', can start now' : ''}`}
                  title={card.title}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      open(card.id);
                    }
                  }}
                >
                  <Chips card={card} marks={{ ...marks, critical: new Set() }} />
                  <span class="plan-node-title">{card.title}</span>
                </div>,
              )}
            </div>
          );
        })}
      </div>
    </div>
      {link && circle && (
        <p class="plan-graph-say" role="status">
          "{title(link.over!)}" cannot wait on "{title(link.from)}": they would wait on each other in a circle.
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
