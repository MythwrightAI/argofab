// The interview's objectives as a table the person edits (decisions 0017, 0018), drawn with moon glass's windowed
// table, which edits in place as Mythwright's tables do: the order (its # column), the objective, what to learn or do
// there, and where the interview stands. Enter (or typing) edits the cell chosen, Enter saves and goes down, Tab saves
// and goes right, Esc leaves it; the "New objective" row at the foot is filled in a cell at a time and added with
// Enter; Alt+↑/↓ or dragging a row moves it, Delete takes it away. Each change is sent at once, and the agent is told;
// the panel's server answers it, and a no is shown with its sentence under the table.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Answer, TableSource } from '../../moonglass/src/core/windowed.ts';
import { TableView } from '../../moonglass/src/preact/index.ts';
import type { Step } from '../shared/steps.ts';
import { stepIndex } from '../shared/steps.ts';
import { useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send } from './live.ts';

type Draft = { id?: string; name: string; learn: string };

const APPROVED = 'The spec is approved; the objectives stay as they were.';

export function StepsTable({ told }: { told: Told }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(0);
  const [error, setError] = useState('');
  const before = useRef<Element | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const state = told.session?.state;
  const steps = state?.steps ?? [];
  const approved = state?.phase === 'approved';

  useAsked('steps', () => {
    if (!state || !state.steps.length) return;
    before.current = document.activeElement;
    setOpen(true);
    setChosen(Math.max(0, stepIndex(state.step, steps)));
  });
  // The table has the keyboard as it opens.
  useLayoutEffect(() => {
    if (open) holder.current?.querySelector<HTMLElement>('.mg-table')?.focus();
  }, [open]);

  const now = useRef<Step[]>(steps);
  now.current = steps;
  const where = useRef({ step: state?.step ?? '', approved, done: state?.done ?? [] });
  where.current = { step: state?.step ?? '', approved, done: state?.done ?? [] };

  /** Sends the objectives as they are to be; the server's no, as its sentence. */
  const put = (next: Draft[]): Promise<Answer> =>
    send('/api/steps', { steps: next.map(({ id, name, learn }) => ({ id: id ?? '', name, learn })) }).then(
      () => setError(''),
      (failed: Error) => failed.message || 'The objectives were not kept; try again.',
    );

  // The table's rows: the steps, then the New row the table draws. A cell changed or a row added is asked of the
  // server; the table shows what it says.
  const listeners = useRef(new Set<() => void>());
  useEffect(() => listeners.current.forEach((one) => one()), [steps, state?.step, state?.phase, (state?.done ?? []).join(',')]);
  const source = useMemo<TableSource>(
    () => ({
      stands: () => 'here',
      fields: [
        { id: 'name', name: 'Objective', width: 210, editable: true },
        { id: 'learn', name: 'What to learn or do', width: 420, editable: true },
        { id: 'state', name: 'State', width: 96 },
      ],
      adding: 'New objective',
      count: () => now.current.length,
      read: (from, to) => {
        const list = now.current;
        const at = stepIndex(where.current.step, list);
        return list.slice(from, to).map((one, offset) => ({
          name: one.name,
          learn: one.learn,
          state: from + offset === at && !where.current.approved ? 'Current' : where.current.approved || where.current.done.includes(one.id) ? 'Done' : 'To do',
        }));
      },
      listen: (heard) => {
        listeners.current.add(heard);
        return () => listeners.current.delete(heard);
      },
      change: (index, field, value) => {
        if (where.current.approved) return APPROVED;
        const list = now.current;
        const one = list[index];
        if (!one) return 'That objective is gone.';
        const written = String(value ?? '');
        if (field === 'name' && !written.trim()) return 'An objective needs a name.';
        return put(list.map((step, at) => (at === index ? { ...step, [field]: written } : step)));
      },
      add: (row) => {
        if (where.current.approved) return APPROVED;
        const name = String(row.name ?? '').trim();
        if (!name) return 'An objective needs a name: write it first.';
        return put([...now.current, { name, learn: String(row.learn ?? '') }]);
      },
    }),
    [],
  );

  if (!open || !state) return null;

  const move = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= steps.length || to >= steps.length) return;
    const next = [...steps];
    const [one] = next.splice(from, 1);
    next.splice(to, 0, one!);
    // The choice goes with the row at once, before the server answers (its new state may come first): a key pressed
    // next acts on the row moved. A no puts it back.
    setChosen(to);
    void put(next).then((no) => {
      if (typeof no === 'string') {
        setError(no);
        setChosen(from);
      }
    });
  };
  const remove = (at: number) => {
    const one = steps[at];
    if (!one) return;
    if (steps.length === 1) return setError('An interview keeps at least one objective.');
    if (confirm(`Take the objective "${one.name}" away from this interview?`)) void put(steps.filter((_, index) => index !== at)).then((no) => (typeof no === 'string' ? setError(no) : setChosen(Math.min(at, steps.length - 2))));
  };
  const shut = () => {
    setOpen(false);
    (before.current as HTMLElement | null)?.focus?.();
  };

  // What the table leaves: Esc closes the dialog, Delete takes the row away. A cell being edited hears its own keys.
  const onTableKeys = (event: KeyboardEvent) => {
    if (event.defaultPrevented || (event.target as Element).matches('input, textarea, select')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      return shut();
    }
    if ((event.key === 'Delete' || event.key === 'Backspace') && chosen < steps.length) {
      event.preventDefault();
      remove(chosen);
    }
  };
  // Alt+↑/↓ moves the row chosen, heard before the table hears the arrow (which would choose another row first).
  const onMoveKeys = (event: KeyboardEvent) => {
    if ((event.target as Element).matches('input, textarea, select') || !event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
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
      if (to >= 0 && to !== from) move(from, Math.min(to, steps.length - 1));
    };
    window.addEventListener('pointerup', up);
  };

  return (
    <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()}>
      <div class="steps-table" role="dialog" aria-modal="true" aria-label="Objectives" ref={holder} onKeyDown={onTableKeys}>
        <div class="sheet-head">
          <h2>Objectives</h2>
          <div class="steps-table-actions">
            <button class="mg-button quiet" onClick={shut} aria-label="Close the objectives">
              Close
            </button>
          </div>
        </div>
        <p class="steps-table-lede">
          Your agent proposed these from what you asked for, and works through them in order. Add your own, rename, reorder or take one away: it is told at once. Enter or
          typing edits a cell, Enter keeps it, Tab goes across; Alt+↑/↓ moves a row, Delete takes it away.
        </p>
        <div class="steps-table-grid" onPointerDown={onPointerDown} onKeyDownCapture={onMoveKeys}>
          <TableView source={source} label="steps" chosen={chosen} onChoose={setChosen} />
        </div>
        {error && <p class="error steps-table-error">{error}</p>}
      </div>
    </div>
  );
}
