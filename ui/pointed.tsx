// Pointing at a view from the one drawer beside it (chat.tsx, argofab-88): the drawer steps aside while a spot is pressed
// or an area dragged, and comes back with what was said of it in the conversation, with a small picture of where. A
// comment's thread stays where it is pinned: the conversation goes to it. Where the drawer stands is here too.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { PinFolded } from '../shared/session.ts';
import { ask } from './keys.tsx';
import type { Told } from './live.ts';
import { shown as addressed } from './live.ts';
import { openCard, setSide, side } from './side.ts';
import type { ViewId } from './views.ts';
import { choose } from './views.ts';

// A comment being placed in a view, which its view tells: where the drawer stepped aside for it, it comes back once
// the comment is there or the placing is left.
let placing = false;
export function setPlacing(on: boolean): void {
  if (placing === on) return;
  placing = on;
  if (on || side() !== 'aside') return;
  setSide('chat');
  // The box the comment was written in gives the keyboard to the view as it closes; it goes on to the chat's own.
  setTimeout(() => document.querySelector<HTMLElement>('.view-drawer .side-box .mg-composer-field')?.focus({ preventScroll: true }), 80);
}
/** Whether the comment being placed was asked for in the drawer, which says it: its thread is not opened over it. */
export const pointing = () => side() === 'aside';

// A comment in the conversation pressed: its view shows it, with its thread open.
const going = new Set<(pin: PinFolded) => void>();
export function usePinAsked(go: (pin: PinFolded) => void): void {
  const now = useRef(go);
  now.current = go;
  useEffect(() => {
    const one = (pin: PinFolded) => now.current(pin);
    going.add(one);
    return () => void going.delete(one);
  }, []);
}
export function goToPin(pin: PinFolded): void {
  if (pin.target === 'plan') openCard(pin.figure);
  choose(pin.target === 'figure' || pin.target === 'words' ? 'spec' : pin.target);
  requestAnimationFrame(() => going.forEach((one) => one(pin)));
}

/** Where the bar of the view in front stands in what holds the views (`within`): its top, and where a drawer under it
 *  begins, its buttons in reach however many lines it wraps to. A view with no bar of its own keeps the usual room. */
export function useUnderBar(open: boolean, view: ViewId, within = '.session-body'): { top: number; under: number } {
  const [at, setAt] = useState({ top: 50, under: 98 });
  useLayoutEffect(() => {
    const bar = open ? document.querySelector<HTMLElement>(`#pane-${view} :is(.spec-bar, .plan-bar)`) : null;
    const body = bar?.closest(within);
    if (!bar || !body) return;
    const measure = () => {
      const [box, from] = [bar.getBoundingClientRect(), body.getBoundingClientRect().top];
      if (box.height) setAt({ top: Math.max(0, Math.round(box.top - from)), under: Math.max(0, Math.round(box.bottom - from)) });
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(bar);
    return () => seen.disconnect();
  }, [open, view]);
  return at;
}

/** Pointing at the view, with no comment begun: Esc leaves it, and the drawer comes back. */
export function useAside(): void {
  const stands = side();
  useEffect(() => {
    if (stands !== 'aside') return;
    const away = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && placing && !document.querySelector('.mg-pin-dialog')) ask('comment');
    };
    window.addEventListener('keydown', away);
    return () => window.removeEventListener('keydown', away);
  }, [stands]);
}

/** The drawer steps aside for a spot or an area of the prototype to be pointed at. */
export function pointAt(): void {
  setSide('aside');
  requestAnimationFrame(() => ask('comment'));
}

/** Where a comment is, small: the figure with the place marked on it, or the page's outline with it. */
export function Place({ told, pin }: { told: Told; pin: PinFolded }) {
  const session = told.session!;
  if (pin.quoted) return <span class="side-quote">“{pin.quoted.quote}”</span>;
  const box = pin.w && pin.h ? { left: pin.x, top: pin.y, width: pin.w, height: pin.h } : null;
  const at = (n: number) => `${Math.round(n * 1000) / 10}%`;
  return (
    <span class="side-place" aria-hidden="true">
      {pin.target === 'figure' && <img alt="" src={addressed(`/api/figures/${session.id}/${pin.version}/${encodeURIComponent(pin.figure)}?at=place`)} />}
      <span class={`side-spot ${box ? 'is-area' : ''}`} style={box ? { left: at(box.left), top: at(box.top), width: at(box.width), height: at(box.height) } : { left: at(pin.x), top: at(pin.y) }} />
    </span>
  );
}
