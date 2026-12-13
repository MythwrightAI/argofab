// The interview's slides beside the question open now (interview.tsx): what the person asked for, then each objective
// with the questions asked under it and their answers (choices and own words), what the person wrote to the agent and
// its replies, and the agent's notes. Every answer has Edit, what the person began with too: the change goes to the
// agent as an entry of its own, and what it said before stays beside it, struck through ("changed", or the agent's
// reason where it asked again). Quiet: the spec's type, space between sections.

import { useState } from 'preact/hooks';
import type { Entry, Folded, Question } from '../shared/session.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Told } from './live.ts';
import { send, upload } from './live.ts';
import { Card } from './interview.tsx';


/** Whether something asked or noted under `id` (an id its objective may have had before) belongs to `objective`. */
function under(state: Folded, objective: { id: string; name: string }, id: string): boolean {
  return id === objective.id || (state.aliases?.[id] ?? '') === objective.name.toLowerCase();
}

/** What was said in turn while each objective was current: the person's messages and the agent's replies. */
function talkUnder(state: Folded, entries: readonly Entry[]): Map<string, Entry[]> {
  const by = new Map<string, Entry[]>();
  let current = '';
  for (const entry of entries) {
    if (entry.kind === 'step') current = entry.step;
    else if (entry.kind === 'steps' && !entry.steps.some((one) => one.id === current)) current = entry.steps[0]?.id ?? '';
    else if ((entry.kind === 'message' || entry.kind === 'say') && !(entry.kind === 'say' && state.unsaid.includes(state.says.find((one) => one.seq === entry.seq)?.id ?? ''))) {
      by.set(current, [...(by.get(current) ?? []), entry]);
    }
  }
  return by;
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

/** Edit and its key's way in: Esc leaves an edit as it was, without leaving the interview so far. */
const cancelling = (cancel: () => void) => (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  cancel();
};

function Answered({ question }: { question: Question }) {
  const [changing, setChanging] = useState(false);
  const answer = question.answer;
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
  return (
    <div class="past-q" data-question={question.id}>
      <p class="past-question">{question.question}</p>
      {answer ? (
        <div class="past-answer">
          {said(answer)}
          <button class="link past-change" onClick={() => setChanging(true)} title="Edit this answer (E)">
            Edit
          </button>
        </div>
      ) : question.dropped ? (
        <p class="past-open">Dropped: {question.dropped}</p>
      ) : question.reasked ? (
        <p class="past-open">Asked again: {question.reasked}. It comes up in its turn.</p>
      ) : (
        <p class="past-open">Not answered yet.</p>
      )}
      <Earlier before={question.before ?? []} />
    </div>
  );
}

/** What the person began with, its Edit opening it in the same glass composer, and what it said before each change. */
function Began({ state }: { state: Folded }) {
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
    <div class="past-began" data-question="brief">
      {changing ? (
        <div class="past-editing glass" onKeyDown={cancelling(() => setChanging(false))}>
          <Composer label="What you want to build" initial={state.brief} rows={10} onSend={change} />
          {error && <p class="error">{error}</p>}
          <button type="button" class="link past-cancel" onClick={() => setChanging(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div class="past-answer">
          <p class="past-brief">{state.brief}</p>
          <button class="link past-change" onClick={() => setChanging(true)} title="Edit this answer (E)">
            Edit
          </button>
        </div>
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
 * One slide of the interview: "What you asked for" (`start`), or an objective with the questions asked under it and
 * their answers (each with Edit), what was said while it was current, and the agent's notes. One not reached yet shows
 * its name, what it is to learn and To do. On the current objective's slide (`home`), its answered questions alone,
 * above the question open now.
 */
export function SlideOf({ told, id, home = false }: { told: Told; id: string; home?: boolean }) {
  const session = told.session!;
  const state = session.state;
  const agent = told.agent?.name ?? 'Your agent';
  const talk = talkUnder(state, session.entries);
  const talked = (entries: Entry[] | undefined) =>
    (entries ?? []).map((one) =>
      one.kind === 'say' ? (
        <p key={one.seq} class="past-talk agent">
          <span class="remark-who">{agent}</span>
          {one.text}
        </p>
      ) : one.kind === 'message' ? (
        <p key={one.seq} class="past-talk person">
          <span class="remark-who">You wrote</span>
          {one.text}
        </p>
      ) : null,
    );
  if (id === 'start') {
    return (
      <div class="past">
        <h2 class="past-name">What you asked for</h2>
        <Began state={state} />
        {talked(talk.get(''))}
      </div>
    );
  }
  const objective = (state.steps ?? []).find((one) => one.id === id);
  if (!objective) return null;
  const questions = state.questions.filter((one) => under(state, objective, one.step) && one.id !== state.open?.id && !state.queue.includes(one.id));
  if (home) {
    return questions.length ? (
      <div class="past slide-earlier" data-objective={objective.id}>
        {questions.map((one) => (
          <Answered key={one.id} question={one} />
        ))}
      </div>
    ) : null;
  }
  const notes = state.notes.filter((one) => under(state, objective, one.step));
  const reopened = (state.reopened ?? []).includes(objective.id) && state.phase !== 'approved';
  const where = reopened ? 'Reopened' : objective.id === state.step && state.phase !== 'approved' ? 'Current' : state.phase === 'approved' || (state.done ?? []).includes(objective.id) ? 'Done' : 'To do';
  return (
    <div class="past" data-objective={objective.id}>
      <div class="past-head">
        <h2 class="past-name">{objective.name}</h2>
        <span class={`past-where is-${where.replace(' ', '-').toLowerCase()}`}>{where}</span>
      </div>
      {objective.learn && <p class="past-learn">{objective.learn}</p>}
      {questions.map((one) => (
        <Answered key={one.id} question={one} />
      ))}
      {talked(talk.get(objective.id))}
      {notes.length > 0 && (
        <ul class="past-notes" aria-label={`What ${agent} noted`}>
          {notes.map((one) => (
            <li key={one.id}>{one.text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
