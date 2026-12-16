// The one drawer beside a view (argofab-88): what it holds and whether it is open. Shut; the conversation; the list of
// changes to ask for (changes.tsx); that list with Approve waiting on it; or aside, while one points at the view. A card
// of the plan takes it while the card is open, and gives it back as it was. Kept open from view to view, and in this
// browser, with its width.

import { useEffect, useState } from 'preact/hooks';
import type { ViewId } from './views.ts';
import { alsoInFront, chosenView, listenViews } from './views.ts';

export type Side = 'shut' | 'chat' | 'changes' | 'approving' | 'aside';

/** The views it stands beside. */
export const BESIDE: readonly ViewId[] = ['spec', 'prototype', 'plan', 'team'];

const OPEN = 'panel.side';
const WIDTH = 'panel.side-width';
export const LEAST = 320;
export const USUAL = 392;

let stands: Side = localStorage.getItem(OPEN) === 'chat' ? 'chat' : 'shut';
let card: string | null = null;
let editing: string | null = null;
let width = Number(localStorage.getItem(WIDTH)) || USUAL;

const heard = new Set<() => void>();
export const tellSide = () => heard.forEach((one) => one());

export const side = () => stands;
export function setSide(next: Side): void {
  stands = next;
  // The conversation left open is open when the panel is opened again; the list of changes is not.
  if (next === 'chat') localStorage.setItem(OPEN, 'chat');
  else if (next === 'shut') localStorage.removeItem(OPEN);
  tellSide();
}

/** The card of the plan whose details are open. */
export const openedCard = () => card;
export function openCard(id: string | null): void {
  card = id;
  tellSide();
}
/** The card being edited whole, or `new`. */
export const editedCard = () => editing;
export function editCard(id: string | null): void {
  editing = id;
  tellSide();
}

export const sideWidth = () => width;
export function setSideWidth(px: number): void {
  width = Math.round(Math.max(LEAST, Math.min(px, innerWidth * 0.6)));
  localStorage.setItem(WIDTH, String(width));
  tellSide();
}

/** Whether the conversation itself is on the screen beside the view in front. */
export const chatShown = () => stands === 'chat' && !(card && chosenView() === 'plan') && BESIDE.includes(chosenView());
alsoInFront(() => (chatShown() ? 'interview' : null));

export function useSide(): void {
  const [, again] = useState(0);
  useEffect(() => {
    const one = () => again((n) => n + 1);
    heard.add(one);
    const gone = listenViews(one);
    return () => (heard.delete(one), gone());
  }, []);
}

// Where the person is in a view, for what they say from beside it: each view says its own, short for the chip over the
// box, and whole for the agent, asked as it is sent.
interface Place {
  label: string;
  says: () => string | Promise<string>;
}
const places = new Map<ViewId, Place>();
export function usePlace(view: ViewId, label: string, says: Place['says']): void {
  useEffect(() => {
    const was = places.get(view)?.label;
    places.set(view, { label, says });
    if (was !== label) tellSide();
  });
}
export const placeLabel = (view: ViewId) => places.get(view)?.label ?? '';
export const placeNow = async (view: ViewId) => (await places.get(view)?.says()) ?? '';
