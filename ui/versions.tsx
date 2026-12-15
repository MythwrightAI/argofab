// The prototype's versions in its head (argofab-26, argofab-30): a quiet word button, "v3 · latest ▾" in the head's own
// type, with no ring and no box (the keyboard on it lightens its words), which opens moon glass's menu, dark as the
// panel: each line "Version 3" with "latest" or when it was written faint at its end, the one shown checked; the arrows,
// Enter and Escape as every kit menu.

import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Menus } from '../../moonglass/src/core/menu.ts';

export const VERSIONS_MENU = 'prototype.versions';

export interface Versions {
  all: { version: number; at: string }[];
  shown: number;
  choose: (version: number | null) => void;
}

/** When a version was written, short: "Dec 14, 05:27 PM". */
export const when = (at: string) => (at ? new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

// The menu is the app's, registered once; what it lists is what the button last opened it with.
let menus: Menus | null = null;
let listing: { versions: Versions; latest: number } | null = null;

/** Registers the versions' menu with the app's menus, which `Workbench` draws. */
export function wireVersions(app: MoonGlass): void {
  menus = app.menus;
  app.menus.add({
    id: VERSIONS_MENU,
    title: 'Versions of the prototype',
    items: () =>
      listing
        ? [...listing.versions.all].reverse().map((one) => ({
            id: `version-${one.version}`,
            label: `Version ${one.version}`,
            said: one.version === listing!.latest ? 'latest' : when(one.at),
            checked: one.version === listing!.versions.shown,
            run: () => listing?.versions.choose(one.version === listing.latest ? null : one.version),
          }))
        : [],
  });
}

/** The head's button: the version shown, "latest" where it is, and ▾; pressed (or Enter, Space, ↓), the menu under it. */
export function VersionButton({ versions, latest }: { versions: Versions; latest: number }) {
  const open = (button: HTMLElement, byKeys: boolean) => {
    listing = { versions, latest };
    const box = button.getBoundingClientRect();
    menus?.show(VERSIONS_MENU, { left: box.left, top: box.top, width: box.width, height: box.height }, null, byKeys);
  };
  return (
    <button
      type="button"
      class="version-pick"
      aria-haspopup="menu"
      aria-label={`Version ${versions.shown}${versions.shown === latest ? ', the latest' : ''}: choose another version of the prototype`}
      onClick={(event) => open(event.currentTarget, event.detail === 0)}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowDown') return;
        event.preventDefault();
        open(event.currentTarget, true);
      }}
    >
      v{versions.shown}
      {versions.shown === latest ? ' · latest' : ''} <span class="version-pick-twist" aria-hidden="true">▾</span>
    </button>
  );
}
