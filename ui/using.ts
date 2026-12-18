// Whether the person is using the prototype, or writing in the panel, and where their keyboard is (argofab-112): a copy of
// the prototype is pressed unseen only while neither is so, and what takes the keyboard all the same is made to give it back.

/** How long after the last key or press it is quiet. */
const QUIET_MS = 3_000;
const SHOWN = 'iframe.prototype-frame';

let last = 0;
let held: HTMLElement | null = null;

const unseen = (one: Element | null) => Boolean(one?.matches('.prototype-pressed'));
/** Where the keyboard is now is remembered, but where it is in the copy. */
const keep = () => {
  const at = document.activeElement;
  if (at instanceof HTMLElement && at !== document.body && !unseen(at)) held = at;
};
const shown = () => document.querySelector<HTMLIFrameElement>(SHOWN);

const heard = new Set<() => void>();
const used = () => {
  last = Date.now();
  for (const one of heard) one();
};
addEventListener('keydown', used, { capture: true, passive: true });
addEventListener('pointerdown', used, { capture: true, passive: true });
addEventListener('focusin', keep, true);
// Gone into a frame, the keyboard says nothing here but that it left this page.
addEventListener('blur', () => setTimeout(keep));
addEventListener('message', (event) => {
  if (!event.source || event.source !== shown()?.contentWindow || (event.data as { type?: unknown } | null)?.type !== 'argofab:used') return;
  used();
  keep();
});

/** Calls `act` at each key or press of the person's, in the panel or in the prototype on show; what it gives back stops it. */
export function listenUsed(act: () => void): () => void {
  heard.add(act);
  return () => void heard.delete(act);
}

/** Quiet now: the keyboard is not in the prototype on show, and nothing was pressed for a few seconds, there or here. */
export function quiet(): boolean {
  const at = document.activeElement;
  return !document.hidden && Date.now() - last > QUIET_MS && !(document.hasFocus() && at === shown());
}

/** Calls `then` at the first quiet moment; what it gives back calls that off. */
export function whenQuiet(then: () => void): () => void {
  let timer = 0;
  const look = () => {
    if (quiet()) return then();
    timer = window.setTimeout(look, 300);
  };
  look();
  return () => window.clearTimeout(timer);
}

/** The keyboard taken by the copy is put back where it was, in the prototype to the letter. */
export function giveBack(): void {
  const to = held?.isConnected ? held : null;
  if (!to) return void (document.activeElement as HTMLElement | null)?.blur();
  to.focus({ preventScroll: true });
  if (to instanceof HTMLIFrameElement) to.contentWindow?.postMessage({ type: 'argofab:back' }, '*');
}
