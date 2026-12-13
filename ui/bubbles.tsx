// The bubbles behind the front screen and the interview (moon glass's backdrop, its first scene): soap bubbles
// drifting behind the page, fading behind what is read (CLEAR, below). moon glass keeps their manners: they follow
// the page's tier (fewer at reduced, none at flat) and calm motion, and rest while the tab is hidden or the window
// left. The density, speed and pops are moon glass's defaults until the owner chooses calm or lively.

import { Backdrop } from '../../moonglass/src/preact/index.ts';
import { bubbles } from '../../moonglass/src/backdrop/index.ts';
import type { FrameScheduler } from '../../moonglass/src/core/frames.ts';
import { useFollowing } from './live.ts';
import { chosenView, listenViews } from './views.ts';
import { animationsOff, listenAnimations } from './motion.ts';

/** Where the bubbles fade, so nothing is read through them: the person's field, the question in view, its choices
 *  and what it shows, and the steps bar's entries. */
const CLEAR = ['.glass .mg-composer-row', '.slide.stage .card-question', '.slide.stage .option', '.q-visual', '.steprail-list button', '.steprail-start', '.front-line'].join(', ');
const keepClear = () =>
  [...document.querySelectorAll<HTMLElement>(CLEAR)]
    .map((one) => one.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.height > 0)
    .map((box) => ({ x: box.left, y: box.top, width: box.width, height: box.height }));

const SCENE = bubbles({ density: 1, speed: 1, pops: 0.5, keepClear });

/** Behind the front screen, and behind the interview while it is the view shown; nothing behind the others, and
 *  nothing anywhere while animations are off. */
export function Bubbles({ stage, frames }: { stage: string; frames: FrameScheduler }) {
  useFollowing(listenViews, chosenView);
  useFollowing(listenAnimations, animationsOff);
  // Animations off: no bubbles at all (the layer, its frames and its device let go), not a slower drift.
  const shown = !animationsOff() && (stage === 'front' || (stage === 'session' && chosenView() === 'interview'));
  return shown ? <Backdrop scene={SCENE} frames={frames} /> : null;
}
