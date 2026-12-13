// The bubbles behind the front screen and the interview (moon glass's backdrop, its first scene; flowers or none, as
// chosen in Help and settings): soap bubbles
// drifting behind the page, flowing round what is read and never crossing it (CONTENT, below). moon glass keeps their manners: they follow
// the page's tier (fewer at reduced, none at flat) and calm motion, and rest while the tab is hidden or the window
// left. The density, speed and pops are moon glass's defaults until the owner chooses calm or lively.

import { useEffect } from 'preact/hooks';
import { Backdrop } from '../../moonglass/src/preact/index.ts';
import { bubbles, flowers, rectsOf, watchClear } from '../../moonglass/src/backdrop/index.ts';
import type { BackdropHandle, ClearWatch, Rect } from '../../moonglass/src/backdrop/index.ts';
import type { FrameScheduler } from '../../moonglass/src/core/frames.ts';
import { listen, useFollowing } from './live.ts';
import { chosenView, listenViews } from './views.ts';
import { animationsOff, listenAnimations } from './motion.ts';
import { look } from './look.ts';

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
  '.mg-stage-slide[data-place="here"] .card-question',
  '.mg-stage-slide[data-place="here"] .card-why',
  '.mg-stage-slide[data-place="here"] .card-reasked',
  '.mg-stage-slide[data-place="here"] .card-hint',
  '.mg-stage-slide[data-place="here"] .options',
  '.mg-stage-slide[data-place="here"] .q-visual',
  '.slides-foot .remark',
  '.mg-stage-slide[data-place="here"] .stage-title',
  '.mg-stage-slide[data-place="here"] .stage-sub',
  '.mg-stage-slide[data-place="here"] .past',
  '.slides-field > .is-here',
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
/** The person's choice in this browser, else look.toml's backdrop (bubbles by default). */
export function background(): Background {
  const kept = localStorage.getItem(KEY);
  if (kept === 'flowers' || kept === 'none' || kept === 'bubbles') return kept;
  const said = look().backdrop;
  return said === 'flowers' || said === 'none' ? said : 'bubbles';
}
export function chooseBackground(next: Background): void {
  localStorage.setItem(KEY, next);
  heardBackground.forEach((one) => one());
}
export function listenBackground(one: () => void): () => void {
  heardBackground.add(one);
  return () => void heardBackground.delete(one);
}

/**
 * The places kept clear, a box in a slide still crossfading in read without its slide's drift (the slide's sideways
 * move), so the new slide is kept clear where it comes to rest across. The slide going out is hidden from the start
 * (CONTENT), so it is never read.
 */
function settledClear(): Rect[] {
  const out: Rect[] = [];
  for (const element of content()) {
    const [box] = rectsOf([element]);
    if (!box) continue;
    const slide = element.closest<HTMLElement>('.mg-stage-slide');
    const moved = slide ? getComputedStyle(slide).transform : 'none';
    const drift = moved === 'none' ? 0 : new DOMMatrixReadOnly(moved).m41;
    out.push(drift ? { ...box, x: box.x - drift } : box);
  }
  return out;
}

let layerNow: BackdropHandle | null = null;

/**
 * The page's content is animating for `ms` (a slide's crossfade, a new question coming in): moon glass's layer reads
 * the places once it has come to rest and the bubbles morph round them there, rather than following every frame.
 */
export function holdClear(ms: number): void {
  layerNow?.holdClear(ms);
}

/** The scene drawn, with look.toml's settings for it: the same object while they are the same, so nothing is built
 *  again; others are taken in place by the layer (the bubbles there stay). */
let scenes: { said: string; bubbles: ReturnType<typeof bubbles>; flowers: ReturnType<typeof flowers> } | null = null;
function scenesNow() {
  const now = look();
  const said = JSON.stringify([now.bubbles_density, now.bubbles_speed, now.bubbles_pops, now.flowers_density, now.flowers_speed]);
  if (scenes?.said !== said)
    scenes = {
      said,
      bubbles: bubbles({ density: Number(now.bubbles_density), speed: Number(now.bubbles_speed), pops: Number(now.bubbles_pops), keepClear: settledClear }),
      flowers: flowers({ density: Number(now.flowers_density), speed: Number(now.flowers_speed), keepClear: settledClear }),
    };
  return scenes;
}

let watch: ClearWatch | null = null;

/** Tells the bubbles the content changed (a new slide, a new question, another view): they read it at once. */
export function refreshClear(): void {
  watch?.refresh();
}

/** The layer as it is drawn, for a check to read its discs (`window.__bubbles.probe()`); none while it is not. */
const onLayer = (layer: BackdropHandle | null) => {
  watch?.stop();
  layerNow = layer;
  // A size that changes many times as content animates is told once, 120 ms after it has settled.
  watch = layer ? watchClear(layer, content, { settle: 120 }) : null;
  (window as unknown as { __bubbles?: BackdropHandle | null }).__bubbles = layer;
  // And what they are told to keep clear, for a check to read as the slides move.
  (window as unknown as { __clear?: () => Rect[] }).__clear = settledClear;
};

/** Behind the front screen, and behind the interview while it is the view shown; nothing behind the others, and
 *  nothing anywhere while animations are off. */
export function Bubbles({ stage, frames }: { stage: string; frames: FrameScheduler }) {
  useFollowing(listenViews, chosenView);
  useFollowing(listenAnimations, animationsOff);
  useFollowing(listenBackground, background);
  // look.toml's backdrop and its settings, as the server says the file changed.
  useFollowing(listen, () => JSON.stringify([look().backdrop, scenesNow().said]));
  // Every state the server tells, and every view chosen, may change what is on the page: the content is read again.
  useEffect(() => listen(() => requestAnimationFrame(refreshClear)), []);
  useEffect(() => listenViews(() => requestAnimationFrame(refreshClear)), []);
  // Animations off: no bubbles at all (the layer, its frames and its device let go), not a slower drift.
  const chosen = background();
  const shown = chosen !== 'none' && !animationsOff() && (stage === 'front' || (stage === 'session' && chosenView() === 'interview'));
  // Calm is the person's word, never the system's alone: a system that asks for reduced motion does not slow bubbles
  // the person turned on (moon glass's layer reads the system's setting itself where it is not told).
  return shown ? <Backdrop scene={scenesNow()[chosen]} frames={frames} handle={onLayer} calm={animationsOff} /> : null;
}
