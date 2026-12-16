// The one drawer beside a view (argofab-88): what it holds and whether it is open. Shut; the conversation; or aside,
// while one points at the view (pointed.tsx). A card of the plan, or somebody on the team, takes it while it is open, and
// gives it back as it was. Kept open from view to view, and in this browser, with its width.

import { useEffect, useState } from 'preact/hooks';
import type { ViewId } from './views.ts';
import { alsoInFront, chosenView, listenViews } from './views.ts';

export type Side = 'shut' | 'chat' | 'aside';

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
  // Left open, it is open when the panel is opened again.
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
/** Who of the team has their details open: `you`, a member's name, or `new` for one being added. */
let member: string | null = null;
export const openedMember = () => member;
export function openMember(id: string | null): void {
  member = id;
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
export const chatShown = () => stands === 'chat' && !(card && chosenView() === 'plan') && !(member && chosenView() === 'team') && BESIDE.includes(chosenView());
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

// Where the person is in a view, for what they say from beside it: each view says its own, for the agent alone, asked as
// it is sent. Nothing of it is shown.
type Says = () => string | Promise<string>;
const places = new Map<ViewId, Says>();
export function usePlace(view: ViewId, says: Says): void {
  useEffect(() => void places.set(view, says));
}
export const placeNow = async (view: ViewId) => (await places.get(view)?.()) ?? '';
