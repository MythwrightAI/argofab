// The menu: moon glass's drawer (decision 0011 of moon glass), registered as `menu` with its key (Alt+M), sliding in
// over the page from the left by presence, frosted glass where the browser can blur what is behind it, instant with
// Turn off animations. It holds what the header held (New interview, Interviews, Connect your agent or Disconnect,
// the keyboard shortcuts) and, at its foot, the panel's settings (so far, Turn off animations: motion.ts). Esc, a
// click outside (which goes no further than the scrim) or the hamburger closes it; the keyboard goes in as it opens
// and back to the hamburger as it closes, never on load.

import type { Tier } from '../../moonglass/src/core/tiers.ts';
import type { Drawers } from '../../moonglass/src/core/drawer.ts';
import { AppDrawer, drawerToggle, mac, useHeard } from '../../moonglass/src/preact/index.ts';
import { useFollowing } from './live.ts';
import { animationsOff, listenAnimations, toggleAnimations } from './motion.ts';

/** The tier the person chose, kept in this browser: none means what the machine and their settings allow. */
export const TIER_KEY = 'panel.tier';
export function chosenTier(): Tier | null {
  // No chooser for now (the owner, 2026-12-12: settings come later): a choice kept from before is forgotten.
  localStorage.removeItem(TIER_KEY);
  return null;
}

export interface MenuItem {
  label: string;
  keys?: string;
  run: () => void;
}

/** The menu's drawer, as registered: its title and key, and the side it comes from. */
export const MENU = { id: 'menu', title: 'Menu', key: 'alt+m', size: 'min(300px, 86vw)' };

export function Hamburger({ drawers }: { drawers: Drawers }) {
  useHeard((heard) => drawers.listen(heard));
  const open = drawers.isOpen(MENU.id);
  return (
    <button class={`hamburger ${open ? 'is-open' : ''}`} aria-label="Menu" title={`Menu (${mac ? '⌥' : 'Alt+'}M)`} {...drawerToggle(drawers, MENU.id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
  );
}

/** The panel's settings, at the menu's foot: one so far, Turn off animations (Alt+A), a switch. */
function Settings() {
  useFollowing(listenAnimations, animationsOff);
  const off = animationsOff();
  return (
    <section class="sidenav-settings" aria-label="Settings">
      <h2>Settings</h2>
      <button type="button" class="mg-control mg-switch sidenav-switch" role="switch" aria-checked={off} onClick={toggleAnimations}>
        <span class="mg-label">Turn off animations</span>
        <kbd>{mac ? '⌥A' : 'Alt+A'}</kbd>
        <span class="mg-knob" aria-hidden="true" />
      </button>
    </section>
  );
}

export function SideNav({ drawers, items }: { drawers: Drawers; items: MenuItem[] }) {
  return (
    <AppDrawer drawers={drawers} id={MENU.id} class="sidenav" closer={false} footer={<Settings />}>
      <nav class="sidenav-items" aria-label="The panel">
        {items.map((one) => (
          <button
            key={one.label}
            class="mg-drawer-item sidenav-item"
            onClick={() => {
              drawers.hide(MENU.id);
              one.run();
            }}
          >
            <span>{one.label}</span>
            {one.keys && <kbd>{one.keys}</kbd>}
          </button>
        ))}
      </nav>
    </AppDrawer>
  );
}
