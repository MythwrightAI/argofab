// Ctrl+Tab and Ctrl+Shift+Tab go along the views' pill and round at its ends (the owner, 2026-12-15): the views as they
// stand there, one not ready yet passed over. Words half written stay, and where the new view has the box they are
// written in, the keyboard is back in it at the same letter; else it is on the pill. The prototype's page, which has the
// keyboard to itself, hands those two keys up (server/framed.ts). In a browser's tab they are the browser's own.

import type { ViewId } from './views.ts';
import { choose, chosenView } from './views.ts';

/** The one box what is said to the agent is written in: in the Chat view, and in the drawer beside another. */
const BOX = '.pane:not([hidden]) .slides-field-home .mg-composer-field, .side-box .mg-composer-field';
/** The letter the person was at in it, kept while they only go along. */
let writing: number | null = null;

export function goAlong(by: 1 | -1): boolean {
  const there = [...document.querySelectorAll<HTMLElement>('[role="tablist"] [id^="seg-"]')].filter((one) => one.getAttribute('aria-disabled') !== 'true').map((one) => one.id.slice('seg-'.length) as ViewId);
  if (there.length < 2) return false;
  const at = document.activeElement;
  if (at instanceof HTMLTextAreaElement && at.matches(BOX)) writing = at.selectionStart;
  else if (!at?.id.startsWith('seg-')) writing = null;
  const to = there[(there.indexOf(chosenView()) + by + there.length) % there.length]!;
  choose(to);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const box = writing === null ? null : document.querySelector<HTMLTextAreaElement>(BOX);
      if (!box) return document.querySelector<HTMLElement>(`#seg-${to}`)?.focus();
      box.focus();
      box.setSelectionRange(writing!, writing!);
    }),
  );
  return true;
}

/** What the prototype in `frame` hands up, taken only while the keyboard is in it. */
export function hearAlong(frame: () => HTMLIFrameElement | null): () => void {
  const heard = (event: MessageEvent) => {
    const from = frame();
    const said = event.data as { type?: unknown; by?: unknown } | null;
    if (!event.source || event.source !== from?.contentWindow || said?.type !== 'argofab:along' || document.activeElement !== from) return;
    goAlong(said.by === -1 ? -1 : 1);
  };
  window.addEventListener('message', heard);
  return () => window.removeEventListener('message', heard);
}
