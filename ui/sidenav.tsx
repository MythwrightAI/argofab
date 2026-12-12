// The menu: a hamburger at the header's left toggles a side panel that slides in over the page from the left (the page
// does not move), frosted glass where the browser can blur what is behind it. It holds what the header held (New
// interview, Interviews, Connect your agent or Disconnect, the keyboard shortcuts) and the panel's settings (the look,
// its tier). Esc, a click outside or the hamburger closes it; focus goes in as it opens and back to the hamburger as
// it closes. During an interview the objectives bar stays where it is, beside the interview.
// It comes and goes by moon glass's presence (`slide-right`), which keeps it in the page while it leaves.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Tier } from '../../moonglass/src/core/tiers.ts';
import { TIERS } from '../../moonglass/src/core/tiers.ts';
import { mac, usePresence } from '../../moonglass/src/preact/index.ts';
import { useAsked } from './keys.tsx';

/** The tier the person chose, kept in this browser: none means what the machine and their settings allow. */
export const TIER_KEY = 'panel.tier';
export function chosenTier(): Tier | null {
  const said = localStorage.getItem(TIER_KEY);
  return (TIERS as readonly string[]).includes(said ?? '') ? (said as Tier) : null;
}

const TIER_NAMES: Record<Tier, string> = { full: 'Full: glass and motion', reduced: 'Reduced: lighter glass', flat: 'Flat: solid, no movement' };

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

export function SideNav({ open, close, items, retier }: { open: boolean; close: () => void; items: MenuItem[]; retier: () => void }) {
  const panel = useRef<HTMLElement>(null);
  const [tier, setTier] = useState<Tier | null>(chosenTier());
  // However it closes, it slides out before it leaves the page: moon glass's presence keeps it, leaving, in the very
  // render that closes it, for as long as its slide lasts; reduced motion and the flat tier close it at once, and the
  // reduced tier makes the slide a short fade.
  const shown = usePresence(open, { kind: 'slide-right' });
  // Focus goes in as it opens, and back to the hamburger as it closes: before the page is painted, not a moment after.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (open) panel.current?.querySelector<HTMLElement>('button, select')?.focus();
    else if (!active || active === document.body || panel.current?.contains(active)) document.querySelector<HTMLElement>('.hamburger')?.focus();
  }, [open]);
  useAsked('menu-close', () => open && close());
  const choose = (value: string) => {
    const next = (TIERS as readonly string[]).includes(value) ? (value as Tier) : null;
    if (next) localStorage.setItem(TIER_KEY, next);
    else localStorage.removeItem(TIER_KEY);
    setTier(next);
    retier();
  };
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
        <section class="sidenav-settings" aria-label="Settings">
          <h2>Settings</h2>
          <label class="sidenav-setting">
            <span>Look</span>
            <select class="field" value={tier ?? ''} onChange={(event) => choose((event.target as HTMLSelectElement).value)}>
              <option value="">Automatic: what this machine allows</option>
              {TIERS.map((one) => (
                <option key={one} value={one}>
                  {TIER_NAMES[one]}
                </option>
              ))}
            </select>
          </label>
        </section>
      </aside>
      )}
    </>
  );
}
