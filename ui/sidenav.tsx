// The menu: a hamburger at the header's left toggles a side panel that slides in over the page from the left (the page
// does not move), frosted glass where the browser can blur what is behind it. It holds what the header held (New
// interview, Interviews, Connect your agent or Disconnect, the keyboard shortcuts) and, at its foot, the panel's settings
// (so far, Turn off animations: motion.ts). Esc, a click outside or the hamburger closes it; focus goes in as it opens and back to the hamburger as
// it closes. During an interview the objectives bar stays where it is, beside the interview.
// It comes and goes by moon glass's presence (`slide-right`), which keeps it in the page while it leaves.

import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Tier } from '../../moonglass/src/core/tiers.ts';
import { mac, usePresence } from '../../moonglass/src/preact/index.ts';
import { useAsked } from './keys.tsx';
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

export function Hamburger({ open, toggle }: { open: boolean; toggle: () => void }) {
  return (
    <button
      class={`hamburger ${open ? 'is-open' : ''}`}
      aria-label="Menu"
      aria-expanded={open}
      aria-controls="sidenav"
      title={`Menu (${mac ? '⌥' : 'Alt+'}M)`}
      onClick={toggle}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          toggle();
        }
      }}
    >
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

export function SideNav({ open, close, items }: { open: boolean; close: () => void; items: MenuItem[]; retier?: () => void }) {
  const panel = useRef<HTMLElement>(null);
  // However it closes, it slides out before it leaves the page: moon glass's presence keeps it, leaving, in the very
  // render that closes it, for as long as its slide lasts; reduced motion and the flat tier close it at once, and the
  // reduced tier makes the slide a short fade.
  const shown = usePresence(open, { kind: 'slide-right' });
  // Focus goes in as it opens, and back to the hamburger as it closes: before the page is painted, not a moment after.
  // Only a menu that was open gives focus back: as the page loads, the screen's own field has it, never the hamburger.
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (open) panel.current?.querySelector<HTMLElement>('button, select')?.focus();
    else if (wasOpen.current && (!active || active === document.body || panel.current?.contains(active))) document.querySelector<HTMLElement>('.hamburger')?.focus();
    wasOpen.current = open;
  }, [open]);
  useAsked('menu-close', () => open && close());
  return (
    <>
      {open && <div class="sidenav-outside" onPointerDown={close} aria-hidden="true" />}
      {shown.rendered && (
      <aside
        id="sidenav"
        class={`sidenav ${shown.class}`}
        style={shown.style}
        data-presence={shown.phase}
        ref={panel}
        aria-label="Menu"
        inert={shown.inert}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close();
          }
        }}
      >
        <nav class="sidenav-items" aria-label="The panel">
          {items.map((one) => (
            <button
              key={one.label}
              class="sidenav-item"
              onClick={() => {
                close();
                one.run();
              }}
            >
              <span>{one.label}</span>
              {one.keys && <kbd>{one.keys}</kbd>}
            </button>
          ))}
        </nav>
        <Settings />
      </aside>
      )}
    </>
  );
}
