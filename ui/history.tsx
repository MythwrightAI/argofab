// The interview's slides beside the question open now (interview.tsx), each drawn as its screen looked when it was
// asked: the initial instructions as the front screen had them, each past question as its question screen (the
// question, its choices with the chosen ones selected, the person's own words in the glass field, its visual), and an
// objective with no question yet as its name and what it is to learn. Read only, with one quiet Edit that makes it live
// in place: the change goes to the agent as an entry of its own, and what it said before stays beneath it, struck
// through ("changed", or the agent's reason where it asked again). The agent's notes are its own, not shown here.

import { useState } from 'preact/hooks';
import type { Folded, Question } from '../shared/session.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Told } from './live.ts';
import { send, upload } from './live.ts';
import { frontLine } from './look.ts';
import { Card, useCutTips, Visuals } from './interview.tsx';
import { FitText } from '../../moonglass/src/preact/index.ts';

/** Whether something asked under `id` (an id its objective may have had before) belongs to `objective`. */
export function under(state: Folded, objective: { id: string; name: string }, id: string): boolean {
  return id === objective.id || (state.aliases?.[id] ?? '') === objective.name.toLowerCase();
}

/** An answer as it reads in a line: its choices and words, or that it was skipped. */
function said(answer: { chosen: string[]; text: string; skipped: boolean }) {
  if (answer.skipped) return <span class="past-skipped">Skipped</span>;
  return (
    <>
      {answer.chosen.length > 0 && <span class="past-chosen">{answer.chosen.join(', ')}</span>}
      {answer.text && <span class="past-words">{answer.text}</span>}
    </>
  );
}

/** What an answer said before each change, struck through, with why: changed by the person, or asked again. */
function Earlier({ before }: { before: NonNullable<Question['before']> }) {
  if (!before.length) return null;
  return (
    <ul class="past-before" aria-label="Earlier answers">
      {before.map((one) => (
        <li key={one.seq} class={`past-was by-${one.by}`}>
          <s class="past-was-said">{said(one)}</s>
          <span class="past-was-why">{one.by === 'agent' ? `asked again: ${one.why}` : 'changed'}</span>
        </li>
      ))}
    </ul>
  );
}

/** Edit and its key's way in: Esc leaves an edit as it was, without leaving the slide. */
const cancelling = (cancel: () => void) => (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  cancel();
};

/** The person's words as the glass field showed them, read only. */
function Field({ text, empty }: { text: string; empty: string }) {
  return (
    <div class="glass past-field mg-composer" data-look="glass">
      <div class="mg-composer-row">
        <span class={`past-field-text ${text ? '' : 'is-empty'}`}>{text || empty}</span>
      </div>
    </div>
  );
}

/** A past question, as its question screen looked, read only; Edit makes it live in place. */
function PastQuestion({ question }: { question: Question }) {
  const [changing, setChanging] = useState(false);
  const answer = question.answer;
  const shows = question.shows ?? [];
  const all = [...new Set([question.show, ...shows].filter((one): one is string => Boolean(one)))];
  const list = useCutTips(all.length > 0 && !changing, question.options);
  if (changing && answer) {
    return (
      <div class="past-editing" onKeyDown={cancelling(() => setChanging(false))}>
        <Card question={question} revising={{ chosen: answer.chosen, text: answer.text, done: () => setChanging(false) }} />
        <button type="button" class="link past-cancel" onClick={() => setChanging(false)}>
          Cancel
        </button>
      </div>
    );
  }
  const chosen = answer?.chosen ?? [];
  const showing = chosen.map((one) => shows[question.options.indexOf(one)]).filter(Boolean).at(-1) ?? question.show ?? null;
  // Beside a preview, one column, each choice on a line (interview.tsx's useCutTips).
  const columns = all.length || question.options.length <= 4 ? 1 : question.options.length <= 8 ? 2 : 3;
  const options = question.options.length > 0 && (
    <div ref={list} class={`options cols-${columns} is-past`} role="list" aria-label="Its choices">
      {question.options.map((option, at) => (
        <div key={option} class="option" role="listitem" aria-checked={chosen.includes(option)} data-chosen={chosen.includes(option) ? 'true' : undefined}>
          <span class="option-key" aria-hidden="true">
            {chosen.includes(option) ? '✓' : at < 9 ? at + 1 : at === 9 ? '0' : ''}
          </span>
          <span class="option-text">{option}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div class="card-choices past-card" data-question={question.id}>
      <FitText as="h2" class="card-question">
        {question.question}
      </FitText>
      {question.why && <p class="card-why">{question.why}</p>}
      {all.length > 0 ? (
        <div class="q-shows">
          <Visuals showing={showing} all={all} />
          {options}
        </div>
      ) : (
        options
      )}
      {answer ? (
        // The person's own words, where they wrote any: no empty field where they only chose.
        answer.skipped ? (
          <p class="past-open">Skipped</p>
        ) : (
          answer.text && <Field text={answer.text} empty="" />
        )
      ) : question.dropped ? (
        <p class="past-open">Dropped: {question.dropped}</p>
      ) : (
        <p class="past-open">Asked again: {question.reasked}. It comes up in its turn.</p>
      )}
      {answer && (
        <button type="button" class="past-change" onClick={() => setChanging(true)} data-tip="Edit this answer" data-tip-key="E">
          Edit
        </button>
      )}
      <Earlier before={question.before ?? []} />
    </div>
  );
}

/** The initial instructions, as the front screen had them: its line and the glass field with what was written. */
function Began({ state, line }: { state: Folded; line: string }) {
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState('');
  if (state.brief === null) return null;
  const change = async ({ text, files }: Sent): Promise<boolean> => {
    try {
      const ids = await Promise.all(files.map(upload));
      await send('/api/rebrief', { text, files: ids });
      setError('');
      setChanging(false);
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      return false;
    }
  };
  const before = state.briefBefore ?? [];
  return (
    <div class="card-choices past-card past-began" data-question="brief">
      <h2 class="card-question">{line}</h2>
      {changing ? (
        <div class="past-editing glass" onKeyDown={cancelling(() => setChanging(false))}>
          <Composer look="glass" label="What you want to build" initial={state.brief} rows={10} onSend={change} />
          {error && <p class="error">{error}</p>}
          <button type="button" class="link past-cancel" onClick={() => setChanging(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <>
          <Field text={state.brief} empty="" />
          <button type="button" class="past-change" onClick={() => setChanging(true)} data-tip="Edit this answer" data-tip-key="E">
            Edit
          </button>
        </>
      )}
      {before.length > 0 && (
        <ul class="past-before" aria-label="What it said before">
          {before.map((one) => (
            <li key={one.seq} class="past-was by-person">
              <s class="past-was-said">{one.text}</s>
              <span class="past-was-why">changed</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * One slide: the initial instructions (`start`), a past question (`q-<id>`), or an objective with no question asked
 * under it (its name, what it is to learn, To do or Done). Home (interview.tsx) shows the question open now.
 */
export function SlideOf({ told, id }: { told: Told; id: string }) {
  const state = told.session!.state;
  if (id === 'start') return <Began state={state} line={frontLine()} />;
  if (id.startsWith('q-')) {
    const question = state.questions.find((one) => one.id === id.slice(2));
    return question ? <PastQuestion question={question} /> : null;
  }
  const objective = (state.steps ?? []).find((one) => one.id === id);
  if (!objective) return null;
  const reopened = (state.reopened ?? []).includes(objective.id) && state.phase !== 'approved';
  const where = reopened ? 'Reopened' : objective.id === state.step && state.phase !== 'approved' ? 'Current' : state.phase === 'approved' || (state.done ?? []).includes(objective.id) ? 'Done' : 'To do';
  return (
    <div class="past past-objective" data-objective={objective.id}>
      <h2 class="card-question">{objective.name}</h2>
      {objective.learn && <p class="card-why">{objective.learn}</p>}
      <p class={`past-where is-${where.replace(' ', '-').toLowerCase()}`}>{where}</p>
    </div>
  );
}
