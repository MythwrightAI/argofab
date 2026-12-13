// The bubbles behind the front screen and the interview (moon glass's backdrop, its first scene; flowers or none, as
// chosen in Help and settings): soap bubbles
// drifting behind the page, flowing round what is read and never crossing it (CONTENT, below). moon glass keeps their manners: they follow
// the page's tier (fewer at reduced, none at flat) and calm motion, and rest while the tab is hidden or the window
// left. The density, speed and pops are moon glass's defaults until the owner chooses calm or lively.

import { useEffect } from 'preact/hooks';
import { Backdrop } from '../../moonglass/src/preact/index.ts';
import { bubbles, flowers, rectsOf, watchClear } from '../../moonglass/src/backdrop/index.ts';
import type { BackdropHandle, ClearWatch } from '../../moonglass/src/backdrop/index.ts';
import type { FrameScheduler } from '../../moonglass/src/core/frames.ts';
import { listen, useFollowing } from './live.ts';
import { chosenView, listenViews } from './views.ts';
import { animationsOff, listenAnimations } from './motion.ts';

/**
 * The page's content, which the bubbles flow round and never cross (moon glass's obstacles, its decision 0012): the
 * left column's entries, the question in view with its notes, its choices and what it shows, the status, what was
 * said, the agent's line and the person's field; on the front screen its line, field and column. The chevrons stand
 * outside it.
 */
const CONTENT = [
  '.steprail .column-item',
  '.steprail .column-name',
  '.steprail-start',
  '.steprail-list button',
  '.column-foot',
  '.front-column .column-item',
  '.slide:not([aria-hidden="true"]) .card-question',
  '.slide:not([aria-hidden="true"]) .card-why',
  '.slide:not([aria-hidden="true"]) .card-reasked',
  '.slide:not([aria-hidden="true"]) .card-hint',
  '.slide:not([aria-hidden="true"]) .options',
  '.slide:not([aria-hidden="true"]) .q-visual',
  '.slide:not([aria-hidden="true"]) .remark',
  '.slide:not([aria-hidden="true"]) .stage-title',
  '.slide:not([aria-hidden="true"]) .stage-sub',
  '.slide:not([aria-hidden="true"]) .past',
  '.slides-back',
  '.agent-line',
  '.glass .mg-composer-row',
  '.front-line',
  '.session-head .segments',
  '.rail-button',
  '.mg-drawer',
  '.projects-modal',
  '.sheet',
].join(', ');
const content = () => document.querySelectorAll<HTMLElement>(CONTENT);

/** The backdrop the person chose in Help and settings: bubbles (the default), flowers, or none. */
export type Background = 'bubbles' | 'flowers' | 'none';
const KEY = 'panel.background';
const heardBackground = new Set<() => void>();
export function background(): Background {
  const kept = localStorage.getItem(KEY);
  return kept === 'flowers' || kept === 'none' ? kept : 'bubbles';
}
export function chooseBackground(next: Background): void {
  if (next === 'bubbles') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, next);
  heardBackground.forEach((one) => one());
}
export function listenBackground(one: () => void): () => void {
  heardBackground.add(one);
  return () => void heardBackground.delete(one);
}

const SCENES = {
  bubbles: bubbles({ density: 1, speed: 1, pops: 0.5, keepClear: () => rectsOf(content()) }),
  flowers: flowers({ keepClear: () => rectsOf(content()) }),
};

let watch: ClearWatch | null = null;

/** Tells the bubbles the content changed (a new slide, a new question, another view): they read it at once. */
export function refreshClear(): void {
  watch?.refresh();
}

/** The layer as it is drawn, for a check to read its discs (`window.__bubbles.probe()`); none while it is not. */
const held = (layer: BackdropHandle | null) => {
  watch?.stop();
  watch = layer ? watchClear(layer, content) : null;
  (window as unknown as { __bubbles?: BackdropHandle | null }).__bubbles = layer;
};

/** Behind the front screen, and behind the interview while it is the view shown; nothing behind the others, and
 *  nothing anywhere while animations are off. */
export function Bubbles({ stage, frames }: { stage: string; frames: FrameScheduler }) {
  useFollowing(listenViews, chosenView);
  useFollowing(listenAnimations, animationsOff);
  useFollowing(listenBackground, background);
  // Every state the server tells, and every view chosen, may change what is on the page: the content is read again.
  useEffect(() => listen(() => requestAnimationFrame(refreshClear)), []);
  useEffect(() => listenViews(() => requestAnimationFrame(refreshClear)), []);
  // Animations off: no bubbles at all (the layer, its frames and its device let go), not a slower drift.
  const chosen = background();
  const shown = chosen !== 'none' && !animationsOff() && (stage === 'front' || (stage === 'session' && chosenView() === 'interview'));
  return shown ? <Backdrop scene={SCENES[chosen]} frames={frames} handle={held} /> : null;
}
