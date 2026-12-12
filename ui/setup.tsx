// The Setup: what Mythwright rigs up for the application being built, as the person's agent proposed it after the
// plan (environments, pipelines that record what happens, flags, the project's pages, its design library, channels,
// comparisons, how long recorded tables are kept). A row each: kept or left, its kind, its name, what it gives the
// application in a line, and the `mw` command that sets it up, which the person may change. Start building runs those
// kept, as them, before the team takes a card; one set up is marked so.

import { useEffect, useRef, useState } from 'preact/hooks';
import { mac } from '../../moonglass/src/preact/index.ts';
import type { SetupItem } from '../shared/setup.ts';
import { line, SETUP_KINDS, words } from '../shared/setup.ts';
import { useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send } from './live.ts';

type Row = Omit<SetupItem, 'run'> & { command: string };
const rowOf = (item: SetupItem): Row => ({ name: item.name, kind: item.kind, gives: item.gives, keep: item.keep, command: line(item.run) });

export function SetupView({ told }: { told: Told }) {
  const state = told.session?.state;
  const setup = state?.setup ?? null;
  const [rows, setRows] = useState<Row[]>((setup ?? []).map(rowOf));
  const [dirty, setDirtyState] = useState(false);
  const changing = useRef(false);
  const setDirty = (now: boolean) => {
    changing.current = now;
    setDirtyState(now);
  };
  const [error, setError] = useState('');
  const holder = useRef<HTMLDivElement>(null);
  const focusLast = useRef(false);
  // Read through a ref (an effect still pending from a render before a click must not put back what was changed).
  useEffect(() => {
    if (!changing.current) setRows((setup ?? []).map(rowOf));
  }, [JSON.stringify(setup)]);
  useEffect(() => {
    if (!focusLast.current) return;
    focusLast.current = false;
    holder.current?.querySelector<HTMLInputElement>('.setup-list li:last-child input[type="text"]')?.focus();
  }, [rows.length]);
  const started = Boolean(state?.building);
  const inFront = () => Boolean(holder.current && holder.current.offsetParent !== null);
  const change = (at: number, fields: Partial<Row>) => {
    setRows(rows.map((one, index) => (index === at ? { ...one, ...fields } : one)));
    setDirty(true);
  };
  const add = () => {
    setRows([...rows, { name: '', kind: 'other', gives: '', keep: true, command: '' }]);
    setDirty(true);
    focusLast.current = true;
  };
  const save = async () => {
    try {
      await send('/api/setup', { items: rows.map((one) => ({ name: one.name, kind: one.kind, gives: one.gives, keep: one.keep, run: words(one.command) })) });
      setDirty(false);
      setError('');
    } catch (failed) {
      setError((failed as Error).message);
    }
  };
  useAsked('setup-add', () => inFront() && !started && add());
  useAsked('setup-save', () => inFront() && dirty && void save());
  if (!state) return null;
  const kept = rows.filter((one) => one.keep).length;
  return (
    <div class="team" ref={holder}>
      <div class="plan-bar">
        <div class="spec-title">
          Setup <span class="dim">· what Mythwright rigs up for the application · {kept} kept of {rows.length}</span>
        </div>
        {!started && (
          <div class="plan-tools">
            <button class="mg-button quiet" onClick={add} title="Add one (A)">
              Add one
            </button>
            {dirty && (
              <button class="mg-button" onClick={() => void save()} title={`Save the setup (${mac ? '⌘' : 'Ctrl'}+S)`}>
                Save changes
              </button>
            )}
          </div>
        )}
      </div>
      {error && (
        <p class="error plan-error" role="alert">
          {error}
        </p>
      )}
      <div class="team-body">
        {!setup && !rows.length ? (
          <p class="dim">Once you approve, your agent proposes what Mythwright sets up for this application: environments, pipelines that record its builds and tests, flags, pages, its design library and more, each with what it gives. You keep or leave each.</p>
        ) : (
          <p class="dim">{started ? 'Set up as the build started; changed in Mythwright from now on.' : 'Start building sets up those kept, as you, before the team takes a card.'}</p>
        )}
        <ul class="setup-list">
          {rows.map((one, at) => {
            const done = state.setUp.includes(one.name);
            return (
              <li key={at} class={`setup-item ${one.keep ? '' : 'is-left'}`}>
                <input type="checkbox" checked={one.keep} disabled={started} aria-label={`Keep ${one.name || 'this'}`} onChange={(event) => change(at, { keep: (event.target as HTMLInputElement).checked })} />
                <select class="field setup-kind" value={one.kind} disabled={started} aria-label="Kind" onChange={(event) => change(at, { kind: (event.target as HTMLSelectElement).value })}>
                  {SETUP_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {kind}
                    </option>
                  ))}
                </select>
                <div class="setup-what">
                  <input type="text" class="field setup-name" value={one.name} disabled={started} aria-label="Name" placeholder="Name" onInput={(event) => change(at, { name: (event.target as HTMLInputElement).value })} />
                  <input class="field setup-gives" value={one.gives} disabled={started} aria-label="What it gives the application" placeholder="What it gives the application" onInput={(event) => change(at, { gives: (event.target as HTMLInputElement).value })} />
                  <label class="setup-command">
                    <span class="dim">mw</span>
                    <input class="field code" value={one.command} disabled={started} aria-label="The mw command that sets it up" placeholder="project environment {project} dev add" onInput={(event) => change(at, { command: (event.target as HTMLInputElement).value })} />
                  </label>
                </div>
                {done ? (
                  <span class="tag">set up</span>
                ) : (
                  !started && (
                    <button
                      class="mg-button quiet"
                      aria-label={`Take ${one.name || 'this'} away`}
                      onClick={() => {
                        setRows(rows.filter((_, index) => index !== at));
                        setDirty(true);
                      }}
                    >
                      ✕
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
