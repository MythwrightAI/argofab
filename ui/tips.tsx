// The panel's tooltips, in place of the browser's own: a small pane of glass in the panel's type, the label and its key
// as a chip, shown about 400 ms after the pointer rests on (or the keyboard reaches) anything that says `data-tip`
// (and `data-tip-key`), by moon glass's presence; it goes as the pointer or the keyboard leaves, on Esc, or on a click.
// The element keeps its own name for a screen reader (its text, or aria-label) and says its key in aria-keyshortcuts.
// One for the whole page. moon glass has no tooltip of its own yet; this is the panel's meanwhile.

import { useEffect, useRef, useState } from 'preact/hooks';
import { presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';

const WAIT_MS = 400;

interface Shown {
  label: string;
  key: string;
  x: number;
  y: number;
  side: 'right' | 'left' | 'below';
}

export function Tips() {
  const [tip, setTip] = useState<Shown | null>(null);
  const [kept, setKept] = useState<Shown | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shown = usePresence(Boolean(tip), { kind: 'fade' });
  useEffect(() => {
    if (tip) setKept(tip);
  }, [tip]);
  useEffect(() => {
    const later = (target: Element) => {
      if (timer.current) clearTimeout(timer.current);
      const element = target.closest<HTMLElement>('[data-tip]');
      if (!element) return;
      timer.current = setTimeout(() => {
        if (!element.isConnected) return;
        const box = element.getBoundingClientRect();
        // Beside an item of the left column; to the left of anything near the window's right edge, so it never clips;
        // under anything else.
        const side = box.left < 260 && box.width < 260 ? 'right' : box.right > innerWidth - 180 ? 'left' : 'below';
        const x = side === 'right' ? box.right + 8 : side === 'left' ? box.left - 8 : Math.min(Math.max(box.left + box.width / 2, 150), innerWidth - 150);
        setTip({ label: element.dataset.tip ?? '', key: element.dataset.tipKey ?? '', x, y: side === 'below' ? box.bottom + 6 : box.top + box.height / 2, side });
      }, WAIT_MS);
    };
    const away = () => {
      if (timer.current) clearTimeout(timer.current);
      setTip(null);
    };
    const over = (event: Event) => (event.target instanceof Element && event.target.closest('[data-tip]') ? later(event.target) : away());
    const focus = (event: FocusEvent) => event.target instanceof HTMLElement && event.target.matches(':focus-visible') && event.target.closest('[data-tip]') && later(event.target);
    const key = (event: KeyboardEvent) => event.key === 'Escape' && away();
    // The page scrolled (not a panel inside it, which may scroll by itself as content arrives): the tip would float.
    const scrolled = (event: Event) => (event.target === document || event.target === document.documentElement) && away();
    document.addEventListener('pointerover', over);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', away);
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('scroll', scrolled, true);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', away);
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('scroll', scrolled, true);
    };
  }, []);
  const now = tip ?? kept;
  if (!shown.rendered || !now) return null;
  return (
    <div {...presenceProps(shown, `tip is-${now.side}`)} role="tooltip" style={{ ...shown.style, left: `${now.x}px`, top: `${now.y}px` }}>
      <span>{now.label}</span>
      {now.key && <kbd>{now.key}</kbd>}
    </div>
  );
}
