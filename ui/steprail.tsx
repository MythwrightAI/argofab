// The interview's steps as a vertical bar down the left of the Spec and the Interview: numbered, ticked when done,
// the step the interview is at marked, and in the spec the section in view marked as it scrolls. A step jumps to what
// it fed: its section of the spec, or where it began in what was said. One with a question asked again is marked
// reopened. With the keyboard, up and down move through the
// steps and Enter jumps. On a phone it folds into one "Step 3 of 7" control. It is a compact view of the session's
// Steps table (stepstable.tsx), which opens from it with "Edit steps".

import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Folded } from '../shared/session.ts';
import { DEFAULT_STEPS, stepIndex } from '../shared/steps.ts';
import { ask } from './keys.tsx';

export function StepRail({ state, viewing, jump, label, start = false, head, foot }: { state: Folded; viewing?: string | null; jump: (step: string) => void; label: string; start?: boolean; head?: ComponentChildren; foot?: ComponentChildren }) {
  const list = useRef<HTMLOListElement>(null);
  const bar = useRef<HTMLElement>(null);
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
  const finished = state.phase === 'approved';
  const focusAt = (index: number) => list.current?.querySelectorAll<HTMLButtonElement>('button')[index]?.focus();
  const onKeyDown = (event: KeyboardEvent) => {
    const buttons = [...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const here = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (here < 0) return;
    const to = { ArrowDown: here + 1, ArrowUp: here - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    focusAt(Math.max(0, Math.min(buttons.length - 1, to)));
  };
  // In the interview, the bar says which slide is in view: the objective it belongs to, or "Initial instructions" above
  // them (`start`).
  const seen = viewing;
  // One stop in the Tab order: the step being viewed, else the one the interview is at.
  const stop = Math.max(0, seen && seen !== 'start' ? stepIndex(seen, steps) : at);
  return (
    <nav class="steprail" aria-label={label} ref={bar}>
      {head}
      {start && state.brief !== null && (
        <button type="button" class={`steprail-start ${viewing === 'start' ? 'is-viewing' : ''}`} aria-current={viewing === 'start' ? 'true' : undefined} data-step="start" data-autofocus={viewing === 'start' ? '' : undefined} onClick={() => jump('start')}>
          Initial instructions
        </button>
      )}
      <ol class="steprail-list" ref={list} onKeyDown={onKeyDown}>
        {steps.map((step, index) => {
          // Approved, the interview's own objectives are done; those it ends with (fixed) go on from there.
          const over = finished && !step.fixed;
          const done = over || (index !== at && (state.done ?? []).includes(step.id));
          // Reopened: a question under it asked again after the person changed an earlier answer.
          const reopened = !over && (state.reopened ?? []).includes(step.id);
          // The objectives every interview ends with: under a thin rule, dim until the spec is approved.
          const later = step.fixed && !finished;
          const ruled = step.fixed && !steps[index - 1]?.fixed;
          return (
            <li key={step.id} class={`${done ? 'is-done' : ''} ${reopened ? 'is-reopened' : ''} ${index === at && !over ? 'is-now' : ''} ${seen === step.id ? 'is-viewing' : ''} ${first.current!.has(step.id) ? '' : 'is-new'} ${step.fixed ? 'is-fixed' : ''} ${later ? 'is-later' : ''} ${ruled ? 'is-ruled' : ''}`}>
              <button type="button" tabIndex={index === stop ? 0 : -1} aria-current={index === at ? 'step' : undefined} data-step={step.id} data-autofocus={seen === step.id ? '' : undefined} onClick={() => jump(step.id)}>
                <span class="steprail-mark" aria-hidden="true">
                  {done ? '✓' : index + 1}
                </span>
                <span class="steprail-name">{step.name}</span>
                {reopened && <span class="steprail-reopened">reopened</span>}
                {done && <span class="visually-hidden">, done</span>}
                {index === at && !over && <span class="visually-hidden">, where the interview is</span>}
                {later && <span class="visually-hidden">, once the spec is approved</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" class="steprail-edit mg-button quiet" onClick={() => ask('steps')} aria-label="Edit the objectives" aria-keyshortcuts="T">
        Edit objectives
      </button>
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
