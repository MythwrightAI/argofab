// A map of things that hold things (argofab-89): the boxes and links of shared/frames.ts drawn where they are laid, the
// whole zoomed and panned as every surface of moon glass is. It knows nothing of what the things are: the app draws each
// card's face and each frame's head, and is told what was pressed, opened, gone out of or dropped on another; it keeps
// nothing the app should keep. moon glass is to take it over as `FrameMap` (moonglass-151), so its classes are the kit's.
//
// Each change grows out of what was there. A box in both stands moves from where it was to where it is; one that
// appears comes out of the box it is inside, and one that goes, goes back into it; by `transform` alone, and at once with
// motion off or at the flat tier. The links fade to their places once the boxes stand.
//
// One stop of Tab: the arrows go from box to box, Enter opens what has others inside it (a leaf is pressed), Esc and
// Backspace go out. A box pointed at, held by the keyboard or chosen lights the links it joins, those of it that only an
// arrow between two frames says among them; at rest every link is one quiet ink.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { NavTarget, View2D } from '../../moonglass/src/core/navigate.ts';
import { actualSize, fitBox, panBy, toContent, zoomAbout } from '../../moonglass/src/core/navigate.ts';
import { navigate } from '../../moonglass/src/nav/index.ts';
import type { Box, Laid, LaidLink } from '../shared/frames.ts';
import { EDGE, MOST_FILLED } from '../shared/frames.ts';

const LIMITS = { min: 0.15, max: 2.5 };
const GROWS_MS = 460;
const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';

export interface FrameMapProps {
  app: MoonGlass;
  laid: Laid;
  /** What is laid, by name: another has the whole of it brought into view. */
  stand: string;
  label: string;
  /** A card's face, and what a frame says over what it holds. */
  card: (box: Box) => ComponentChildren;
  frame: (box: Box) => ComponentChildren;
  /** What a box is, read out. */
  says: (box: Box) => string;
  /** What a link's number says ("5 parts wait"); nothing for a link of one. */
  counts: (link: LaidLink) => string;
  chosen: string | null;
  dim: ReadonlySet<string>;
  /** Whether a box opens, rather than being chosen. */
  opens: (id: string) => boolean;
  onOpen: (id: string) => void;
  onChoose: (id: string) => void;
  onOut: () => void;
  /** One dragged onto another, Shift held or not; `refuses` says, while it is over it, that it may not. */
  onDrop?: (from: string, onto: string, shift: boolean) => void;
  refuses?: (from: string, onto: string, shift: boolean) => boolean;
  /** Told how to bring the whole into view, and how near it is. */
  onView?: (view: { whole: () => void; scale: number }) => void;
  still: () => boolean;
}

export function FrameMap(props: FrameMapProps) {
  const { app, laid, stand, label, card, frame, says, counts, chosen, dim, still } = props;
  const surface = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View2D>({ x: 0, y: 0, scale: 1 });
  const [at, setAt] = useState<string | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ from: string; x: number; y: number; over: string | null; shift: boolean } | null>(null);
  const [gone, setGone] = useState<Box[]>([]);
  const latest = useRef(props);
  latest.current = props;
  const seen = useRef(view);
  seen.current = view;

  const room = () => ({ width: surface.current?.clientWidth ?? 0, height: surface.current?.clientHeight ?? 0 });
  const wholeOf = (of: Laid) => {
    const { width, height } = room();
    return width && height ? fitBox({ x: 0, y: 0, width: of.width, height: of.height }, width, height, EDGE, { min: LIMITS.min, max: MOST_FILLED }) : null;
  };
  // The view the whole was last brought into: while it is that one still, what is laid anew is brought whole too.
  const fitted = useRef<View2D | null>(null);
  const whole = () => {
    const next = wholeOf(latest.current.laid);
    if (next) setView((fitted.current = next));
  };
  useEffect(() => props.onView?.({ whole, scale: view.scale }), [view.scale, stand]);

  // What was drawn before this, to grow out of: the boxes, and the view they were seen in.
  const before = useRef<{ stand: string; laid: Laid; view: View2D } | null>(null);
  useLayoutEffect(() => {
    const was = before.current;
    const next = !was || was.stand !== stand || ((was.laid.width !== laid.width || was.laid.height !== laid.height) && view === fitted.current) ? wholeOf(laid) : null;
    const now = next ?? view;
    before.current = room().width ? { stand, laid, view: now } : null;
    if (next) setView((fitted.current = next));
    if (!was || was.laid === laid || !world.current || still()) return void setGone([]);
    const old = new Map(was.laid.boxes.map((one) => [one.id, one]));
    const here = new Map(laid.boxes.map((one) => [one.id, one]));
    /** The nearest box there was, or is, that this one is inside. */
    const around = (box: Box, of: Map<string, Box>, through: Map<string, Box>): Box | undefined => {
      for (let of_ = box.of, n = 0; of_ && n < 20; n += 1) {
        const found = of.get(of_);
        if (found) return found;
        of_ = through.get(of_)?.of ?? '';
      }
      return undefined;
    };
    if (next) world.current.animate([{ transform: placeOf(was.view) }, { transform: placeOf(now) }], { duration: GROWS_MS, easing: EASE });
    for (const element of world.current.querySelectorAll<HTMLElement>(':scope > [data-thing]:not(.is-going)')) {
      const box = here.get(element.dataset.thing!);
      if (!box) continue;
      const same = old.get(box.id);
      const from = same ?? around(box, old, here);
      if (!from) {
        element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: GROWS_MS, easing: EASE });
        continue;
      }
      if (same && same.x === box.x && same.y === box.y && same.width === box.width && same.height === box.height) continue;
      const start = `translate(${from.x - box.x}px, ${from.y - box.y}px) scale(${from.width / box.width}, ${from.height / box.height})`;
      element.animate([{ transform: start, opacity: same ? 1 : 0 }, { transform: 'none', opacity: 1 }], { duration: GROWS_MS, easing: EASE });
    }
    for (const lines of world.current.querySelectorAll(':scope > .mg-framemap-links, :scope > .mg-framemap-count')) lines.animate([{ opacity: 0 }, { opacity: 0, offset: 0.65 }, { opacity: 1 }], { duration: GROWS_MS * 1.6, easing: 'linear' });
    setGone(was.laid.boxes.filter((one) => !here.has(one.id)));
  }, [laid, stand]);
  // Those that are no longer there go back into what they are inside, then are taken out.
  useLayoutEffect(() => {
    if (!gone.length) return;
    const here = new Map(laid.boxes.map((one) => [one.id, one]));
    const all = new Map(gone.map((one) => [one.id, one]));
    for (const element of world.current?.querySelectorAll<HTMLElement>(':scope > .is-going') ?? []) {
      const box = all.get(element.dataset.thing!)!;
      let to: Box | undefined;
      for (let of = box.of; of && !to; of = all.get(of)?.of ?? '') to = here.get(of);
      element.animate([{ transform: 'none', opacity: 1 }, { transform: to ? `translate(${to.x - box.x}px, ${to.y - box.y}px) scale(${to.width / box.width}, ${to.height / box.height})` : 'none', opacity: 0 }], { duration: GROWS_MS * 0.7, easing: EASE, fill: 'forwards' });
    }
    const timer = window.setTimeout(() => setGone([]), GROWS_MS * 0.7);
    return () => window.clearTimeout(timer);
  }, [gone]);

  // Seen first, or the room it has changed as the drawer beside it came: what is chosen is kept in it.
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    let had = 0;
    const sized = new ResizeObserver(() => {
      if (!element.clientWidth) return;
      if (!had) {
        whole();
        before.current = { stand: latest.current.stand, laid: latest.current.laid, view: wholeOf(latest.current.laid) ?? seen.current };
      }
      had = element.clientWidth;
      bring(latest.current.chosen);
    });
    sized.observe(element);
    return () => sized.disconnect();
  }, []);
  const bring = (id: string | null) => {
    const box = id ? latest.current.laid.boxes.find((one) => one.id === id) : undefined;
    const { width, height } = room();
    if (!box || !width) return;
    setView((was) => {
      const along = (from: number, size: number, start: number, length: number) => {
        const edge = 24 / was.scale;
        if (from - edge < start) return from - edge;
        return from + size + edge > start + length ? Math.min(from - edge, from + size + edge - length) : start;
      };
      return { ...was, x: along(box.x, box.width, was.x, width / was.scale), y: along(box.y, box.height, was.y, height / was.scale) };
    });
  };
  useLayoutEffect(() => bring(chosen), [chosen]);

  /** The box under a point: the innermost, and of a frame only its head, the rest of it being ground to pan by. */
  const hit = (x: number, y: number): Box | null => {
    const under = latest.current.laid.boxes.filter((one) => x >= one.x && x <= one.x + one.width && y >= one.y && y <= one.y + one.height).at(-1);
    return under && (under.as !== 'frame' || y <= under.y + 46) ? under : null;
  };
  const press = (id: string) => (latest.current.opens(id) ? latest.current.onOpen(id) : latest.current.onChoose(id));
  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    let held: { box: Box; moved: number; x: number; y: number } | null = null;
    const shift = { now: false };
    const shifted = (event: PointerEvent) => (shift.now = event.shiftKey);
    window.addEventListener('pointermove', shifted, true);
    window.addEventListener('pointerdown', shifted, true);
    const target: NavTarget = {
      zoomBy: (factor, where) => setView((was) => zoomAbout(was, factor, where ?? { x: room().width / 2, y: room().height / 2 }, LIMITS)),
      panBy: (dx, dy) => setView((was) => panBy(was, dx, dy)),
      fit: whole,
      actualSize: () => setView((was) => actualSize(was, room().width, room().height)),
      // The arrows go to the nearest box that way, of those beside it; nothing held by the keyboard, they pan.
      nudge: (dx, dy) => {
        const id = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('.mg-framemap [data-thing]')?.dataset.thing;
        const boxes = latest.current.laid.boxes;
        const from = boxes.find((one) => one.id === id);
        if (!from) return false;
        const middle = (one: Box) => ({ x: one.x + one.width / 2, y: one.y + (one.as === 'frame' ? 20 : one.height / 2) });
        const here = middle(from);
        const away = (one: Box) => (dx ? Math.abs(middle(one).x - here.x) + Math.abs(middle(one).y - here.y) * 2 : Math.abs(middle(one).y - here.y) + Math.abs(middle(one).x - here.x) * 2);
        const ahead = boxes.filter((one) => one.id !== from.id && (dx ? Math.sign(middle(one).x - here.x) === Math.sign(dx) : Math.sign(middle(one).y - here.y) === Math.sign(dy))).sort((a, b) => away(a) - away(b))[0];
        if (ahead) {
          setAt(ahead.id);
          element.querySelector<HTMLElement>(`[data-thing="${CSS.escape(ahead.id)}"]:not(.is-going)`)?.focus({ preventScroll: true });
          bring(ahead.id);
        }
        return true;
      },
      dragStart: (where) => {
        const point = toContent(seen.current, where.x, where.y);
        const box = hit(point.x, point.y);
        if (!box) return false;
        held = { box, moved: 0, ...point };
        return true;
      },
      dragMove: (dx, dy) => {
        if (!held) return;
        held.moved += Math.abs(dx) + Math.abs(dy);
        held.x += dx / seen.current.scale;
        held.y += dy / seen.current.scale;
        if (held.moved <= 4) return;
        if (!latest.current.onDrop) return setView((was) => panBy(was, dx, dy));
        const over = hit(held.x, held.y)?.id ?? null;
        setDrag({ from: held.box.id, x: held.x, y: held.y, over: over === held.box.id ? null : over, shift: shift.now });
      },
      dragEnd: () => {
        const done = held;
        held = null;
        setDrag(null);
        if (!done) return;
        if (done.moved <= 4) return press(done.box.id);
        const onto = hit(done.x, done.y);
        // One that is refused is let go there all the same: whoever says why it may not is asked.
        if (onto && onto.id !== done.box.id) latest.current.onDrop?.(done.box.id, onto.id, shift.now);
      },
      dragCancel: () => {
        held = null;
        setDrag(null);
      },
    };
    const away = navigate(app, element, target, { wheel: 'pan' });
    return () => {
      away();
      window.removeEventListener('pointermove', shifted, true);
      window.removeEventListener('pointerdown', shifted, true);
    };
  }, [app]);

  const stop = laid.boxes.some((one) => one.id === at) ? at : (laid.boxes[0]?.id ?? null);
  const no = drag?.over ? props.refuses?.(drag.from, drag.over, drag.shift) : false;
  const from = drag && laid.boxes.find((one) => one.id === drag.from);
  const byId = new Map(laid.boxes.map((one) => [one.id, one]));
  const apart = laid.links.some((one) => one.as === 'across');
  /** Whether a box is the other, or holds it; the frames an arrow joins have that arrow for what they hold. */
  const has = (id: string, of: string): boolean => {
    for (let one = byId.get(of); one && one.depth > 1; one = byId.get(one.of)) if (one.id === id) return true;
    return false;
  };
  const joins = (link: LaidLink, id: string) =>
    link.as === 'across' ? has(id, link.from) || has(id, link.to) : link.from === id || link.to === id || (!apart && link.pairs.some((one) => one.from === id || one.to === id));
  // A frame that opens no further is the whole of what is seen: all its lines lit would say nothing.
  const near = [chosen, ...[drag ? null : pointed, held].filter((one) => one === null || byId.get(one)?.as !== 'frame' || props.opens(one))].filter((one) => one !== null);
  const lights = (link: LaidLink) => near.some((id) => joins(link, id));
  const shown = laid.links.filter((link) => !link.implied || lights(link));
  // Only what is chosen dims the rest: a pointer passing over the map does not make it flicker.
  const anyLit = chosen !== null && shown.some((link) => joins(link, chosen));
  // From a part to one of another frame under the cards and over the frames, the rest over both.
  const draw = (links: readonly LaidLink[], under: boolean) => (
    <svg class={`mg-framemap-links ${under ? 'is-under' : ''} ${anyLit ? 'has-lit' : ''}`} width={laid.width} height={laid.height} aria-hidden="true">
      <defs>
        {(['', 'sum', 'lit'] as const).map((one) => (
          <marker key={one} id={`mg-framemap-arrow${under ? '-under' : ''}${one && `-${one}`}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth={one === 'sum' ? 12 : 8} markerHeight={one === 'sum' ? 12 : 8} orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0 0L8 4L0 8z" class={`mg-framemap-head ${one && `is-${one}`}`} />
          </marker>
        ))}
      </defs>
      {links.map((link) => {
        const lit = lights(link);
        const faint = dim.has(link.from) || dim.has(link.to);
        return <path key={link.key} class={`mg-framemap-link is-${link.as} ${link.back ? 'is-back' : ''} ${lit ? 'is-lit' : ''} ${faint ? 'is-dim' : ''}`} data-from={link.from} data-to={link.to} d={link.path} marker-end={`url(#mg-framemap-arrow${under ? '-under' : ''}${lit ? '-lit' : link.as === 'sum' && !link.back ? '-sum' : ''})`} />;
      })}
      {!under && drag && from && <path class={`mg-framemap-link is-lit is-dragged ${no ? 'is-refused' : ''}`} d={`M${from.x + from.width / 2} ${from.y + from.height / 2}L${drag.x} ${drag.y}`} />}
    </svg>
  );
  return (
    <div
      ref={surface}
      class="mg-framemap"
      role="group"
      aria-label={label}
      onPointerMove={(event) => {
        const map = event.currentTarget.getBoundingClientRect();
        const point = toContent(seen.current, event.clientX - map.left, event.clientY - map.top);
        setPointed(event.pointerType === 'touch' ? null : (hit(point.x, point.y)?.id ?? null));
      }}
      onPointerLeave={() => setPointed(null)}
      onScroll={(event) => ((event.currentTarget as HTMLElement).scrollTop = (event.currentTarget as HTMLElement).scrollLeft = 0)}
      onKeyDown={(event) => {
        if (event.key !== 'Backspace' && event.key !== 'Escape') return;
        if ((event.target as Element).closest('input, textarea')) return;
        event.preventDefault();
        props.onOut();
      }}
    >
      <div ref={world} class="mg-framemap-world" style={{ width: `${laid.width}px`, height: `${laid.height}px`, transform: placeOf(view) }}>
        {draw(shown.filter((one) => one.as === 'across'), true)}
        {[...laid.boxes, ...gone.map((one) => ({ ...one, going: true }))].map((box) => {
          const going = 'going' in box;
          return (
            <div
              key={`${box.id}${going ? '-going' : ''}`}
              class={`mg-framemap-box is-${box.as} ${going ? 'is-going' : ''} ${box.id === chosen ? 'is-chosen' : ''} ${dim.has(box.id) ? 'is-dim' : ''} ${drag?.over === box.id ? (no ? 'is-refusing' : 'is-target') : ''}`}
              data-thing={box.id}
              role="button"
              tabIndex={!going && box.id === stop ? 0 : -1}
              aria-hidden={going || undefined}
              aria-label={says(box)}
              style={{ left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` }}
              onFocus={(event) => {
                setAt(box.id);
                setHeld(event.currentTarget.matches(':focus-visible') ? box.id : null);
              }}
              onBlur={() => setHeld(null)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.target !== event.currentTarget) return;
                event.preventDefault();
                press(box.id);
              }}
            >
              {box.as === 'frame' ? <div class="mg-framemap-top">{frame(box)}</div> : card(box)}
            </div>
          );
        })}
        {draw(shown.filter((one) => one.as !== 'across'), false)}
        {shown.filter((one) => one.as === 'sum' && counts(one)).map((link) => (
          <span key={link.key} class={`mg-framemap-count ${lights(link) ? 'is-lit' : ''} ${link.back ? 'is-back' : ''}`} style={{ left: `${link.at[0]}px`, top: `${link.at[1]}px` }}>
            {counts(link)}
          </span>
        ))}
      </div>
    </div>
  );
}

const placeOf = (view: View2D) => `scale(${view.scale}) translate(${-view.x}px, ${-view.y}px)`;
