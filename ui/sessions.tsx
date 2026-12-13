// Projects: each session kept in the data folder is a project. Load project (Alt+I) lists the others, the newest
// first, with what each is called, where it stands, when it was last touched and its agent; a search narrows a long
// list; a click or Enter opens one, and the panel and the agent work in it from then on. New project (Alt+N) asks
// first, where this one has anything in it: it is kept, and Load project opens it again. Both come and go by moon
// glass's presence; Esc or a click outside closes them, and the keyboard goes back where it was.

import { useEffect, useState } from 'preact/hooks';
import { mac } from '../../moonglass/src/preact/index.ts';
import { Dialog } from '../../moonglass/src/preact/index.ts';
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

/** Load project: the others, to open one again. */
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
    <Dialog open={open} onClose={shut} label="Load a project" size="medium" class="projects-modal">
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
    </Dialog>
  );
}

/** New project: a small confirmation first; this one is kept. */
export function NewProject({ start }: { start: () => void }) {
  const [open, setOpen] = useState(false);
  useAsked('new', () => setOpen(true));
  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      label="Start a new project?"
      size="small"
      class="projects-modal confirm"
      footer={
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
      }
    >
      <p class="dim">This one is kept; you can come back to it from Load project ({mac ? '⌥I' : 'Alt+I'}).</p>
    </Dialog>
  );
}
