// Projects: each session kept in the data folder is a project. Load projects (Alt+I) lists the others, the newest
// first, with what each is called, where it stands, when it was last touched and its agent; a search narrows a long
// list; a click or Enter opens one, and the panel and the agent work in it from then on. New project (Alt+N) asks
// first, where this one has anything in it: it is kept, and Load projects opens it again. Both come and go by moon
// glass's presence; Esc or a click outside closes them, and the keyboard goes back where it was.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { keepFocus, mac, presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';
import { ago } from './agentline.tsx';
import { useAsked } from './keys.tsx';
import { send } from './live.ts';

interface Summary {
  id: string;
  title: string;
  phase: string;
  /** From a server before projects said them, these are missing. */
  stage?: string;
  created: string;
  touched?: string;
  agent?: string;
  begun: boolean;
}

/** The sessions the server keeps, and which is open: read when asked, never followed. */
export async function readProjects(): Promise<{ sessions: Summary[]; open: string | null }> {
  return (await fetch('/api/sessions')).json() as Promise<{ sessions: Summary[]; open: string | null }>;
}

/** A dialog over the page: a scrim and a sheet that appear and leave by presence, the keyboard in and back. */
function Modal({ open, close, label, children, class: own = '' }: { open: boolean; close: () => void; label: string; children: ComponentChildren; class?: string }) {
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
        >
          {children}
        </div>
      )}
    </>
  );
}

/** Load projects: the others, to open one again. */
export function Interviews() {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<{ sessions: Summary[]; open: string | null } | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  useAsked('interviews', () => setOpen(true));
  useEffect(() => {
    if (!open) return;
    setList(null);
    setQuery('');
    readProjects().then(setList, () => setError('The projects could not be read; try again.'));
  }, [open]);
  const shut = () => setOpen(false);
  const reopen = (id: string) =>
    send('/api/sessions/open', { id }).then(
      () => shut(),
      (failed: Error) => setError(failed.message),
    );
  const all = (list?.sessions ?? []).filter((one) => one.begun || one.id === list?.open);
  const words = query.trim().toLowerCase();
  const shown = words ? all.filter((one) => `${one.title} ${one.stage} ${one.agent}`.toLowerCase().includes(words)) : all;
  // Up and down move along the list; Enter opens the one with the keyboard.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const rows = [...((event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('.interviews-one'))];
    const here = rows.indexOf(document.activeElement as HTMLButtonElement);
    const to = rows[Math.max(0, Math.min(rows.length - 1, here + (event.key === 'ArrowDown' ? 1 : -1)))];
    if (!to) return;
    event.preventDefault();
    to.focus();
  };
  return (
    <Modal open={open} close={shut} label="Load projects">
      <div class="sheet-head">
        <h2>Projects</h2>
      </div>
      {all.length > 8 && <input class="field projects-search" type="search" placeholder="Find a project" aria-label="Find a project" value={query} onInput={(event) => setQuery((event.target as HTMLInputElement).value)} data-autofocus />}
      {error && <p class="error">{error}</p>}
      {!list ? (
        <p class="dim interviews-say">Reading…</p>
      ) : !shown.length ? (
        <p class="dim interviews-say">{words ? 'No project matches.' : 'No other projects yet.'}</p>
      ) : (
        <ul class="interviews-list" onKeyDown={onKeyDown}>
          {shown.map((one, at) => (
            <li key={one.id}>
              <button
                class={`interviews-one ${one.id === list.open ? 'is-open' : ''}`}
                onClick={() => (one.id === list.open ? shut() : void reopen(one.id))}
                aria-current={one.id === list.open ? 'true' : undefined}
                data-autofocus={all.length <= 8 && at === 0 ? true : undefined}
              >
                <span class="interviews-title">{one.begun ? one.title : 'A new project'}</span>
                <span class="dim">
                  {one.id === list.open ? 'open now' : (one.stage ?? one.phase)} · {ago(one.touched ?? one.created, Date.now())}
                  {one.agent ? ` · ${one.agent}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

/** New project: a small confirmation first; this one is kept. */
export function NewProject({ start }: { start: () => void }) {
  const [open, setOpen] = useState(false);
  useAsked('new', () => setOpen(true));
  return (
    <Modal open={open} close={() => setOpen(false)} label="Start a new project" class="confirm">
      <h2>Start a new project?</h2>
      <p class="dim">This one is kept; you can come back to it from Load projects ({mac ? '⌥I' : 'Alt+I'}).</p>
      <div class="confirm-actions">
        <button
          class="mg-button primary"
          data-autofocus
          onClick={() => {
            setOpen(false);
            start();
          }}
        >
          Start new project
        </button>
        <button class="mg-button quiet" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}
