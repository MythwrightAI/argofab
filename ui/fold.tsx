// The left column folds into one round button at the top left where the window is too narrow for it beside the
// interview's centred column: it stands inline only while the centred column (at its widest, with its chevrons) and a
// gap clear it on both sides. The widths are the stylesheet's own (--rail-w, --rail-gap) and moon glass's tokens
// (--mg-content-width, --mg-stage-nav-gap) on the root, read as they are, never written here. Folded, the button opens moon glass's drawer
// with the same items in the same order; its badge is the current objective's number.

import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Drawer } from '../../moonglass/src/preact/index.ts';
import { goldenFoldBelow, listenLayout } from './golden.ts';

const heard = new Set<() => void>();
const px = (name: string, fallback: number) => {
  const said = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isFinite(said) ? said : fallback;
};

/** The window width below which the column folds: twice the column and its gap, and the centred content between. */
export function foldBelow(content: 'interview' | 'front'): number {
  // Golden ratio (decision 0039): the column stands beside the interview, not over its edge; it folds only where it and
  // the stage's least content no longer fit side by side.
  if (content === 'interview' && document.documentElement.dataset.layout === 'golden') return goldenFoldBelow();
  const rail = px('--rail-w', 200) + px('--rail-gap', 24);
  const middle = content === 'interview' ? px('--mg-content-width', 1080) + 2 * (px('--mg-stage-nav-gap', 14) + 36) : px('--front-w', 720);
  return 2 * rail + middle;
}

if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => heard.forEach((one) => one()));
  listenLayout(() => heard.forEach((one) => one()));
}

/** Whether the column is folded for this content, followed as the window changes. */
export function useFolded(content: 'interview' | 'front'): boolean {
  const [, again] = useState(0);
  useEffect(() => {
    const one = () => again((n) => n + 1);
    heard.add(one);
    return () => void heard.delete(one);
  }, []);
  return innerWidth < foldBelow(content);
}

/** The folded column: a round glass button at the top left, its badge the current objective's number, and the drawer
 *  it opens with the column's items. */
export function Folded({ badge, label, children }: { badge?: string; label: string; children: (close: () => void) => ComponentChildren }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" class="rail-button" data-no-drag aria-label={label} aria-expanded={open} aria-controls="mg-drawer-column" data-tip={label} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
        </svg>
        {badge && <span class="rail-badge">{badge}</span>}
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} label={label} side="left" narrowSide="bottom" size="min(300px, 86vw)" closer={false} id="mg-drawer-column" class="column-drawer">
        {children(() => setOpen(false))}
      </Drawer>
    </>
  );
}
