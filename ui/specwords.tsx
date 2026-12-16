// Comments on words of the spec (argofab-86): select words, with the mouse or the keys, and a small bar over them offers
// Comment; its thread stands beside those words, held by what they say and the headings over them, so it keeps its
// place as the spec is written anew and stands under the rest when they are gone. The threads are the session's pins,
// as a comment on the prototype is, so the agent answers in them; moon glass's CommentedProse draws them, in the margin
// where there is room and listed after the page where there is none.

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CommentSource, Thread } from '../../moonglass/src/core/comments.ts';
import type { Boxed } from '../../moonglass/src/core/writing.ts';
import { CommentedProse, FormatBar } from '../../moonglass/src/preact/index.ts';
import type { PinFolded } from '../shared/session.ts';
import { useAtWork } from './atwork.ts';
import { usePinAsked } from './pointed.tsx';
import { useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send } from './live.ts';
import { choose, chosenView } from './views.ts';

/** The narrowest view with room for the words and a margin of threads beside them. */
const MARGIN_FROM = 940;

const PAGE = '.mg-commented-page';
/** What is drawn on the page but is none of its words. */
const NOT_WORDS = '.mg-pins-layer, .picture-whole, button';

const when = (at: string) => {
  const date = new Date(at);
  if (!at || Number.isNaN(date.getTime())) return '';
  const today = date.toDateString() === new Date().toDateString();
  return date.toLocaleString(undefined, { ...(today ? {} : { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' });
};

export function SpecWords({ told, scroller, children }: { told: Told; scroller: RefObject<HTMLElement | null>; children: ComponentChildren }) {
  const session = told.session!;
  const pins = session.state.pins.filter((one) => one.target === 'words' && one.quoted);
  const settled = session.state.phase === 'approved';
  const agent = told.agent?.name ?? 'Your agent';
  const holder = useRef<HTMLDivElement>(null);
  const begin = useRef<() => boolean>(() => false);
  const [begun, setBegun] = useState(false);
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const at = scroller.current;
    if (!at) return;
    const seen = new ResizeObserver(() => at.clientWidth && setWide(at.clientWidth >= MARGIN_FROM));
    seen.observe(at);
    return () => seen.disconnect();
  }, []);

  // Under each thread whose last word is the person's: sent, read, or the agent at work on it, beside its time.
  const status = useAtWork(
    told,
    pins.map((one) => ({ seq: one.thread.at(-1)?.seq ?? 0, answered: one.thread.at(-1)?.who !== 'person' || one.thread.at(-1)?.seq === undefined })),
  );
  const threads: Thread[] = pins.map((one, at) => ({
    id: one.id,
    anchor: { start: 0, end: 0, ...one.quoted! },
    resolved: one.resolved,
    said: one.thread.map((said, nth) => ({
      id: `${one.id}-${nth}`,
      who: said.who === 'person' ? 'You' : agent,
      text: said.text,
      at: [when(said.at), nth === one.thread.length - 1 ? (status[at]?.words ?? '') : ''].filter(Boolean).join(' · '),
    })),
  }));
  const post = (path: string, body: unknown) =>
    send(path, body).then(
      () => true,
      (failed: Error) => failed.message,
    );
  const source: CommentSource = {
    threads: () => threads,
    start: ({ quote, before = '', after = '', under = [] }, text) => post('/api/pin', { target: 'words', quoted: { quote, before, after, under }, text }),
    reply: (pin, text) => post('/api/pin-reply', { pin, text }),
    resolve: (pin, resolved) => post('/api/pin-resolve', { pin, resolved }),
  };

  // The words chosen on the page, boxed for the bar over them; none while the pointer still chooses.
  const [words, setWords] = useState<Boxed | null>(null);
  const page = () => holder.current?.querySelector<HTMLElement>(PAGE) ?? null;
  const chosen = (): Range | null => {
    const at = page();
    const now = getSelection();
    if (!at || !now?.rangeCount || now.isCollapsed || !now.toString().trim()) return null;
    const range = now.getRangeAt(0);
    const within = (node: Node) => at.contains(node) && !(node instanceof Element ? node : node.parentElement)?.closest(NOT_WORDS);
    return within(range.startContainer) && within(range.endContainer) ? range : null;
  };
  useEffect(() => {
    let held = false;
    const look = () => {
      const rects = held ? [] : [...(chosen()?.getClientRects() ?? [])].filter((one) => one.width > 0);
      const [first, last] = [rects[0], rects.at(-1)];
      setWords(first && last ? { left: first.left, top: first.top, bottom: last.bottom, right: first.right } : null);
    };
    const down = (event: PointerEvent) => {
      held = Boolean(page()?.contains(event.target as Node));
    };
    const up = () => {
      held = false;
      requestAnimationFrame(look);
    };
    document.addEventListener('selectionchange', look);
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    const moved = scroller.current;
    moved?.addEventListener('scroll', look, { passive: true });
    window.addEventListener('resize', look);
    return () => {
      document.removeEventListener('selectionchange', look);
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
      moved?.removeEventListener('scroll', look);
      window.removeEventListener('resize', look);
    };
  }, []);

  const comment = () => {
    if (!begin.current()) return;
    setBegun(true);
    setWords(null);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const field = holder.current?.querySelector<HTMLElement>('[data-thread="new"] textarea');
        field?.focus({ preventScroll: true });
        field?.closest('.mg-thread')?.scrollIntoView({ block: 'nearest' });
      }),
    );
  };
  // M: a comment on the words chosen; with none, the first words in view are chosen, and the arrows go on from there.
  useAsked('comment', () => {
    if (chosenView() !== 'spec') return;
    if (chosen()) return comment();
    page()?.focus({ preventScroll: true });
    chooseFirst(page(), scroller.current);
  });
  const keys = (event: KeyboardEvent) => {
    const at = page();
    if (!at || event.target !== at || !event.key.startsWith('Arrow') || event.altKey || event.metaKey) return;
    if (!chosen()) {
      if (!event.shiftKey) return;
      event.preventDefault();
      return chooseFirst(at, scroller.current);
    }
    event.preventDefault();
    chooseBy(event);
  };

  // A comment in the drawer's list pressed: its thread is opened at its words. moon glass's part opens none by its id,
  // so it is pressed where it is drawn.
  usePinAsked((pin) => pin.target === 'words' && open(pin));
  const open = (pin: PinFolded) => {
    const at = holder.current;
    const same = pins.filter((one) => !one.resolved && one.quoted!.quote === pin.quoted?.quote).findIndex((one) => one.id === pin.id);
    const line = [...(at?.querySelectorAll<HTMLElement>('.mg-commented-line') ?? [])].filter((one) => one.querySelector('q')?.textContent === pin.quoted?.quote)[Math.max(0, same)];
    const gone = () => [...(at?.querySelectorAll<HTMLElement>('.mg-commented-gone .mg-thread') ?? [])].find((one) => one.querySelector('.mg-thread-quote')?.textContent === pin.quoted?.quote);
    const thread = at?.querySelector<HTMLElement>(`.mg-thread[data-thread="${CSS.escape(pin.id)}"]`) ?? line ?? gone();
    if (!thread) return;
    if (thread.getAttribute('aria-pressed') !== 'true' && !thread.classList.contains('mg-thread-chosen')) thread.click();
    thread.scrollIntoView({ block: 'center' });
  };

  // moon glass's threads take words alone: a file dropped or pasted there is refused in a sentence, never let go of in
  // silence, and the + that would choose one is not shown (specwords.css).
  const [refused, setRefused] = useState('');
  const noFiles = (event: ClipboardEvent | DragEvent) => {
    const carried = event instanceof ClipboardEvent ? event.clipboardData : event.dataTransfer;
    if (!carried?.files.length || !(event.target as Element).closest('.mg-thread')) return;
    event.preventDefault();
    event.stopPropagation();
    setRefused('A comment on words takes no files yet. Send the picture in the chat, or comment on a picture of the spec.');
  };

  return (
    <div class={`spec-words ${wide && (pins.length > 0 || begun) ? 'has-margin' : ''}`} ref={holder} onKeyDown={keys} onPasteCapture={noFiles} onDropCapture={noFiles} onInput={() => refused && setRefused('')}>
      {refused && (
        <p class="error spec-words-refused" role="alert">
          {refused}
        </p>
      )}
      <CommentedProse source={source} label="The spec" me="You" people={[agent]} layout={wide && (pins.length > 0 || begun) ? 'margin' : 'list'} listHeading="Comments on the spec" ownComment={false} onReady={(one) => (begin.current = one)}>
        {children}
      </CommentedProse>
      <FormatBar
        words={words}
        label="The words selected"
        // Never just absent (argofab-48): approved, the bar says where comments go now, and goes there.
        tools={[settled ? { id: 'plan', label: "Approved: comment on the plan's cards" } : { id: 'comment', label: 'Comment', keys: 'M' }]}
        onTool={(id) => (id === 'plan' ? choose('plan') : comment())}
        onPutAway={() => setWords(null)}
        onBack={() => page()?.focus({ preventScroll: true })}
      />
    </div>
  );
}

/** The first word of the page in view, chosen: where choosing by the keys begins. */
function chooseFirst(page: HTMLElement | null, scroller: HTMLElement | null): void {
  if (!page || !scroller) return;
  const bar = scroller.querySelector('.spec-bar')?.getBoundingClientRect().bottom ?? scroller.getBoundingClientRect().top;
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const word = /\S+/.exec(node.data);
    if (!word || node.parentElement?.closest(NOT_WORDS)) continue;
    const range = document.createRange();
    range.setStart(node, word.index);
    range.setEnd(node, word.index + word[0].length);
    if (range.getBoundingClientRect().top < bar) continue;
    const now = getSelection();
    now?.removeAllRanges();
    now?.addRange(range);
    return;
  }
}

/** The words chosen changed by an arrow: with Shift grown or shrunk at their end (a letter or, with Ctrl, a word; a line
 *  by ↑ and ↓), without it the next word or line chosen in their place. */
function chooseBy(event: KeyboardEvent): void {
  const now = getSelection() as (Selection & { modify: (alter: string, direction: string, by: string) => void }) | null;
  if (!now) return;
  const on = event.key === 'ArrowRight' || event.key === 'ArrowDown';
  const across = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
  if (event.shiftKey) now.modify('extend', on ? 'forward' : 'backward', across ? (event.ctrlKey ? 'word' : 'character') : 'line');
  else {
    if (on) now.collapseToEnd();
    else now.collapseToStart();
    now.modify('move', on ? 'forward' : 'backward', across ? 'word' : 'line');
    if (on && across) now.modify('move', 'backward', 'word');
    now.modify('extend', 'forward', 'word');
  }
  (now.focusNode instanceof Element ? now.focusNode : now.focusNode?.parentElement)?.scrollIntoView({ block: 'nearest' });
}
