// The whole interview, read first: what the person asked for, then each objective in order as a section, with the
// questions asked under it and their answers (choices and own words), what the person wrote to the agent and its
// replies, and the agent's notes. The objectives bar scrolls to a section; an answer may be changed in place, and goes
// to the agent as a changed answer. Quiet: the spec's type, space between sections, no lines.

import { useState } from 'preact/hooks';
import type { Entry, Folded, Question } from '../shared/session.ts';
import type { Told } from './live.ts';
import { Card } from './interview.tsx';

const said = (answer: NonNullable<Question['answer']>) => ({ chosen: answer.chosen.join(', '), text: answer.text, skipped: answer.skipped });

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

function Answered({ question, agent }: { question: Question; agent: string }) {
  const [changing, setChanging] = useState(false);
  const answer = question.answer;
  if (changing && answer) return <Card question={question} revising={{ chosen: answer.chosen, text: answer.text, done: () => setChanging(false) }} />;
  void agent;
  return (
    <div class="past-q" data-question={question.id}>
      <p class="past-question">{question.question}</p>
      {answer ? (
        <div class="past-answer">
          {answer.skipped && <span class="past-skipped">Skipped</span>}
          {said(answer).chosen && <span class="past-chosen">{said(answer).chosen}</span>}
          {answer.text && <span class="past-words">{answer.text}</span>}
          <button class="link past-change" onClick={() => setChanging(true)}>
            Change this answer
          </button>
        </div>
      ) : (
        <p class="past-open">Not answered yet.</p>
      )}
    </div>
  );
}

export function History({ told }: { told: Told }) {
  const session = told.session!;
  const state = session.state;
  const agent = told.agent?.name ?? 'Your agent';
  const talk = talkUnder(state, session.entries);
  const steps = state.steps ?? [];
  if (!state.brief && !state.questions.length && !steps.length) return null;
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
  return (
    <div class="whole" aria-label="The interview so far">
      {(state.brief || talk.get('')) && (
        <section class="past" id="obj-start">
          <h2 class="past-name">What you asked for</h2>
          {state.brief && <p class="past-brief">{state.brief}</p>}
          {talked(talk.get(''))}
        </section>
      )}
      {steps.map((objective) => {
        const questions = state.questions.filter((one) => under(state, objective, one.step) && one.id !== state.open?.id);
        const notes = state.notes.filter((one) => under(state, objective, one.step));
        const where = objective.id === state.step && state.phase !== 'approved' ? 'Current' : state.phase === 'approved' || (state.done ?? []).includes(objective.id) ? 'Done' : 'To do';
        return (
          <section key={objective.id} class="past" id={`obj-${objective.id}`} data-objective={objective.id}>
            <div class="past-head">
              <h2 class="past-name">{objective.name}</h2>
              <span class={`past-where is-${where.replace(' ', '-').toLowerCase()}`}>{where}</span>
            </div>
            {objective.learn && <p class="past-learn">{objective.learn}</p>}
            {questions.map((one) => (
              <Answered key={one.id} question={one} agent={agent} />
            ))}
            {talked(talk.get(objective.id))}
            {notes.length > 0 && (
              <ul class="past-notes" aria-label={`What ${agent} noted`}>
                {notes.map((one) => (
                  <li key={one.id}>{one.text}</li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
