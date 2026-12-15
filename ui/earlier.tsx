// Comments made on earlier versions of the prototype, listed where the latest is shown (argofab-48): each version's pins
// are drawn on it alone, so one made on version 1 would seem to vanish once the agent answers it with version 2. A quiet
// button says how many are still open; it opens moon glass's menu, a line each with its pin, version and first words,
// and whether the agent has answered; a press shows that version with the thread open.

import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Menus } from '../../moonglass/src/core/menu.ts';
import type { PinFolded } from '../shared/session.ts';

export const EARLIER_MENU = 'prototype.earlier-pins';

let menus: Menus | null = null;
let listing: { pins: PinFolded[]; go: (pin: PinFolded) => void } | null = null;

/** The first words of what was said, short enough for a menu's line. */
const firstWords = (text: string) => (text.length > 48 ? `${text.slice(0, 47).trimEnd()}…` : text);

/** Registers the menu with the app's menus, which `Workbench` draws. */
export function wireEarlierPins(app: MoonGlass): void {
  menus = app.menus;
  app.menus.add({
    id: EARLIER_MENU,
    title: 'Comments on earlier versions',
    items: () =>
      (listing?.pins ?? []).map((one) => ({
        id: `pin-${one.id}`,
        label: `Pin ${one.number} · v${one.version}: ${firstWords(one.thread[0]?.text ?? '')}`,
        said: one.thread.at(-1)?.who === 'person' ? 'waiting' : 'answered',
        run: () => listing?.go(one),
      })),
  });
}

export function EarlierPins({ pins, go }: { pins: PinFolded[]; go: (pin: PinFolded) => void }) {
  const open = (button: HTMLElement, byKeys: boolean) => {
    listing = { pins, go };
    const box = button.getBoundingClientRect();
    menus?.show(EARLIER_MENU, { left: box.left, top: box.top, width: box.width, height: box.height }, null, byKeys);
  };
  return (
    <button type="button" class="mg-button quiet earlier-pins" aria-haspopup="menu" onClick={(event) => open(event.currentTarget, event.detail === 0)}>
      {pins.length} {pins.length === 1 ? 'comment' : 'comments'} on earlier versions ▾
    </button>
  );
}
