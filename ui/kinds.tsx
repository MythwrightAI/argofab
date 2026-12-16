// The kinds of card the plan shows (argofab-94): one button on its bar, "All cards", which opens moon glass's menu of the
// board's kinds, each with its colour and how many; a press ticks one and leaves the menu open for another, All cards has
// them all back, and the button pressed again closes it. Kept for the project in this browser.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Menus } from '../../moonglass/src/core/menu.ts';
import type { Board } from '../shared/plan.ts';
import type { KindCount } from '../shared/kinds.ts';
import { kindsOf, kindsSaid } from '../shared/kinds.ts';

const MENU = 'plan.kinds';
const TITLE = 'Cards shown, by kind';
const keyOf = (project: string) => `panel.kinds:${project}`;

// The menu is the app's, registered once; what it lists is what the button last opened it with.
let menus: Menus | null = null;
let listing: { all: KindCount[]; total: number; picked: string[]; pick: (kinds: string[]) => void; ink: (kind: string) => string } | null = null;

export function wireKinds(app: MoonGlass): void {
  menus = app.menus;
  app.menus.add({
    id: MENU,
    title: TITLE,
    items: () =>
      listing
        ? [
            { id: 'kind-all', label: 'All cards', said: String(listing.total), checked: !listing.picked.length, run: () => listing?.pick([]) },
            { kind: 'separator' as const },
            ...listing.all.map((one) => ({
              id: `kind-${one.kind || 'none'}`,
              label: one.name,
              said: String(one.count),
              checked: listing!.picked.includes(one.kind),
              run: () => listing?.pick(listing.picked.includes(one.kind) ? listing.picked.filter((each) => each !== one.kind) : [...listing.picked, one.kind]),
            })),
          ]
        : [],
  });
}

/** The kinds picked for a project, as this browser keeps them. */
export function useKinds(project: string): [string[], (kinds: string[]) => void] {
  const read = () => {
    try {
      const kept: unknown = JSON.parse(localStorage.getItem(keyOf(project)) ?? '[]');
      return Array.isArray(kept) ? kept.map(String) : [];
    } catch {
      return [];
    }
  };
  const [picked, setPicked] = useState<string[]>(read);
  useEffect(() => setPicked(read()), [project]);
  return [
    picked,
    (kinds) => {
      if (kinds.length) localStorage.setItem(keyOf(project), JSON.stringify(kinds));
      else localStorage.removeItem(keyOf(project));
      setPicked(kinds);
    },
  ];
}

export function KindsButton({ board, picked, pick, ink, asked }: { board: Board; picked: string[]; pick: (kinds: string[]) => void; ink: (kind: string) => string; asked: (open: () => void) => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const all = kindsOf(board);
  const there = picked.filter((one) => all.some((each) => each.kind === one));
  const show = (byKeys: boolean) => {
    const at = button.current;
    if (!at) return;
    const box = at.getBoundingClientRect();
    menus?.show(MENU, { left: box.left, top: box.top, width: box.width, height: box.height }, null, byKeys, { from: at });
    // Each kind's colour beside its name, which a menu's line has no place for.
    requestAnimationFrame(() => {
      const rows = document.querySelectorAll<HTMLElement>(`.mg-menu[aria-label="${TITLE}"] [data-index]`);
      rows.forEach((row) => {
        const one = listing?.all[Number(row.dataset.index) - 2];
        if (one) row.style.setProperty('--kind', listing!.ink(one.kind));
      });
    });
  };
  listing = {
    all,
    total: board.cards.length,
    picked: there,
    // Ticked, the menu is there for another, drawn again with what is ticked now.
    pick: (kinds) => {
      pick(kinds);
      if (kinds.length) requestAnimationFrame(() => show(false));
    },
    ink,
  };
  asked(() => show(true));
  return (
    <button
      ref={button}
      type="button"
      class={`mg-button kinds-button ${there.length ? 'is-picked' : ''}`}
      aria-haspopup="menu"
      aria-label={`${kindsSaid(all, there)}: choose the kinds of card shown`}
      data-tip="Choose the kinds of card shown"
      data-tip-key="K"
      onClick={(event) => show(event.detail === 0)}
    >
      {kindsSaid(all, there)} <span aria-hidden="true">▾</span>
    </button>
  );
}
