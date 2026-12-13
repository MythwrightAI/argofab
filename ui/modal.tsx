// A dialog over the page, one at a time: a scrim and a sheet that appear and leave by moon glass's presence, the
// keyboard taken in as it opens (to what says data-autofocus, else the sheet) and kept in it (Tab goes round), given
// back where it was as it closes. Esc, wherever the keyboard is, or a click on the scrim closes it. Load projects, New
// project's confirmation and Help and settings are drawn in it.

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { keepFocus, presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"]), a[href]';

/** A dialog over the page. */
export function Modal({ open, close, label, children, class: own = '' }: { open: boolean; close: () => void; label: string; children: ComponentChildren; class?: string }) {
  const sheet = usePresence(open, { kind: 'pop', origin: 'center' });
  const scrim = usePresence(open, { kind: 'fade' });
  const holder = useRef<HTMLDivElement>(null);
  const before = useRef<Element | null>(null);
  const was = useRef(false);
  // Before the page is painted, so Esc pressed the moment it shows already closes it.
  useLayoutEffect(() => {
    if (open && !was.current) {
      before.current = document.activeElement;
      (holder.current?.querySelector<HTMLElement>('[data-autofocus]') ?? holder.current)?.focus();
    } else if (!open && was.current) (before.current as HTMLElement | null)?.focus?.();
    was.current = open;
    if (!open) return;
    // Esc closes it wherever the keyboard is, even pressed before the keyboard has come in.
    const away = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener('keydown', away, true);
    return () => window.removeEventListener('keydown', away, true);
  }, [open]);
  return (
    <>
      {scrim.rendered && <div {...presenceProps(scrim, 'mg-scrim')} onMouseDown={keepFocus} onClick={(event) => event.target === event.currentTarget && close()} />}
      {sheet.rendered && (
        <div
          {...presenceProps(sheet, `sheet projects-modal ${own}`)}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          tabIndex={-1}
          ref={holder}
          onKeyDown={(event) => {
            // The keyboard stays in the dialog: Tab from the last goes to the first, Shift+Tab from the first to the last.
            if (event.key !== 'Tab' || !holder.current) return;
            const all = [...holder.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((one) => one.offsetParent !== null);
            if (!all.length) return;
            const at = all.indexOf(document.activeElement as HTMLElement);
            const to = event.shiftKey ? (at <= 0 ? all.length - 1 : null) : at === all.length - 1 || at < 0 ? 0 : null;
            if (to === null) return;
            event.preventDefault();
            all[to]!.focus();
          }}
        >
          {children}
        </div>
      )}
    </>
  );
}

