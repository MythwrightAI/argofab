// The left column's head and foot, around the steps bar (steprail.tsx): Load projects and New project as quiet line
// items, their keys shown on hover, then the project's name, a quiet heading the person may rename (a double click,
// or F2); at the foot, Turn off animations as a small switch, and ? for the keyboard shortcuts. On the front screen,
// before there is a project, the column holds Load projects alone (where there are projects) and the foot.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { Folded } from '../shared/session.ts';
import { titleOf } from '../shared/session.ts';
import { mac } from '../../moonglass/src/preact/index.ts';
import { ask } from './keys.tsx';
import { send, useFollowing } from './live.ts';
import { animationsOff, listenAnimations, toggleAnimations } from './motion.ts';
import { readProjects } from './sessions.tsx';

const alt = (key: string) => (mac ? `⌥${key}` : `Alt+${key}`);

/** A quiet line item of the column, in the steps bar's type, its key shown on hover or focus. */
function Item({ label, keys, run, name }: { label: string; keys: string; run: () => void; name: string }) {
  return (
    <button type="button" class={`column-item column-${name}`} onClick={run} title={`${label} (${keys})`}>
      <span>{label}</span>
      <kbd>{keys}</kbd>
    </button>
  );
}

/** The project's name: what the person named it, else the agent's working title, else the gist of what they began
 *  with. A double click or F2 renames it; Enter keeps the new name, Esc leaves it as it was. */
function Name({ state }: { state: Folded }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) field.current?.select();
  }, [editing]);
  const name = titleOf(state);
  const save = (text: string) => {
    setEditing(false);
    if (!text.trim() || text.trim() === name) return;
    send('/api/title', { text: text.trim() }).then(
      () => setError(''),
      (failed: Error) => setError(failed.message),
    );
  };
  if (editing) {
    return (
      <input
        ref={field}
        class="field column-name-field"
        aria-label="The project's name"
        defaultValue={name}
        onKeyDown={(event) => {
          if (event.key === 'Enter') save((event.target as HTMLInputElement).value);
          else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            setEditing(false);
          }
        }}
        onBlur={(event) => save((event.target as HTMLInputElement).value)}
      />
    );
  }
  return (
    <>
      <h2
        class="column-name"
        tabIndex={0}
        title="The project's name: double-click or F2 to rename it"
        onDblClick={() => setEditing(true)}
        onKeyDown={(event) => {
          if (event.key === 'F2') {
            event.preventDefault();
            setEditing(true);
          }
        }}
      >
        {name}
      </h2>
      {error && <p class="error">{error}</p>}
    </>
  );
}

/** Above the steps bar: Load projects, New project, the project's name. */
export function ProjectHead({ state }: { state: Folded }) {
  return (
    <div class="column-head">
      <Item name="load" label="Load projects" keys={alt('I')} run={() => ask('interviews')} />
      <Item name="new" label="New project" keys={alt('N')} run={() => ask('new')} />
      <Name state={state} />
    </div>
  );
}

/** The column's foot: Turn off animations, a small switch, and ? for the keyboard shortcuts. */
export function ColumnFoot() {
  useFollowing(listenAnimations, animationsOff);
  const off = animationsOff();
  return (
    <div class="column-foot">
      <button type="button" class="mg-switch column-switch" role="switch" aria-checked={off} onClick={toggleAnimations} title={`Turn off animations (${alt('A')})`}>
        <span class="mg-knob" aria-hidden="true" />
        <span>Turn off animations</span>
      </button>
      <button type="button" class="column-keys" onClick={() => ask('keys')} aria-label="Keyboard shortcuts (?)" title="Keyboard shortcuts (?)">
        ?
      </button>
    </div>
  );
}

/** The front screen's column, before there is a project: Load projects where there are any, and the foot. */
export function FrontColumn() {
  const [any, setAny] = useState(false);
  useEffect(() => {
    readProjects().then(
      (list) => setAny(list.sessions.some((one) => one.begun)),
      () => setAny(false),
    );
  }, []);
  return (
    <nav class="front-column" aria-label="Projects">
      <div class="column-head">{any && <Item name="load" label="Load projects" keys={alt('I')} run={() => ask('interviews')} />}</div>
      <ColumnFoot />
    </nav>
  );
}
