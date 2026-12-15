// The left column's head and foot, around the steps bar (steprail.tsx): Load project and New project as quiet line
// items with their icons, then the project's name, a quiet heading the person may rename (a click, or F2); at
// the foot, Help and settings (help.tsx). On the front screen, before there is a project, the column holds Load
// projects alone (where there are projects) and the foot.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Folded } from '../shared/session.ts';
import { titleOf, UNTITLED } from '../shared/session.ts';
import { mac } from '../../moonglass/src/preact/index.ts';
import { ask } from './keys.tsx';
import { choose } from './views.ts';
import { send, useTold } from './live.ts';
import { readProjects } from './sessions.tsx';
import { Folded as FoldedColumn, useFolded } from './fold.tsx';

const alt = (key: string) => (mac ? `⌥${key}` : `Alt+${key}`);

/** The column's line icons: 16 px, a 1.5 stroke in the text's colour, as the composer's + and Send are drawn. */
const ICONS: Record<string, string> = {
  load: 'M2 4.5h4.2l1.5 1.5H14v6.5H2z',
  new: 'M8 3v10M3 8h10',
  objectives: 'M13 8H3.5M7 4.5 3.5 8 7 11.5',
  help: 'M8 2.2a5.8 5.8 0 1 0 0 11.6A5.8 5.8 0 0 0 8 2.2zM6.4 6.3a1.7 1.7 0 0 1 3.3.5c0 1.1-1.7 1.4-1.7 2.5M8 11.2v.1',
};

/** A quiet line item of the column, in the steps bar's type: its icon, its label on the column's left edge, its key
 *  shown on hover or focus; no tooltip, since the label and key are there already. */
function Item({ label, keys, run, name, aria }: { label: string; keys: string; run: () => void; name: string; aria: string }) {
  return (
    <button type="button" class={`column-item column-${name}`} onClick={run} aria-keyshortcuts={aria} data-no-drag>
      <svg class="column-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path d={ICONS[name]} />
      </svg>
      <span class="column-label">{label}</span>
      <kbd>{keys}</kbd>
    </button>
  );
}

/** The project's name: what the person named it, else the agent's working title, else the gist of what they began
 *  with. A click, F2, or Enter where it has the keyboard renames it, on the front screen before there is anything else
 *  of the project and in a session alike; Enter or leaving the field keeps the new name, Esc leaves it as it was. A
 *  name the person gives is theirs: the agent never renames it. */
function Name({ state }: { state: Folded | null }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  // Focused as it is drawn, before the next key: what is typed at once after the click goes into it.
  useLayoutEffect(() => {
    if (editing) {
      done.current = false;
      field.current?.focus();
      field.current?.select();
    }
  }, [editing]);
  const name = state ? titleOf(state) : UNTITLED;
  const save = (text: string) => {
    if (done.current) return;
    done.current = true;
    setEditing(false);
    if (!text.trim() || text.trim() === name) return;
    send('/api/title', { text: text.trim() }).then(
      () => setError(''),
      (failed: Error) => setError(failed.message),
    );
  };
  const cancel = () => {
    done.current = true;
    setEditing(false);
  };
  if (editing) {
    return (
      <input
        ref={field}
        class="field column-name-field"
        aria-label="The project's name"
        defaultValue={name === UNTITLED ? '' : name}
        placeholder="Name your project"
        onKeyDown={(event) => {
          if (event.key === 'Enter') save((event.target as HTMLInputElement).value);
          else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            cancel();
          }
        }}
        onBlur={(event) => save((event.target as HTMLInputElement).value)}
      />
    );
  }
  return (
    <>
      <h2
        class={`column-name ${name === UNTITLED ? 'is-untitled' : ''}`}
        tabIndex={0}
        aria-keyshortcuts="F2"
        data-tip="The project's name: click or F2 to rename it"
        data-tip-key="F2"
        onClick={() => setEditing(true)}
        onKeyDown={(event) => {
          if (event.key === 'F2' || event.key === 'Enter') {
            event.preventDefault();
            setEditing(true);
          }
        }}
      >
        <span class="column-name-text">{name}</span>
        <svg class="column-name-pencil" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M10.8 2.7l2.5 2.5-7.6 7.6-3.1.6.6-3.1z" />
        </svg>
      </h2>
      {error && <p class="error">{error}</p>}
    </>
  );
}

/** Above the steps bar: Load project, New project, the project's name. */
export function ProjectHead({ state }: { state: Folded }) {
  return (
    <div class="column-head">
      <Item name="load" label="Load project" keys={alt('I')} aria="Alt+I" run={() => ask('interviews')} />
      <Item name="new" label="New project" keys={alt('N')} aria="Alt+N" run={() => ask('new')} />
      <Name state={state} />
    </div>
  );
}

/** On Design, under the project's name: back to the objectives, which are Chat's (argofab-43), by its view's key. */
export function ObjectivesLine() {
  return <Item name="objectives" label="Objectives" keys={alt('1')} aria="Alt+1" run={() => choose('interview')} />;
}

/** Help and settings (F1), the column's last item, where the panel's settings, its keys, its guides and its About are. */
export function ColumnFoot() {
  return (
    <div class="column-foot">
      <Item name="help" label="Help and settings" keys="F1" aria="F1" run={() => ask('help')} />
    </div>
  );
}

/** The front screen's column, before there is a project: Load project where there are any, and the foot. */
export function FrontColumn() {
  const [any, setAny] = useState(false);
  useEffect(() => {
    readProjects().then(
      (list) => setAny(list.sessions.some((one) => one.begun)),
      () => setAny(false),
    );
  }, []);
  const folded = useFolded('front');
  const told = useTold();
  const column = (
    <nav class="front-column" aria-label="Projects">
      <div class="column-head">
        {any && <Item name="load" label="Load project" keys={alt('I')} aria="Alt+I" run={() => ask('interviews')} />}
        {/* The new project is a thing from the start: Untitled project until the person or the agent names it, and the
            person may name it here, before their first message; the project is made with that name. */}
        <Name state={told?.session?.state ?? null} />
      </div>
      <ColumnFoot />
    </nav>
  );
  // Where the window is too narrow for it beside the front screen's field, it folds into the round button.
  return folded ? <FoldedColumn label="Projects, help and settings">{(close) => <div onClick={(event) => (event.target as Element).closest('.column-item') && close()}>{column}</div>}</FoldedColumn> : column;
}
