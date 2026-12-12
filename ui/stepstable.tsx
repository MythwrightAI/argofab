// The interview's steps as a table the person edits (decision 0017), drawn with moon glass's windowed table: the order
// (its # column), the step, what to learn there, and where the interview stands. Mythwright's table conventions: Enter
// edits the row chosen (Tab moves across its cells, Enter keeps, Esc leaves it), a "New step" row at the foot,
// Alt+↑/↓ or dragging a row moves it, Delete takes it away. Each change is sent at once; the session keeps its own copy,
// and "Make these the defaults" writes them to the data folder's steps.toml for interviews to come.
//
// moon glass's table chooses rows and does not edit cells yet, so a row is edited in a strip beneath the table, its
// cells in order; when the kit's table edits in place, the strip goes.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { TableSource } from '../../moonglass/src/core/windowed.ts';
import { TableView } from '../../moonglass/src/preact/index.ts';
import type { Step } from '../shared/steps.ts';
import { stepIndex } from '../shared/steps.ts';
import { useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send } from './live.ts';

type Draft = { id?: string; name: string; learn: string };

const NEW = '+ New step';

export function StepsTable({ told }: { told: Told }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(0);
  const [editing, setEditing] = useState<{ at: number; name: string; learn: string } | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const before = useRef<Element | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const state = told.session?.state;
  const steps = state?.steps ?? [];
  const approved = state?.phase === 'approved';

  useAsked('steps', () => {
    if (!state) return;
    before.current = document.activeElement;
    setOpen(true);
    setSaved(false);
    setChosen(Math.max(0, stepIndex(state.step, steps)));
  });
  // The table has the keyboard as it opens and when a row is left; the row being edited has it while it is edited.
  useLayoutEffect(() => {
    if (open && !editing) holder.current?.querySelector<HTMLElement>('.mg-table')?.focus();
  }, [open, Boolean(editing)]);
  useLayoutEffect(() => {
    if (editing) nameField.current?.focus();
  }, [editing?.at]);

  // The table's rows: the steps, then the New row.
  const listeners = useRef(new Set<() => void>());
  useEffect(() => listeners.current.forEach((one) => one()), [steps, state?.step, state?.phase]);
  const source = useMemo<TableSource>(
    () => ({
      fields: [
        { id: 'name', name: 'Step', width: 190 },
        { id: 'learn', name: 'What to learn there', width: 440 },
        { id: 'state', name: 'State', width: 96 },
      ],
      count: () => (now.current.length || 0) + 1,
      read: (from, to) => {
        const list = now.current;
        const at = stepIndex(where.current.step, list);
        const rows = [];
        for (let index = from; index < to; index++) {
          const one = list[index];
          rows.push(one ? { name: one.name, learn: one.learn, state: where.current.approved || index < at ? 'Done' : index === at ? 'Current' : 'To do' } : { name: NEW, learn: '', state: '' });
        }
        return rows;
      },
      listen: (heard) => {
        listeners.current.add(heard);
        return () => listeners.current.delete(heard);
      },
    }),
    [],
  );
  const now = useRef<Step[]>(steps);
  now.current = steps;
  const where = useRef({ step: state?.step ?? '', approved });
  where.current = { step: state?.step ?? '', approved };

  if (!open || !state) return null;

  const put = (next: Draft[], then?: number) =>
    send('/api/steps', { steps: next.map(({ id, name, learn }) => ({ id: id ?? '', name, learn })) }).then(
      () => {
        setError('');
        if (then !== undefined) setChosen(then);
      },
      (failed: Error) => setError(failed.message),
    );
  const move = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= steps.length || to >= steps.length) return;
    const next = [...steps];
    const [one] = next.splice(from, 1);
    next.splice(to, 0, one!);
    void put(next, to);
  };
  const remove = (at: number) => {
    const one = steps[at];
    if (!one) return;
    if (steps.length === 1) return setError('An interview keeps at least one step.');
    if (confirm(`Take the step "${one.name}" away from this interview?`)) void put(steps.filter((_, index) => index !== at), Math.min(at, steps.length - 2));
  };
  const edit = (at: number) => {
    if (approved) return setError('The spec is approved; the steps stay as they were.');
    const one = steps[at];
    setEditing(one ? { at, name: one.name, learn: one.learn } : { at: steps.length, name: '', learn: '' });
  };
  const keep = () => {
    if (!editing) return;
    const next: Draft[] = [...steps];
    const draft = { id: steps[editing.at]?.id, name: editing.name, learn: editing.learn };
    if (editing.at < steps.length) next[editing.at] = draft;
    else next.push(draft);
    void put(next, editing.at).then(() => setEditing(null));
  };
  const shut = () => {
    setOpen(false);
    setEditing(null);
    (before.current as HTMLElement | null)?.focus?.();
  };

  const onTableKeys = (event: KeyboardEvent) => {
    if (editing || (event.target as Element).tagName === 'INPUT' || (event.target as Element).tagName === 'TEXTAREA') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      return shut();
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      return edit(chosen);
    }
    if ((event.key === 'Delete' || event.key === 'Backspace') && chosen < steps.length) {
      event.preventDefault();
      remove(chosen);
    }
  };
  // Alt+↑/↓ moves the row chosen, heard before the table hears the arrow (which would choose another row first).
  const onMoveKeys = (event: KeyboardEvent) => {
    if (editing || !event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    event.stopPropagation();
    move(chosen, chosen + (event.key === 'ArrowUp' ? -1 : 1));
  };
  // Dragging a row onto another moves it there.
  const rowAt = (target: EventTarget | null) => {
    const row = (target as Element | null)?.closest?.('.mg-row');
    const index = Number(row?.id.split('-').pop());
    return Number.isInteger(index) ? index : -1;
  };
  const onPointerDown = (event: PointerEvent) => {
    const from = rowAt(event.target);
    if (event.button !== 0 || from < 0 || from >= steps.length || approved) return;
    const up = (lifted: PointerEvent) => {
      window.removeEventListener('pointerup', up);
      const to = rowAt(document.elementFromPoint(lifted.clientX, lifted.clientY));
      if (to >= 0) move(from, Math.min(to, steps.length - 1));
    };
    window.addEventListener('pointerup', up);
  };

  return (
    <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()}>
      <div class="steps-table" role="dialog" aria-modal="true" aria-label="The interview's steps" ref={holder} onKeyDown={onTableKeys}>
        <div class="sheet-head">
          <h2>The interview's steps</h2>
          <div class="steps-table-actions">
            <button
              class="mg-button quiet"
              title="New interviews start with these steps"
              onClick={() =>
                send('/api/steps/defaults', {}).then(
                  () => setSaved(true),
                  (failed: Error) => setError(failed.message),
                )
              }
            >
              {saved ? 'Saved as the defaults' : 'Make these the defaults'}
            </button>
            <button class="mg-button quiet" onClick={shut} aria-label="Close the steps">
              Close
            </button>
          </div>
        </div>
        <p class="steps-table-lede">
          Your agent goes through these in order, and learns at each what its sentence says. Add your own, rename, reorder or take one away: it is told at once. Enter edits a row,
          Alt+↑/↓ moves it, Delete takes it away.
        </p>
        <div class="steps-table-grid" onPointerDown={onPointerDown} onKeyDownCapture={onMoveKeys}>
          <TableView source={source} label="steps" chosen={chosen} onChoose={setChosen} />
        </div>
        {editing && (
          <form
            class="steps-edit"
            aria-label={editing.at < steps.length ? `Edit step ${editing.at + 1}` : 'A new step'}
            onSubmit={(event) => {
              event.preventDefault();
              keep();
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setEditing(null);
              }
            }}
          >
            <label>
              <span>Step</span>
              <input ref={nameField} class="field" value={editing.name} onInput={(event) => setEditing({ ...editing, name: (event.target as HTMLInputElement).value })} />
            </label>
            <label class="steps-edit-learn">
              <span>What to learn there</span>
              <input class="field" value={editing.learn} onInput={(event) => setEditing({ ...editing, learn: (event.target as HTMLInputElement).value })} />
            </label>
            <button class="mg-button primary" type="submit" disabled={!editing.name.trim()}>
              {editing.at < steps.length ? 'Keep' : 'Add'}
            </button>
          </form>
        )}
        {error && <p class="error steps-table-error">{error}</p>}
      </div>
    </div>
  );
}
