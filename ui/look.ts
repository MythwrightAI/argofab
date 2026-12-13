// How the panel looks and feels, as look.toml sets it (shared/look.ts): put on the page's root as CSS variables each
// time the server says the file changed, so a value set there is in use at once with no reload. What is not a CSS
// variable (the backdrop and its scene's settings) is read here by those who draw it.

import { LOOK_DEFAULTS, lookCss } from '../shared/look.ts';
import type { Look } from '../shared/look.ts';
import { listen, now } from './live.ts';

/** The look in use: the defaults, and over them what the file sets. */
export function look(): Look {
  return { ...LOOK_DEFAULTS, ...(now()?.look?.set ?? {}) } as Look;
}

let applied = '';

/** Puts the look's CSS variables on the root, whenever the server says something changed and the look did. */
export function followLook(): void {
  const apply = () => {
    const css = lookCss(look());
    const said = JSON.stringify(css);
    if (said === applied) return;
    applied = said;
    const root = document.documentElement;
    for (const [name, value] of Object.entries(css)) root.style.setProperty(name, value);
  };
  apply();
  listen(apply);
}
