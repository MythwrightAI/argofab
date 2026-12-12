// The interview. The question open now is the page's headline: set large on the stage at the top, with its choices
// as full rows and room for the person's own words; what the agent said since the person last spoke sits above it.
// What was asked and answered before lies below the stage, newest first. To say something to the agent beside an
// answer, `/` opens a small field (say.tsx) that closes once it is sent.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { Entry, Folded, Question } from '../shared/session.ts';
import { stepName } from '../shared/steps.ts';
import type { Told } from './live.ts';
import { send, upload } from './live.ts';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { StepRail } from './steprail.tsx';

const number = (id: string) => id.replace(/^q/, '').padStart(2, '0');
const answerText = (answer: NonNullable<Question['answer']>) => (answer.skipped ? 'Skipped' : [answer.chosen.join(', '), answer.text].filter(Boolean).join(' — '));

/** One line of what came before. */
function Row({ entry, told, openSpec }: { entry: Entry; told: Told; openSpec: () => void }) {
  const state = told.session!.state;
  const agent = told.agent?.name ?? 'Your agent';
  switch (entry.kind) {
    case 'ask': {
      const asked = state.questions.find((one) => one.id === entry.id);
      if (!asked?.answer) return null;
      return (
        <li class="row row-q">
          <span class="row-num">{number(entry.id)}</span>
          <span class="row-body">
            <span class="row-question">{entry.question}</span>
            <span class={`row-answer ${asked.answer.skipped ? 'is-skipped' : ''}`}>{answerText(asked.answer)}</span>
          </span>
        </li>
      );
    }
    case 'say':
      if (state.unsaid.includes(state.says.find((one) => one.seq === entry.seq)?.id ?? '')) return null;
      return (
        <li class="row said agent">
          <span class="row-num">{agent}</span>
          <span class="row-body">{entry.text}</span>
        </li>
      );
    case 'brief':
      return (
        <li class="row said person">
          <span class="row-num">You began</span>
          <span class="row-body">{entry.text}</span>
        </li>
      );
    case 'message':
      return (
        <li class="row said person">
          <span class="row-num">You</span>
          <span class="row-body">{entry.text}</span>
        </li>
      );
    case 'changes':
      return (
        <li class="row said person">
          <span class="row-num">You</span>
          <span class="row-body">
            Changes to {entry.about === 'prototype' ? 'the prototype' : entry.about === 'both' ? 'the spec and prototype' : `version ${entry.version}`}: {entry.text}
          </span>
        </li>
      );
    case 'steps':
      if (entry.from === 'system') return null;
      return (
        <li class="row marker">
          {entry.from === 'agent' ? 'Objectives' : 'You changed the objectives'}: {entry.change}
        </li>
      );
    case 'step':
      return (
        <li class="row marker" data-step={entry.step}>
          {stepName(entry.step, state.steps)}
        </li>
      );
    case 'connected':
      return <li class="row marker">{entry.agent} connected</li>;
    case 'spec':
      return (
        <li class="row marker">
          <button class="link" onClick={openSpec}>
            Spec, version {entry.version}
          </button>
        </li>
      );
    case 'prototype':
      return <li class="row marker">Prototype, version {entry.version}</li>;
    case 'approved':
      return <li class="row marker">You approved version {entry.version}{entry.prototype ? ` and prototype ${entry.prototype}` : ''}</li>;
    default:
      return null;
  }
}

/**
 * The question open now: its choices, then moon glass's composer for the person's own words and files (+ to attach,
 * an inline send). A single choice answers when it is taken (digits take one); several are toggled and sent with Enter
 * on a choice, the composer's send, or "Send the choices". Alt+Shift+S skips: the field holds the keyboard.
 */
function Card({ question }: { question: Question }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  // A new question takes the keyboard only where the person was not typing elsewhere (the / field).
  useEffect(() => {
    const at = document.activeElement;
    if (!at || at === document.body || holder.current?.closest('.stage')?.contains(at)) holder.current?.querySelector<HTMLElement>('.option, textarea')?.focus({ preventScroll: true });
  }, [question.id]);

  // Reworded with other choices, a choice no longer offered is let go; what was typed stays.
  useEffect(() => setChosen((was) => was.filter((one) => question.options.includes(one))), [question.options.join('|')]);

  /** Sends the answer: the choices given, the words and files of the composer; false where it failed, to keep them. */
  const answer = async (picked: string[], text: string, files: File[] = [], skipped = false): Promise<boolean> => {
    if (sending) return false;
    setSending(true);
    try {
      const ids = await Promise.all(files.map(upload));
      await send('/api/answer', { question: question.id, chosen: picked, text, skipped, files: ids });
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      setSending(false);
      return false;
    }
  };
  // The choices as they are now, for the composer's send, which may run before the choice is drawn.
  const picked = useRef<string[]>([]);
  picked.current = chosen;
  /** Sends the choices with whatever is in the composer: through its send where it holds words or files, else alone. */
  const sendWith = (choices: string[]) => {
    picked.current = choices;
    const button = holder.current?.querySelector<HTMLButtonElement>('.mg-composer-send');
    if (button && !button.disabled) button.click();
    else void answer(choices, '');
  };
  const choose = (option: string) => {
    if (!question.multi) {
      setChosen([option]);
      return sendWith([option]);
    }
    setChosen((was) => (was.includes(option) ? was.filter((one) => one !== option) : [...was, option]));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const typing = (event.target as Element).tagName === 'TEXTAREA';
    if (event.altKey && event.shiftKey && event.code === 'KeyS') {
      event.preventDefault();
      void answer([], '', [], true);
    } else if (event.key === 'Enter' && !event.shiftKey && !typing && (event.target as Element).classList.contains('option')) {
      if (!chosen.length) return;
      event.preventDefault();
      sendWith(chosen);
    } else if (!typing && /^[1-9]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const option = question.options[Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        choose(option);
      }
    }
  };

  return (
    <div class="card" ref={holder} onKeyDown={onKeyDown} role="group" aria-labelledby={`q-${question.id}`}>
      <h1 class="card-question" id={`q-${question.id}`}>
        {question.question}
      </h1>
      {question.why && <p class="card-why">{question.why}</p>}
      {question.options.length > 0 && (
        <div class="options" role={question.multi ? 'group' : 'radiogroup'} aria-labelledby={`q-${question.id}`}>
          {question.options.map((option, at) => (
            <button key={option} class="option" role={question.multi ? 'checkbox' : 'radio'} aria-checked={chosen.includes(option)} disabled={sending} onClick={() => choose(option)}>
              <span class="option-key" aria-hidden="true">
                {at < 9 ? at + 1 : ''}
              </span>
              <span class="option-text">{option}</span>
            </button>
          ))}
        </div>
      )}
      {question.multi && (
        <div class="card-hint">
          {chosen.length && !draft.trim() ? (
            <button class="link" onClick={() => sendWith(chosen)} disabled={sending}>
              Send the {chosen.length === 1 ? 'choice' : `${chosen.length} choices`}
            </button>
          ) : (
            'Choose any that apply.'
          )}
        </div>
      )}
      <Composer
        key={question.id}
        label="Your answer, in your own words"
        placeholder={question.options.length ? 'Or say it in your own words' : 'Your answer'}
        disabled={sending}
        onText={setDraft}
        onSend={({ text, files }: Sent) => answer(picked.current, text, files)}
      />
      {error && <p class="error">{error}</p>}
    </div>
  );
}

/** What the agent said, and what the person asked it, since the person last answered or approved. */
function sinceLast(entries: readonly Entry[]): Entry[] {
  const last = entries.findLastIndex((one) => one.kind === 'answer' || one.kind === 'approved' || one.kind === 'changes' || one.kind === 'started' || one.kind === 'brief');
  return entries.slice(last + 1).filter((one) => one.kind === 'say' || one.kind === 'message' || (one.kind === 'steps' && one.from === 'agent'));
}

/** The stage's headline where no question is open. */
function headline(told: Told, state: Folded, name: string): { title: string; sub: string; busy: boolean } {
  if (!told.agent) return { title: 'Your agent is not connected.', sub: 'Connect it again to carry on where you left off.', busy: false };
  if (state.phase === 'approved') return { title: 'Approved.', sub: `${name} stops here in this version: nothing is built yet.`, busy: false };
  if (state.phase === 'spec' && state.prototype) return { title: 'The spec and a prototype are ready.', sub: 'Read the spec, try the prototype, then approve them or ask for changes.', busy: false };
  if (state.phase === 'spec') return { title: 'The spec is ready.', sub: 'Read it, then approve it or ask for changes. Your agent may add a prototype to try.', busy: false };
  if (state.phase === 'changes') return { title: 'Your agent is making your changes.', sub: 'It shows the next version here when it is done.', busy: true };
  if (!state.questions.length && state.brief) return { title: 'Your agent is reading what you want to build…', sub: 'It asks about the rest a question at a time. Answer in a word, or in your own.', busy: true };
  if (!state.questions.length && !told.waiting) return { title: 'Let’s describe your application.', sub: 'Your agent asks about it a question at a time. Answer in a word, or in your own.', busy: true };
  if (told.waiting) return { title: 'Your turn.', sub: 'Your agent is waiting. Press / to say something to it.', busy: false };
  return { title: 'Your agent is thinking…', sub: '', busy: true };
}

export function Interview({ told, name, openSpec, openPrototype }: { told: Told; name: string; openSpec: () => void; openPrototype: () => void }) {
  const session = told.session;
  const scroller = useRef<HTMLDivElement>(null);
  if (!session) return <div class="interview" />;
  // A step jumps to where it began in what was said (the log is newest first, so its last marker), or to the top for
  // the step the interview is at.
  const jump = (step: string) => {
    const at = scroller.current;
    const markers = [...(at?.querySelectorAll<HTMLElement>(`.log [data-step="${step}"]`) ?? [])];
    const marker = markers[markers.length - 1];
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (step === session.state.step || !marker) at?.scrollTo({ top: 0, behavior });
    else marker.scrollIntoView({ block: 'center', behavior });
  };
  const state = session.state;
  const open = state.open;
  const unsaid = new Set(state.says.filter((one) => state.unsaid.includes(one.id)).map((one) => one.seq));
  const lately = sinceLast(session.entries).filter((one) => !unsaid.has(one.seq));
  const now = headline(told, state, name);
  const stageKey = open ? open.id : `${state.phase}-${told.waiting}`;
  return (
    <div class="with-rail">
      <StepRail state={state} jump={jump} label="Steps of the interview" />
    <div class="interview" ref={scroller}>
      <section class="stage" aria-live="polite">
        <div class="stage-inner arrive" key={stageKey}>
          {lately.map((entry) =>
            entry.kind === 'say' ? (
              <p key={entry.seq} class="remark said agent">
                <span class="remark-who">{told.agent?.name ?? 'Your agent'}</span>
                {entry.text}
              </p>
            ) : entry.kind === 'steps' ? (
              <p key={entry.seq} class="remark said agent">
                <span class="remark-who">Objectives</span>
                {entry.change.charAt(0).toUpperCase() + entry.change.slice(1)}.
              </p>
            ) : entry.kind === 'message' ? (
              <p key={entry.seq} class="remark said person">
                <span class="remark-who">You asked</span>
                {entry.text}
              </p>
            ) : null,
          )}
          {open ? (
            <Card key={open.id} question={open} />
          ) : (
            <div class="status">
              <h1 class="stage-title">
                {now.busy && <span class="pulse" aria-hidden="true" />}
                {now.title}
              </h1>
              {now.sub && <p class="stage-sub">{now.sub}</p>}
              {state.phase === 'spec' && (
                <div class="card-actions start">
                  <button class="mg-button primary" onClick={openSpec}>
                    Read the spec
                  </button>
                  {state.prototype && (
                    <button class="mg-button" onClick={openPrototype}>
                      Try the prototype
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
      {session.entries.length > 2 && (
        <section class="log" aria-label="So far">
          <h2 class="log-head">So far</h2>
          <ol class="log-rows">
            {[...session.entries].reverse().map((entry) => (
              <Row key={entry.seq} entry={entry} told={told} openSpec={openSpec} />
            ))}
          </ol>
        </section>
      )}
    </div>
    </div>
  );
}
