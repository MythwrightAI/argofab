// How the panel looks and feels, as look.toml sets it (shared/look.ts): applied whole as moon glass's layout tokens
// (`app.tokens`, its decision 0052) each time the server says the file changed, so a value set there is in use at once
// with no reload; the tokens put their CSS variables on the page's root and tell the backdrop. What is not a number
// (the backdrop chosen, the front screen's line and examples) is read from the look here by those who use it.

import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import { LOOK_DEFAULTS, lookTokens, OWN_TOKENS } from '../shared/look.ts';
import type { Look } from '../shared/look.ts';
import { listen, now } from './live.ts';

/** The look in use: the defaults, and over them what the file sets. */
export function look(): Look {
  return { ...LOOK_DEFAULTS, ...(now()?.look?.set ?? {}) } as Look;
}

let tokens: MoonGlass['tokens'] | null = null;

/** How long what the person sent may sit unread before the nudge: the token, as the server last said it. */
export function nudgeAfterMs(): number {
  return tokens?.get('nudge-after') ?? OWN_TOKENS[0].init;
}

/**
 * Applies the look as tokens whenever the server says something changed, or another backdrop is drawn (its density,
 * speed and pops are its own), and the look did. The server has checked the file whole; a token that still refuses a
 * value keeps its last good one, said in the console.
 */
export function followLook(app: MoonGlass, scene: () => string, sceneChanged: (heard: () => void) => () => void): void {
  for (const one of OWN_TOKENS) app.tokens.define({ ...one });
  tokens = app.tokens;
  let applied = '';
  const apply = () => {
    const values = lookTokens(look(), scene(), now()?.nudgeAfterMs);
    const said = JSON.stringify(values);
    if (said === applied) return;
    applied = said;
    for (const one of app.tokens.apply(values, { whole: true }).refused) console.warn(`look.toml: ${one}`);
  };
  apply();
  listen(apply);
  sceneChanged(apply);
}
