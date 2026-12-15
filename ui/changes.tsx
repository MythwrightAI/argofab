// Ask for changes (argofab-85): moon glass's drawer, from the right edge of the view it is about, under that view's bar;
// the view stays in sight and in use, so one looks, points and writes without leaving it. In it: what the changes are
// about, the list of them (each written in the composer, with its pictures and files, or pointed at on the view, which
// is a comment pinned there as ever), Send at its foot, and what became of those sent before. What is half written is
// kept in this browser as it closes, and counted on the button. A comment's thread stays where it is pinned: the drawer
// lists it and goes to it, so there is one place to see all that is asked and one where each is talked over.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Part } from '../shared/changes.ts';
import { askings, openComments, PARTS } from '../shared/changes.ts';
import type { Folded, PinFolded } from '../shared/session.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { Composer, Drawer } from '../../moonglass/src/preact/index.ts';
import { useAtWork } from './atwork.ts';
import { ask, useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send, shown as addressed, upload } from './live.ts';
import type { ViewId } from './views.ts';
import { choose, chosenView, listenViews } from './views.ts';

interface Item {
  text: string;
  files: { id: string; name: string }[];
}
interface Draft {
  parts: Part[] | null;
  items: Item[];
  text: string;
}

const NONE: Draft = { parts: null, items: [], text: '' };
const heard = new Set<() => void>();
const tell = () => heard.forEach((one) => one());
const keyOf = (session: string) => `panel.changes:${session}`;

export function draftOf(session: string): Draft {
  try {
    return { ...NONE, ...(JSON.parse(localStorage.getItem(keyOf(session)) ?? '{}') as Partial<Draft>) };
  } catch {
    return NONE;
  }
}
function keep(session: string, draft: Draft): void {
  if (draft.items.length || draft.text.trim() || draft.parts) localStorage.setItem(keyOf(session), JSON.stringify(draft));
  else localStorage.removeItem(keyOf(session));
  tell();
}

/** How many changes are written and not sent. */
export const unsent = (draft: Draft) => draft.items.length + (draft.text.trim() ? 1 : 0);

// The drawer: shut, open, open with Approve waiting on what is unsent, or aside while one points at the view.
let stands: 'shut' | 'open' | 'approving' | 'aside' = 'shut';
const stand = (next: typeof stands) => {
  stands = next;
  tell();
};
/** The views it is drawn over. */
const OVER: readonly ViewId[] = ['spec', 'prototype', 'plan'];

export const openChanges = () => stand('open');
/** Approve pressed with changes unsent: the drawer asks first. False where there are none, and Approve goes on. */
export function askFirst(session: string): boolean {
  if (!unsent(draftOf(session))) return false;
  stand('approving');
  return true;
}

// A comment being placed in a view, which its view tells: where the drawer stepped aside for it, it comes back once
// the comment is there or the placing is left.
let placing = false;
export function setPlacing(on: boolean): void {
  if (placing === on) return;
  placing = on;
  if (!on && stands === 'aside') stand('open');
}
/** Whether the comment being placed was asked for in the drawer, which lists it: its thread is not opened over it. */
export const pointing = () => stands === 'aside';

// A comment in the list pressed: its view shows it, with its thread open.
const going = new Set<(pin: PinFolded) => void>();
export function usePinAsked(go: (pin: PinFolded) => void): void {
  const now = useRef(go);
  now.current = go;
  useEffect(() => {
    const one = (pin: PinFolded) => now.current(pin);
    going.add(one);
    return () => void going.delete(one);
  }, []);
}
function goToPin(pin: PinFolded): void {
  choose(pin.target === 'figure' ? 'spec' : pin.target);
  requestAnimationFrame(() => going.forEach((one) => one(pin)));
}

function useHeard(): void {
  const [, again] = useState(0);
  useEffect(() => {
    const one = () => again((n) => n + 1);
    heard.add(one);
    const gone = listenViews(one);
    return () => (heard.delete(one), gone());
  }, []);
}

/** Ask for changes, on the view's bar, with how many are written and not sent. */
export function ChangesButton({ session }: { session: string }) {
  useHeard();
  const count = unsent(draftOf(session));
  return (
    <button type="button" class="mg-button changes-button" aria-expanded={stands === 'open' || stands === 'approving'} onClick={() => (stands === 'open' ? stand('shut') : stand('open'))} data-tip="Ask for changes" data-tip-key="C">
      Ask for changes{count > 0 && <span class="changes-count">, {count}</span>}
    </button>
  );
}

const PART_NAMES: Record<Part, string> = { spec: 'The spec', prototype: 'The prototype', plan: 'The plan' };

/** Where a drawer over the view in front begins: under its bar, whose buttons stay in reach however many lines it wraps
 *  to; from the top of what holds the views (`within`). */
export function useUnderBar(open: boolean, view: ViewId, within = '.session-body'): number {
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const bar = open ? document.querySelector<HTMLElement>(`#pane-${view} :is(.spec-bar, .plan-bar)`) : null;
    const body = bar?.closest(within);
    if (!bar || !body) return;
    const measure = () => setTop(Math.max(0, Math.round(bar.getBoundingClientRect().bottom - body.getBoundingClientRect().top)));
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(bar);
    return () => seen.disconnect();
  }, [open, view]);
  return top;
}

/** The drawer over whichever of the three views is in front; on another it waits. */
export function ChangesDrawer({ told, approve }: { told: Told; approve: () => void }) {
  useHeard();
  const session = told.session!;
  const state = session.state;
  const view = chosenView();
  const may = Boolean(state.spec) && state.phase !== 'approved';
  useAsked('changes', () => may && OVER.includes(chosenView()) && stand('open'));
  // Pointing at the view, with no comment begun: Esc leaves it, and the drawer comes back.
  useEffect(() => {
    if (stands !== 'aside') return;
    const away = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && placing && !document.querySelector('.mg-pin-dialog')) ask('comment');
    };
    window.addEventListener('keydown', away);
    return () => window.removeEventListener('keydown', away);
  }, [stands]);
  const open = may && OVER.includes(view) && (stands === 'open' || stands === 'approving');
  const top = useUnderBar(open, view);
  return (
    <div class="changes-over" style={{ top: `${top}px` }}>
      <Drawer open={open} onClose={() => stand('shut')} label="changes to ask for" side="right" modal={false} size="min(392px, calc(100vw - 24px))" class="view-drawer changes-drawer" header={<h2>Ask for changes</h2>} footer={open && <Foot told={told} approve={approve} />}>
        <Changes key={session.id} told={told} view={view} />
      </Drawer>
    </div>
  );
}

/** Sends what is listed, and the line still in the field, as one asking. */
async function sendAll(told: Told, extra: Item[] = []): Promise<string> {
  const session = told.session!;
  const state = session.state;
  const draft = draftOf(session.id);
  const items = [...draft.items, ...extra, ...(draft.text.trim() && !extra.length ? [{ text: draft.text.trim(), files: [] }] : [])];
  if (!items.length) return 'Write what should change first.';
  const parts = partsOf(draft, state, chosenView());
  try {
    await send('/api/changes', { version: state.spec!.version, items: items.map((one) => (one.files.length ? `${one.text || 'See what is attached'} (${one.files.map((file) => file.name).join(', ')})` : one.text)), parts, files: items.flatMap((one) => one.files.map((file) => file.id)) });
    keep(session.id, NONE);
    return '';
  } catch (failed) {
    return (failed as Error).message;
  }
}

const therePart = (state: Folded, part: Part) => Boolean(part === 'spec' ? state.spec : part === 'prototype' ? state.prototype : state.plan);
/** What they are about: as ticked, else what the view in front shows. */
function partsOf(draft: Draft, state: Folded, view: ViewId): Part[] {
  const said = (draft.parts ?? PARTS.filter((one) => one === view)).filter((one) => therePart(state, one));
  return said.length ? said : ['spec'];
}

let failure = '';
const fail = (words: string) => {
  failure = words;
  tell();
};

function Foot({ told, approve }: { told: Told; approve: () => void }) {
  const count = unsent(draftOf(told.session!.id));
  const agent = told.agent?.name ?? 'your agent';
  const press = async () => fail(await sendAll(told));
  return (
    <div class="changes-foot">
      {failure && (
        <p class="error" role="alert">
          {failure}
        </p>
      )}
      {stands === 'approving' && count > 0 ? (
        <>
          <p role="alert">{count === 1 ? 'A change is written and not sent.' : `${count} changes are written and not sent.`} Send them first?</p>
          <div class="card-actions">
            <button type="button" class="mg-button quiet" onClick={() => (stand('shut'), approve())}>
              Approve without them
            </button>
            <button type="button" class="mg-button primary" onClick={() => void press().then(() => !failure && stand('open'))}>
              Send them
            </button>
          </div>
        </>
      ) : (
        <button type="button" class="mg-button primary changes-send" disabled={!count} onClick={() => void press()} aria-keyshortcuts="Control+Enter Meta+Enter">
          {count > 1 ? `Send ${count} to ${agent}` : `Send to ${agent}`}
        </button>
      )}
    </div>
  );
}

function Changes({ told, view }: { told: Told; view: ViewId }) {
  const session = told.session!;
  const state = session.state;
  const draft = draftOf(session.id);
  const parts = partsOf(draft, state, view);
  const holder = useRef<HTMLDivElement>(null);
  const both = useRef(false);
  const [begun] = useState(draft.text);
  const field = () => holder.current?.querySelector<HTMLTextAreaElement>('.mg-composer-field');
  // The keyboard in the field as it opens, whatever stands before it.
  const open = stands !== 'shut' && stands !== 'aside';
  useLayoutEffect(() => {
    if (!open) return;
    const at = requestAnimationFrame(() => field()?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(at);
  }, [open]);
  const tick = (part: Part) => {
    const next = parts.includes(part) ? parts.filter((one) => one !== part) : PARTS.filter((one) => one === part || parts.includes(one));
    if (next.length) keep(session.id, { ...draft, parts: next });
  };
  // What can be pointed at is on the view in front: the prototype, the plan's cards, or a figure of the spec.
  const placeable = view === 'spec' ? Boolean(state.spec?.figures?.length) : true;
  const point = () => {
    if (!placeable && !state.prototype) return;
    if (!placeable) choose('prototype');
    stand('aside');
    requestAnimationFrame(() => ask('comment'));
  };
  const add = async (sent: Sent): Promise<boolean> => {
    try {
      const ids = await Promise.all(sent.files.map(upload));
      const item = { text: sent.text.trim(), files: sent.files.map((file, at) => ({ id: ids[at]!, name: file.name })) };
      fail('');
      const now = draftOf(session.id);
      if (both.current) {
        both.current = false;
        const refused = await sendAll(told, [item]);
        fail(refused);
        return !refused;
      }
      keep(session.id, { ...now, items: [...now.items, item], text: '' });
      return true;
    } catch (failed) {
      fail((failed as Error).message);
      return false;
    }
  };
  const comments = openComments(state);
  const all = askings(session.entries);
  return (
    <div
      class="changes"
      ref={holder}
      onKeyDownCapture={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          event.stopPropagation();
          // What is in the field goes with the rest, its files too, as its own Send takes them.
          const button = holder.current?.querySelector<HTMLButtonElement>('.mg-composer-send:not(:disabled, [aria-disabled="true"])');
          both.current = Boolean(button);
          if (button) button.click();
          else void sendAll(told).then(fail);
        } else if (event.altKey && event.key.toLowerCase() === 'm') {
          event.preventDefault();
          event.stopPropagation();
          point();
        }
      }}
    >
      <div class="about" role="group" aria-label="The changes are about">
        {PARTS.filter((one) => therePart(state, one)).map((one) => (
          <button type="button" key={one} role="checkbox" aria-checked={parts.includes(one)} class="about-choice" onClick={() => tick(one)}>
            {PART_NAMES[one]}
            <span class="dim"> · {one === 'spec' ? state.spec!.version : one === 'prototype' ? state.prototype!.version : state.plan!.version}</span>
          </button>
        ))}
      </div>
      {draft.items.length > 0 && (
        <ol class="changes-list" aria-label="Written and not sent">
          {draft.items.map((one, at) => (
            <li key={`${at}-${one.text}`}>
              <span class="changes-words">
                {one.text}
                {one.files.length > 0 && <span class="dim"> {one.files.map((file) => file.name).join(', ')}</span>}
              </span>
              <button type="button" class="mg-button quiet" aria-label={`Remove: ${one.text || one.files[0]?.name}`} onClick={() => keep(session.id, { ...draft, items: draft.items.filter((_, other) => other !== at) })}>
                Remove
              </button>
            </li>
          ))}
        </ol>
      )}
      <Composer label="What should change" placeholder={draft.items.length ? 'Another change' : 'What should change?'} initial={begun} rows={6} onText={(text) => keep(session.id, { ...draftOf(session.id), text })} onSend={add} />
      <p class="changes-hint">
        Enter adds it to the list; <kbd>Ctrl+Enter</kbd> sends them all.{' '}
        <button type="button" class="changes-point" onClick={point} aria-disabled={!placeable && !state.prototype ? 'true' : undefined} data-tip={placeable || state.prototype ? 'Press a spot or drag over an area' : 'There is no picture here to point at'} data-tip-key="Alt+M">
          Point at it
        </button>
      </p>
      {comments.length > 0 && <Comments told={told} comments={comments} />}
      {all.length > 0 && <Asked told={told} all={all} />}
    </div>
  );
}

/** Where a comment is, small: the figure with the place marked on it, or the page's outline with it. */
function Place({ told, pin }: { told: Told; pin: PinFolded }) {
  const session = told.session!;
  const box = pin.w && pin.h ? { left: pin.x, top: pin.y, width: pin.w, height: pin.h } : null;
  const at = (n: number) => `${Math.round(n * 1000) / 10}%`;
  return (
    <span class="changes-place" aria-hidden="true">
      {pin.target === 'figure' && <img alt="" src={addressed(`/api/figures/${session.id}/${pin.version}/${encodeURIComponent(pin.figure)}?at=place`)} />}
      <span class={`changes-spot ${box ? 'is-area' : ''}`} style={box ? { left: at(box.left), top: at(box.top), width: at(box.width), height: at(box.height) } : { left: at(pin.x), top: at(pin.y) }} />
    </span>
  );
}

function Comments({ told, comments }: { told: Told; comments: { pin: PinFolded; answered: boolean }[] }) {
  const board = told.making?.board;
  const last = comments.map((one) => one.pin.thread.at(-1));
  const status = useAtWork(told, last.map((one, at) => ({ seq: one?.seq ?? 0, answered: comments[at]!.answered || one?.seq === undefined })));
  return (
    <section class="changes-part">
      <h3>Comments pinned</h3>
      <ul class="changes-comments">
        {comments.map(({ pin, answered }, at) => (
          <li key={pin.id}>
            <button type="button" onClick={() => goToPin(pin)}>
              <Place told={told} pin={pin} />
              <span class="changes-words">
                {pin.thread[0]?.text}
                <span class="dim changes-became">
                  {pin.target === 'plan' ? (board?.cards.find((one) => one.id === pin.figure)?.title ?? 'A card') : pin.target === 'figure' ? pin.figure : `The prototype, version ${pin.version}`} · {answered ? `${told.agent?.name ?? 'Your agent'}: ${pin.thread.at(-1)!.text}` : (status[at]?.words ?? '')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What was asked before, and what became of it: sent, read, the agent's line, and the version that answers it. */
function Asked({ told, all }: { told: Told; all: ReturnType<typeof askings> }) {
  const status = useAtWork(told, all.map((one) => ({ seq: one.seq, answered: one.done.length > 0 })));
  return (
    <section class="changes-part" aria-live="polite">
      <h3>Asked before</h3>
      {all.map((one, at) => (
        <div key={one.seq} class="changes-asked">
          <ul>
            {one.items.map((words, nth) => (
              <li key={nth}>{words}</li>
            ))}
          </ul>
          <p class="dim changes-became">
            {one.done.length < one.parts.length && status[at]?.words}
            {one.done.map((done) => (
              <button key={done.part} type="button" class="changes-done" onClick={() => choose(done.part)}>
                Done in {done.part === 'spec' ? 'the spec' : `the ${done.part}`}, version {done.version}
              </button>
            ))}
          </p>
          {one.said && <p class="changes-said">{one.said}</p>}
        </div>
      ))}
    </section>
  );
}
