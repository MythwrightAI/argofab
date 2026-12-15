// Comments on an area (argofab-46): in Comment mode a drag over the prototype or a figure of the spec draws a box, and
// the comment is on that area; a click is a spot, as before. moon glass's Pins places a comment at a point, so the
// panel draws the box over it and hands Pins the box's top left corner as the spot, by a click there of its own; the
// comment posted at that spot is given the box. By the keys, with the keyboard on the page in Comment mode: the arrows
// move a cursor, Enter starts a box, Enter again ends it (a spot where it did not move), Esc leaves it. Each pin made on
// an area is drawn as its box, faint, its number at its corner, lighter while its marker is pointed at or open.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { PinFolded } from '../shared/session.ts';

/** An area, in fractions of the surface. */
export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How far a press must move to draw a box rather than place a spot, in pixels. */
const DRAG_PX = 6;
/** How far an arrow moves the keyboard's cursor, as a fraction of the surface. */
const STEP = 0.02;

const held = (value: number) => Math.max(0, Math.min(1, value));
const typing = (at: Element | null) => Boolean(at?.closest('input, textarea, select, [contenteditable="true"]'));

/** The box two corners make, in fractions of `box`. */
function areaOf(from: { x: number; y: number }, to: { x: number; y: number }): Area {
  return { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), w: Math.abs(to.x - from.x), h: Math.abs(to.y - from.y) };
}

/**
 * The drawing of an area over one Pins surface while `active`; `take(x, y)` gives the area a spot posted at its corner
 * was drawn as (once), or none. `drawn` goes among the Pins' children, `anchor` too, so the surface is found.
 */
export function useAreas(active: boolean): { take: (x: number, y: number) => Area | null; placed: (spot: { x: number; y: number }) => void; drawn: ComponentChildren } {
  const anchor = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Area | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  // The area being handed to Pins as a click of the panel's own, and the draft Pins placed from the last click: an
  // area where that click was the panel's, none where it was the person's own (a spot).
  const placing = useRef<Area | null>(null);
  const draft = useRef<{ x: number; y: number; area: Area | null } | null>(null);
  const layer = () => anchor.current?.closest('.mg-pins')?.querySelector<HTMLElement>(':scope > .mg-pins-layer') ?? null;
  /** Hands Pins the area's corner as its spot, as a click there; the area kept for the comment posted at it. */
  const place = (area: Area) => {
    const at = layer();
    if (!at) return;
    const rect = at.getBoundingClientRect();
    placing.current = area;
    at.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: rect.left + area.x * rect.width, clientY: rect.top + area.y * rect.height }));
    placing.current = null;
  };
  // Laid out with the surface's comment mode, before it is drawn, so a press at once after is heard.
  useLayoutEffect(() => {
    const at = layer();
    const surface = at?.closest<HTMLElement>('.mg-pins') ?? null;
    if (!active || !at || !surface) {
      setBox(null);
      setCursor(null);
      return;
    }
    let start: { x: number; y: number; px: number; py: number } | null = null;
    let dragging = false;
    let swallow = false;
    const fraction = (event: MouseEvent) => {
      const rect = at.getBoundingClientRect();
      return { x: held((event.clientX - rect.left) / rect.width), y: held((event.clientY - rect.top) / rect.height) };
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || event.target !== at) return;
      swallow = false;
      start = { ...fraction(event), px: event.clientX, py: event.clientY };
      dragging = false;
    };
    const move = (event: PointerEvent) => {
      if (!start) return;
      if (!dragging && Math.hypot(event.clientX - start.px, event.clientY - start.py) < DRAG_PX) return;
      dragging = true;
      setBox(areaOf(start, fraction(event)));
    };
    const up = (event: PointerEvent) => {
      if (!start) return;
      const from = start;
      start = null;
      if (!dragging) return;
      dragging = false;
      swallow = true;
      setBox(null);
      const area = areaOf(from, fraction(event));
      requestAnimationFrame(() => place(area));
    };
    // The click a drag ends with is the drag's, not a spot's: Pins hears the box's corner instead.
    const click = (event: Event) => {
      if (!swallow || !event.isTrusted) return;
      swallow = false;
      event.preventDefault();
      event.stopPropagation();
    };
    let keyed: { x: number; y: number } | null = null;
    let here = { x: 0.5, y: 0.5 };
    const keys = (event: KeyboardEvent) => {
      if (typing(document.activeElement) || event.ctrlKey || event.metaKey || event.altKey) return;
      // The keys draw on one surface: the first in sight that takes comments (on Design, its first figure).
      if ([...document.querySelectorAll<HTMLElement>('.mg-pins.is-active > .mg-pins-layer')].find((one) => one.offsetParent !== null) !== at) return;
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (by) {
        event.preventDefault();
        here = { x: held(here.x + by[0]! * STEP), y: held(here.y + by[1]! * STEP) };
        setCursor(here);
        if (keyed) setBox(areaOf(keyed, here));
      } else if (event.key === 'Enter' && (keyed || at.closest('.mg-pins')?.querySelector('.pin-cursor'))) {
        event.preventDefault();
        if (!keyed) {
          keyed = here;
          setBox(areaOf(keyed, here));
          return;
        }
        const area = areaOf(keyed, here);
        keyed = null;
        setBox(null);
        setCursor(null);
        place(area);
      } else if (event.key === 'Escape' && (keyed || start)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        keyed = null;
        start = null;
        dragging = false;
        swallow = true;
        setBox(null);
      }
    };
    at.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    surface.addEventListener('click', click, true);
    window.addEventListener('keydown', keys, true);
    return () => {
      at.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      surface.removeEventListener('click', click, true);
      window.removeEventListener('keydown', keys, true);
    };
  }, [active]);
  // Told by Pins as it places a draft (synchronously, inside the click): whose click it was.
  const placed = (spot: { x: number; y: number }) => {
    draft.current = { x: spot.x, y: spot.y, area: placing.current };
  };
  const take = (x: number, y: number) => {
    const was = draft.current;
    draft.current = null;
    // Only the comment posted at the draft the panel's click placed: anything else is a spot.
    return was && was.area && was.x === x && was.y === y && was.area.w >= 0.01 && was.area.h >= 0.01 ? { ...was.area, x, y } : null;
  };
  const style = (area: Area) => ({ left: `${area.x * 100}%`, top: `${area.y * 100}%`, width: `${area.w * 100}%`, height: `${area.h * 100}%` });
  return {
    take,
    placed,
    drawn: (
      <>
        <span ref={anchor} hidden />
        {box && <div class="pin-area is-drawing" style={style(box)} aria-hidden="true" />}
        {cursor && <div class="pin-cursor" style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }} aria-hidden="true" />}
      </>
    ),
  };
}

/** The pins made on an area, each drawn as its box, lighter while its marker is pointed at or open. */
export function AreaBoxes({ pins }: { pins: PinFolded[] }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [lit, setLit] = useState<string[]>([]);
  useEffect(() => {
    const layer = anchor.current?.closest('.mg-pins')?.querySelector<HTMLElement>(':scope > .mg-pins-layer');
    if (!layer) return;
    let pointed: string | null = null;
    const read = () => {
      const open = [...layer.querySelectorAll<HTMLElement>('.mg-pin.is-open')].map((one) => one.dataset.pin ?? '');
      const now = [...open, ...(pointed ? [pointed] : [])];
      setLit((was) => (was.join() === now.join() ? was : now));
    };
    // Told, never looking: a marker's class changes as it opens and closes, and the pointer says where it is.
    const seen = new MutationObserver(read);
    seen.observe(layer, { subtree: true, attributes: true, attributeFilter: ['class'] });
    const over = (event: Event) => {
      pointed = (event.target as Element).closest<HTMLElement>('.mg-pin')?.dataset.pin ?? null;
      read();
    };
    layer.addEventListener('pointerover', over);
    layer.addEventListener('pointerout', over);
    read();
    return () => {
      seen.disconnect();
      layer.removeEventListener('pointerover', over);
      layer.removeEventListener('pointerout', over);
    };
  }, []);
  return (
    <>
      <span ref={anchor} hidden />
      {pins
        .filter((one) => one.w && one.h && !one.resolved)
        .map((one) => (
          <div key={one.id} class={`pin-area ${lit.includes(one.id) ? 'is-lit' : ''}`} data-pin={one.id} style={{ left: `${one.x * 100}%`, top: `${one.y * 100}%`, width: `${one.w! * 100}%`, height: `${one.h! * 100}%` }} aria-hidden="true" />
        ))}
    </>
  );
}
