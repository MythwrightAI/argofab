// The interview's slides beside the question open now (interview.tsx), each what was said there: "You asked for" over
// the person's first words, each past question as it was asked (the question, its choices with the chosen ones
// selected, its visual) with their own words under it, and an objective with no question yet as its name and what it is
// to learn. What they said is words on the stage, never drawn in a field: the one composer stays under every slide
// (carousel.tsx, decision 0045). One quiet Edit stands by the words; pressed, the choices are live again and the words
// are in the composer's place. The change goes to the agent as an entry of its own, and what it said before stays
// beneath it, struck through ("changed", or the agent's reason where it asked again). The agent's notes are its own,
// not shown here.

import type { ComponentChildren } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import type { Folded, Question } from '../shared/session.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Told } from './live.ts';
import { send, upload } from './live.ts';
import { AgentLine } from './agentline.tsx';
import { Editing, InField } from './carousel.tsx';
import { AnswerField, Choices, useAnswer, useCutTips, Visuals } from './interview.tsx';
import { FitText } from '../../moonglass/src/preact/index.ts';
import { isLong } from '../shared/choices.ts';
import { LongChoices } from './longchoices.tsx';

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

/** Edit and its key's way in: Esc leaves an edit as it was, without leaving the slide. Heard before the composer, whose
 *  own Esc only lets the keyboard go. */
const cancelling = (cancel: () => void) => (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  cancel();
};

/** Longer than this, or of several lines, the person's words are set as a paragraph is, from the left. */
const LONG_WORDS = 90;

/** What the person said, as their words: no field round them, a mark at their side, Edit by them. */
function Words({ text, slide, children }: { text: string; slide: string; children?: ComponentChildren }) {
  const { edit, editing } = useContext(Editing);
  return (
    <div class="past-said">
      {text && (
        <blockquote class={`past-said-words ${text.length > LONG_WORDS || text.includes('\n') ? 'is-long' : ''}`} aria-label="What you said">
          {text}
        </blockquote>
      )}
      {children}
      {editing !== slide && (
        <button type="button" class="past-change" onClick={() => edit(slide)} data-tip="Edit this answer" data-tip-key="E">
          Edit
        </button>
      )}
    </div>
  );
}

/** A past question being changed: its choices live on the stage, its words in the composer's place. */
function Changing({ question }: { question: Question }) {
  const { leave } = useContext(Editing);
  const a = useAnswer(question, { chosen: question.answer?.chosen ?? [], text: question.answer?.text ?? '', done: leave });
  const keys = cancelling(leave);
  return (
    <div class="card past-editing" role="group" aria-labelledby={`q-${question.id}`} onKeyDown={keys}>
      <Choices a={a} />
      <InField>
        <div onKeyDownCapture={keys}>
          <AnswerField a={a} />
        </div>
      </InField>
    </div>
  );
}

/** A past question, as it was asked, read only; Edit makes it live. */
function PastQuestion({ question }: { question: Question }) {
  const { editing } = useContext(Editing);
  const changing = editing === `q-${question.id}`;
  const answer = question.answer;
  const shows = question.shows ?? [];
  const all = [...new Set([question.show, ...shows].filter((one): one is string => Boolean(one)))];
  const list = useCutTips(all.length > 0 && !changing, question.options);
  if (changing && answer) return <Changing question={question} />;
  const chosen = answer?.chosen ?? [];
  const showing = chosen.map((one) => shows[question.options.indexOf(one)]).filter(Boolean).at(-1) ?? question.show ?? null;
  // Beside a preview, one column, each choice on a line (interview.tsx's useCutTips).
  const columns = all.length || question.options.length <= 4 ? 1 : question.options.length <= 8 ? 2 : 3;
  const options = isLong(question) ? (
    <LongChoices question={question} chosen={chosen} several={question.multi || chosen.length > 1} />
  ) : question.options.length > 0 && (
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
        <Words text={answer.text} slide={`q-${question.id}`}>
          {answer.skipped && <p class="past-open">Skipped</p>}
        </Words>
      ) : question.dropped ? (
        <p class="past-open">Dropped: {question.dropped}</p>
      ) : (
        <p class="past-open">Asked again: {question.reasked}. It comes up in its turn.</p>
      )}
      <Earlier before={question.before ?? []} />
    </div>
  );
}

/** The first words being changed, written in the composer's place; the words as they were stay on the stage. */
function Rewriting({ was }: { was: string }) {
  const { leave } = useContext(Editing);
  const [error, setError] = useState('');
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => field.current?.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true }), []);
  const change = async ({ text, files }: Sent): Promise<boolean> => {
    try {
      const ids = await Promise.all(files.map(upload));
      await send('/api/rebrief', { text, files: ids });
      leave();
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      return false;
    }
  };
  return (
    <InField>
      <div class="glass" ref={field} onKeyDownCapture={cancelling(leave)}>
        <AgentLine />
        <Composer look="glass" label="What you want to build" initial={was} rows={10} onSend={change} />
        {error && <p class="error">{error}</p>}
      </div>
    </InField>
  );
}

/** What the person asked for, their first words. */
function Began({ state }: { state: Folded }) {
  const { editing } = useContext(Editing);
  if (state.brief === null) return null;
  const before = state.briefBefore ?? [];
  return (
    <div class="card-choices past-card past-began" data-question="brief">
      <h2 class="card-question">You asked for</h2>
      <Words text={state.brief} slide="start" />
      {editing === 'start' && <Rewriting was={state.brief} />}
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
  if (id === 'start') return <Began state={state} />;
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
