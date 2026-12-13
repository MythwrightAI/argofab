// The interview's steps as a vertical bar down the left of the Spec and the Interview: numbered, ticked when done,
// the step the interview is at marked, and in the spec the section in view marked as it scrolls. A step jumps to what
// it fed: its section of the spec, or where it began in what was said. One with a question asked again is marked
// reopened. With the keyboard, up and down move through the
// steps and Enter jumps. On a phone it folds into one "Step 3 of 7" control. It is a compact view of the session's
// Steps table (stepstable.tsx), which opens from it with "Edit steps".
//
// The lines stand in groups (shared/groups.ts), each under a heading with a twist and how far it has come ("7 of 7"):
// Initial setup (the initial instructions, the agent's objectives, Edit objectives) and Build setup (those every
// interview ends with). A heading folds and unfolds its group (a click, or ← and → on it, as moon glass's outline's
// twist does, with its keys from `src/core/tree.ts`); a folded heading is marked while the slide in view is inside
// it. At approval Initial setup folds itself once; after that each stays as the person leaves it, kept per session.

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Folded } from '../shared/session.ts';
import { DEFAULT_STEPS, stepIndex } from '../shared/steps.ts';
import { countOf, groupsOf, SETUP_GROUP } from '../shared/groups.ts';
import { linesOf, treeKey } from '../../moonglass/src/core/tree.ts';
import { ask } from './keys.tsx';

/** Told when a session's folds change, so every bar drawing that session (the interview's, the spec's) shows them. */
const foldsHeard = new Set<() => void>();

/** The groups folded in a session, kept in this browser; and whether Initial setup has folded itself at approval. */
function useFolds(session: string, approved: boolean): [ReadonlySet<string>, (group: string, folded: boolean) => void] {
  const key = `panel.folds.${session}`;
  const read = (): { folded: string[]; auto: boolean } => {
    try {
      const kept = JSON.parse(localStorage.getItem(key) ?? '') as { folded?: unknown; auto?: unknown };
      return { folded: Array.isArray(kept.folded) ? kept.folded.map(String) : [], auto: kept.auto === true };
    } catch {
      return { folded: [], auto: false };
    }
  };
  const [, again] = useState(0);
  useEffect(() => {
    const heard = () => again((n) => n + 1);
    foldsHeard.add(heard);
    return () => void foldsHeard.delete(heard);
  }, []);
  const keep = (next: { folded: string[]; auto: boolean }) => {
    localStorage.setItem(key, JSON.stringify(next));
    foldsHeard.forEach((one) => one());
  };
  // Approved: Initial setup folds itself, once; unfolded again by the person, it stays open.
  useEffect(() => {
    const now = read();
    if (approved && !now.auto) keep({ folded: [...new Set([...now.folded, SETUP_GROUP])], auto: true });
  }, [approved, key]);
  const fold = (group: string, folded: boolean) => {
    const now = read();
    keep({ ...now, folded: folded ? [...new Set([...now.folded, group])] : now.folded.filter((one) => one !== group) });
  };
  return [new Set(read().folded), fold];
}

export function StepRail({ state, viewing, jump, label, start = false, head, foot, session = '', held = false }: { state: Folded; viewing?: string | null; jump: (step: string) => void; label: string; start?: boolean; head?: ComponentChildren; foot?: ComponentChildren; session?: string; held?: boolean }) {
  const list = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const finished = state.phase === 'approved';
  const [folded, fold] = useFolds(session, finished);
  // The drawer that holds the bar (folded) gives the keyboard to the one in view as it opens (`data-autofocus`), and
  // the keyboard follows the slide in view: an objective clicked keeps the keyboard, and moving on by the keys would
  // leave its focus pane lit beside the new one's; it goes to the one in view instead, so one is ever highlighted.
  useEffect(() => {
    const had = document.activeElement;
    if (!viewing || !bar.current || !(had instanceof HTMLElement) || !bar.current.contains(had) || had.dataset.step === undefined || had.dataset.step === viewing) return;
    bar.current.querySelector<HTMLElement>(`[data-step="${CSS.escape(viewing)}"]`)?.focus({ preventScroll: true });
  }, [viewing]);
  // Objectives there as the bar first drew stand still; one added after (the agent's revision, or the person's) comes
  // in quietly where it belongs. One taken away simply leaves.
  const first = useRef<Set<string> | null>(null);
  // The first list the bar shows is its start, even where it came after the bar mounted with none.
  if (!first.current || (first.current.size === 0 && state.steps?.length)) first.current = new Set((state.steps ?? []).map((one) => one.id));
  // A server from before steps were the person's sends none: the defaults stand in.
  const steps = state.steps ?? DEFAULT_STEPS;
  const at = stepIndex(state.step, steps);
  // No objectives yet (before the person's first answer, until the agent proposes some): the column's head and foot
  // alone, where it has them; else no bar.
  if (!steps.length) {
    return head || foot ? (
      <nav class="steprail" aria-label={label}>
        {head}
        {foot}
      </nav>
    ) : null;
  }
  // In the interview, the bar says which slide is in view: the objective it belongs to, or "Initial instructions" above
  // them (`start`).
  const seen = viewing;
  const groups = groupsOf(steps, start && state.brief !== null);
  // Approved, the interview's own objectives are done; those it ends with (fixed) go on from there. The initial
  // instructions are done once said (not while they wait for the agent).
  const isDone = (line: string) => {
    if (line === 'start') return state.brief !== null && !held;
    const index = steps.findIndex((one) => one.id === line);
    const step = steps[index];
    if (!step) return false;
    return (finished && !step.fixed) || (index !== at && (state.done ?? []).includes(step.id));
  };
  // The lines as moon glass's tree sees them, for its keys: each group a branch, open unless folded.
  const tree = groups.map((group) => ({ id: `group:${group.id}`, name: group.name, children: group.lines.map((line) => ({ id: line, name: line })) }));
  const open = new Set(groups.filter((group) => !folded.has(group.id)).map((group) => `group:${group.id}`));
  const lines = linesOf(tree, open);
  const focusLine = (id: string) => list.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(id)}"]`)?.focus();
  const onKeyDown = (event: KeyboardEvent) => {
    const here = (document.activeElement as HTMLElement | null)?.dataset.line;
    if (!here || !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    // ← and → fold and unfold a group on its heading; on a line they go on moving the slides, as they always have.
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !here.startsWith('group:')) return;
    const move = treeKey(lines, here, event.key);
    event.preventDefault();
    event.stopPropagation();
    if (!move) return;
    if ('focus' in move) focusLine(move.focus);
    else if ('toggle' in move) fold(move.toggle.replace(/^group:/, ''), !move.to);
  };
  // One stop in the Tab order: the line in view where it shows, else its folded group's heading, else the line the
  // interview is at, else the first.
  const want = seen ?? state.step;
  const stop = lines.find((line) => line.node.id === want)?.node.id ?? `group:${groups.find((group) => group.lines.includes(want))?.id ?? groups[0]?.id}`;
  const item = (line: string) => {
    if (line === 'start') {
      const done = isDone('start');
      return (
        <li key="start" class={`steprail-start-line ${done ? 'is-done' : ''} ${seen === 'start' ? 'is-viewing' : ''}`}>
          <button type="button" class={`steprail-start ${seen === 'start' ? 'is-viewing' : ''}`} aria-current={seen === 'start' ? 'true' : undefined} data-step="start" data-line="start" tabIndex={stop === 'start' ? 0 : -1} data-autofocus={seen === 'start' ? '' : undefined} onClick={() => jump('start')}>
            <span class="steprail-mark" aria-hidden="true">
              {done ? '✓' : ''}
            </span>
            <span class="steprail-name">Initial instructions</span>
            {done && <span class="visually-hidden">, sent</span>}
          </button>
        </li>
      );
    }
    if (line === 'edit') {
      return (
        <li key="edit" class="steprail-edit-line">
          <button type="button" class="steprail-edit mg-button quiet" data-line="edit" tabIndex={stop === 'edit' ? 0 : -1} onClick={() => ask('steps')} aria-label="Edit the objectives" aria-keyshortcuts="T">
            Edit objectives
          </button>
        </li>
      );
    }
    const stepAt = steps.findIndex((one) => one.id === line);
    const step = steps[stepAt]!;
    const over = finished && !step.fixed;
    const done = isDone(line);
    // Reopened: a question under it asked again after the person changed an earlier answer.
    const reopened = !over && (state.reopened ?? []).includes(step.id);
    // The objectives every interview ends with: dim until the spec is approved.
    const later = step.fixed && !finished;
    return (
      <li key={step.id} class={`${done ? 'is-done' : ''} ${reopened ? 'is-reopened' : ''} ${stepAt === at && !over ? 'is-now' : ''} ${seen === step.id ? 'is-viewing' : ''} ${first.current!.has(step.id) ? '' : 'is-new'} ${step.fixed ? 'is-fixed' : ''} ${later ? 'is-later' : ''}`}>
        <button type="button" tabIndex={stop === step.id ? 0 : -1} aria-current={stepAt === at ? 'step' : undefined} data-step={step.id} data-line={step.id} data-autofocus={seen === step.id ? '' : undefined} onClick={() => jump(step.id)}>
          <span class="steprail-mark" aria-hidden="true">
            {done ? '✓' : stepAt + 1}
          </span>
          <span class="steprail-name">{step.name}</span>
          {reopened && <span class="steprail-reopened">reopened</span>}
          {done && <span class="visually-hidden">, done</span>}
          {stepAt === at && !over && <span class="visually-hidden">, where the interview is</span>}
          {later && <span class="visually-hidden">, once the spec is approved</span>}
        </button>
      </li>
    );
  };
  return (
    <nav class="steprail" aria-label={label} ref={bar}>
      {head}
      <div class="steprail-groups" ref={list} onKeyDown={onKeyDown}>
        {groups.map((group) => {
          const shut = folded.has(group.id);
          const count = countOf(group, isDone);
          // The slide in view: the one gone to, else where the interview stands.
          const inside = group.lines.includes(seen ?? state.step);
          return (
            <div key={group.id} class={`steprail-group steprail-group-${group.id} ${shut ? 'is-folded' : ''}`} role="group" aria-labelledby={`steprail-group-${group.id}`}>
              <button type="button" id={`steprail-group-${group.id}`} class={`steprail-group-head ${shut && inside ? 'has-viewing' : ''}`} data-line={`group:${group.id}`} tabIndex={stop === `group:${group.id}` ? 0 : -1} aria-expanded={!shut} onClick={() => fold(group.id, !shut)}>
                <span class={`steprail-twist ${shut ? '' : 'is-open'}`} aria-hidden="true" />
                <span class="steprail-group-name">{group.name}</span>
                <span class="steprail-count">
                  {count.done} of {count.of}
                </span>
                {shut && inside && <span class="visually-hidden">, the slide in view is in it</span>}
              </button>
              {!shut && <ol class="steprail-list">{group.lines.map(item)}</ol>}
            </div>
          );
        })}
      </div>
      <label class="steprail-compact">
        <span>
          Objective {Math.min(at + 1, steps.length)} of {steps.length}
        </span>
        <select value={viewing ?? state.step} onChange={(event) => jump((event.target as HTMLSelectElement).value)} aria-label={`${label}: jump to a step`}>
          {steps.map((step, index) => (
            <option key={step.id} value={step.id}>
              {index + 1}. {step.name}
              {(finished && !step.fixed) || (index !== at && (state.done ?? []).includes(step.id)) ? ' ✓' : ''}
            </option>
          ))}
        </select>
        <button type="button" class="mg-button quiet" onClick={() => ask('steps')}>
          Edit
        </button>
      </label>
      {foot}
    </nav>
  );
}
