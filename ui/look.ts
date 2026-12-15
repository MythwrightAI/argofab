// How the panel looks and feels, as look.toml sets it (shared/look.ts): applied whole as moon glass's layout tokens
// (`app.tokens`, its decision 0052) each time the server says the file changed, so a value set there is in use at once
// with no reload; the tokens put their CSS variables on the page's root and tell the backdrop. What is not a number
// (the backdrop chosen, the front screen's line and examples) is read from the look here by those who use it.

import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import { durationOf, LOOK_DEFAULTS, lookTokens, OWN_TOKENS } from '../shared/look.ts';
import type { Look } from '../shared/look.ts';
import { listen, now } from './live.ts';

/** The look in use: the defaults, and over them what the file sets. */
export function look(): Look {
  return { ...LOOK_DEFAULTS, ...(now()?.look?.set ?? {}) } as Look;
}

let tokens: MoonGlass['tokens'] | null = null;

/** How long what the person sent may sit unread before the nudge: the token, as the server last said it. */
export function nudgeAfterMs(): number {
  return tokens?.number('nudge-after') ?? 45_000;
}

/** How long the agent may be at what the person wrote, with no word, before the panel says since when (`slow_after`):
 *  read of the look itself, since what is drawn as it changes is drawn before its tokens are set. */
export function slowAfterMs(): number {
  return durationOf(String(look().slow_after)) ?? 60_000;
}

/** The tallest the picture beside a question is drawn (`preview_tallest`), in pixels. */
export function previewTallest(): number {
  return tokens?.number('preview-tallest') ?? 520;
}

/** How long the pointer rests on a choice before its picture is shown (`preview_after`). */
export function previewAfterMs(): number {
  return tokens?.number('preview-after') ?? 120;
}

/** The front screen's line and examples, and the backdrop look.toml chooses: their tokens. */
export function frontLine(): string {
  return tokens?.text('front-line') ?? String(LOOK_DEFAULTS.front_line);
}

export function frontExamples(): readonly string[] {
  return tokens?.lines('front-examples') ?? (LOOK_DEFAULTS.front_examples as string[]);
}

/** What is done when a simulation is ready, as look.toml says it (`simulation`); a browser's own word stands over it. */
export function simulationSaid(): string {
  return tokens?.choice('simulation') ?? 'ask';
}

export function backdropChosen(): string {
  return tokens?.choice('backdrop') ?? 'bubbles';
}

/**
 * Applies the look as tokens whenever the server says something changed, or another backdrop is drawn (its density,
 * speed and pops are its own), and the look did. The server has checked the file whole; a token that still refuses a
 * value keeps its last good one, said in the console.
 */
export function followLook(app: MoonGlass, scene: () => string, sceneChanged: (heard: () => void) => () => void): void {
  for (const one of OWN_TOKENS) app.tokens.define({ ...one } as Parameters<typeof app.tokens.define>[0]);
  tokens = app.tokens;
  let applied = '';
  const apply = () => {
    const values = lookTokens(look(), scene(), { nudgeAfterMs: now()?.nudgeAfterMs, front: now()?.front });
    const said = JSON.stringify(values);
    if (said === applied) return;
    applied = said;
    const done = app.tokens.apply(values, { whole: true });
    for (const one of done.refused) console.warn(`look.toml: ${one}`);
    // Another backdrop chosen: its own density, speed and pops are the ones to apply.
    if (done.changed.includes('backdrop')) apply();
  };
  apply();
  listen(apply);
  sceneChanged(apply);
}
