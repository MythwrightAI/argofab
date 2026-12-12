// The interview's steps as a vertical bar down the left of the Spec and the Interview: numbered, ticked when done,
// the step the interview is at marked, and in the spec the section in view marked as it scrolls. A step jumps to what
// it fed: its section of the spec, or where it began in what was said. With the keyboard, up and down move through the
// steps and Enter jumps. On a phone it folds into one "Step 3 of 7" control.

import { useRef } from 'preact/hooks';
import type { Folded } from '../shared/session.ts';
import { stepIndex, STEPS } from '../shared/steps.ts';

export function StepRail({ state, viewing, jump, label }: { state: Folded; viewing?: string | null; jump: (step: string) => void; label: string }) {
  const list = useRef<HTMLOListElement>(null);
  const at = stepIndex(state.step);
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
  // One stop in the Tab order: the step being viewed, else the one the interview is at.
  const stop = Math.max(0, viewing ? stepIndex(viewing) : at);
  return (
    <nav class="steprail" aria-label={label}>
      <ol class="steprail-list" ref={list} onKeyDown={onKeyDown}>
        {STEPS.map((step, index) => {
          const done = finished || index < at;
          return (
            <li key={step.id} class={`${done ? 'is-done' : ''} ${index === at && !finished ? 'is-now' : ''} ${viewing === step.id ? 'is-viewing' : ''}`}>
              <button type="button" tabIndex={index === stop ? 0 : -1} aria-current={index === at ? 'step' : undefined} data-step={step.id} onClick={() => jump(step.id)}>
                <span class="steprail-mark" aria-hidden="true">
                  {done ? '✓' : index + 1}
                </span>
                <span class="steprail-name">{step.name}</span>
                {done && <span class="visually-hidden">, done</span>}
                {index === at && !finished && <span class="visually-hidden">, where the interview is</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <label class="steprail-compact">
        <span>
          Step {Math.min(at + 1, STEPS.length)} of {STEPS.length}
        </span>
        <select value={viewing ?? state.step} onChange={(event) => jump((event.target as HTMLSelectElement).value)} aria-label={`${label}: jump to a step`}>
          {STEPS.map((step, index) => (
            <option key={step.id} value={step.id}>
              {index + 1}. {step.name}
              {finished || index < at ? ' ✓' : ''}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );
}
