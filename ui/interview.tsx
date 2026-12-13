// The interview. The question open now is the page's headline, on the stage, with its choices and room for the
// person's own words; what the agent said since the person last spoke sits above it. Above the stage, scrolled out of
// the way while a question is open, the whole interview so far, by objective (history.tsx); once the spec is out, it
// reads from the top.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Entry, Folded, Question } from '../shared/session.ts';
import type { Told } from './live.ts';
import { send, upload } from './live.ts';
import { Composer } from '../../moonglass/src/preact/index.ts';
import { AgentLine } from './agentline.tsx';
import { Unheard } from './unheard.tsx';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { StepRail } from './steprail.tsx';
import { History } from './history.tsx';


/**
 * The question open now: its choices, then moon glass's composer for the person's own words and files (+ to attach,
 * an inline send), on every question. A click or a digit only selects; the answer goes when the person sends it
 * (the composer's send or Enter, or Enter on a choice): the choices with the words, or the words alone. Alt+Shift+S
 * skips: the field holds the keyboard.
 */
export function Card({ question, revising }: { question: Question; revising?: { chosen: string[]; text: string; done: () => void } }) {
  const [chosen, setChosen] = useState<string[]>(revising?.chosen ?? []);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  // A new question takes the keyboard only where the person was not typing elsewhere (the / field): its first choice
  // after an answer, so digits go on choosing; as the page loads, with nothing focused yet, the composer's field.
  useEffect(() => {
    const at = document.activeElement;
    const field = holder.current?.querySelector<HTMLElement>('textarea');
    if (!revising && (!at || at === document.body) && field) field.focus({ preventScroll: true });
    else if (revising || !at || at === document.body || holder.current?.closest('.stage')?.contains(at)) holder.current?.querySelector<HTMLElement>('.option, textarea')?.focus({ preventScroll: true });
  }, [question.id]);

  // Reworded with other choices, a choice no longer offered is let go; what was typed stays.
  useEffect(() => setChosen((was) => was.filter((one) => question.options.includes(one))), [question.options.join('|')]);

  /** Sends the answer: the choices given, the words and files of the composer; false where it failed, to keep them. */
  const answer = async (picked: string[], text: string, files: File[] = [], skipped = false): Promise<boolean> => {
    if (sending) return false;
    setSending(true);
    try {
      const ids = await Promise.all(files.map(upload));
      if (revising) {
        // A changed answer, from the objective it was asked under: it goes to the agent as one.
        await send('/api/revise', { question: question.id, chosen: picked, text, files: ids });
        setSending(false);
        revising.done();
      } else await send('/api/answer', { question: question.id, chosen: picked, text, skipped, files: ids });
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      setSending(false);
      return false;
    }
  };
  // A click only selects: a single choice is changed by a click on another and cleared by a second click on itself;
  // several are toggled. Nothing is sent until the person sends, with the composer's send or Enter.
  const choose = (option: string) =>
    setChosen((was) => (question.multi ? (was.includes(option) ? was.filter((one) => one !== option) : [...was, option]) : was[0] === option ? [] : [option]));
  const picked = useRef<string[]>([]);
  picked.current = chosen;
  /** Sends what is selected with the composer's words and files, through its send. */
  const submit = () => holder.current?.querySelector<HTMLButtonElement>('.mg-composer-send:not(:disabled)')?.click();
  const onKeyDown = (event: KeyboardEvent) => {
    const typing = (event.target as Element).tagName === 'TEXTAREA';
    if (event.altKey && event.shiftKey && event.code === 'KeyS') {
      event.preventDefault();
      void answer([], '', [], true);
    } else if (event.key === 'Enter' && !event.shiftKey && !typing && (event.target as Element).classList.contains('option')) {
      if (!chosen.length) return;
      event.preventDefault();
      submit();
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
                {chosen.includes(option) ? '✓' : at < 9 ? at + 1 : ''}
              </span>
              <span class="option-text">{option}</span>
            </button>
          ))}
        </div>
      )}
      {question.multi && <div class="card-hint">Choose any that apply.</div>}
      <div class="glass">
      <AgentLine />
      <Composer
        key={question.id}
        initial={revising?.text ?? ''}
        label="Your answer, in your own words"
        placeholder={question.options.length ? (chosen.length ? 'Add your own words, or send' : 'Or answer in your own words') : 'Your answer'}
        disabled={sending}
        mayBeEmpty={chosen.length > 0}
        onSend={({ text, files }: Sent) => answer(picked.current, text, files)}
      />
      <Unheard />
      </div>
      {error && <p class="error">{error}</p>}
    </div>
  );
}

/** What the agent said, and what the person asked it, since the person last answered or approved. */
function sinceLast(entries: readonly Entry[]): Entry[] {
  const last = entries.findLastIndex((one) => one.kind === 'answer' || one.kind === 'approved' || one.kind === 'changes' || one.kind === 'started' || one.kind === 'brief');
  return entries.slice(last + 1).filter((one) => one.kind === 'say' || one.kind === 'message');
}

/** What the agent does that the person reads: until one of these comes after what they sent, the agent owes them. */
const ANSWERING = new Set(['ask', 'say', 'spec', 'prototype', 'reword', 'pin-reply']);
const SENDING = new Set(['answer', 'message', 'brief', 'changes', 'revise', 'pin', 'pin-reply']);
const QUIET_MS = 3 * 60 * 1000;

/** Whether the agent owes the person a reply: what they sent last, whether the agent has read it, when it last acted. */
function owed(told: Told, entries: readonly Entry[]) {
  const sent = entries.findLast((one) => one.from === 'person' && SENDING.has(one.kind));
  const answered = entries.findLast((one) => one.from === 'agent' && ANSWERING.has(one.kind));
  if (!sent || (answered && answered.seq > sent.seq)) return null;
  const acted = entries.findLast((one) => one.from === 'agent');
  const since = Math.max(Date.parse(sent.at), acted ? Date.parse(acted.at) : 0);
  return { read: (told.read ?? 0) >= sent.seq, since };
}

/** The stage's headline where no question is open. */
function headline(told: Told, state: Folded, name: string, entries: readonly Entry[], now: number): { title: string; sub: string; busy: boolean; thinking: boolean } {
  const agent = told.agent?.name ?? 'Your agent';
  const plain = (title: string, sub = '', busy = false) => ({ title, sub, busy, thinking: false });
  if (!told.agent) return plain('Your agent is not connected.', 'Connect it again to carry on where you left off.');
  if (state.phase === 'approved') return plain('Approved.', `${name} stops here in this version: nothing is built yet.`);
  if (state.phase === 'spec' && state.prototype) return plain('The spec and a prototype are ready.', 'Read the spec, try the prototype, then approve them or ask for changes.');
  if (state.phase === 'spec') return plain('The spec is ready.', 'Read it, then approve it or ask for changes. Your agent may add a prototype to try.');
  const pending = owed(told, entries);
  if (pending) {
    const quiet = now - pending.since > QUIET_MS;
    const at = new Date(pending.since).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const minutes = Math.round((now - pending.since) / 60000);
    const sub = quiet ? `Nothing from ${agent} since ${at} (${minutes} minutes ago). It may still be working.` : pending.read ? `${agent} read what you sent.` : '';
    if (state.phase === 'changes') return { title: `${agent} is making your changes`, sub, busy: true, thinking: true };
    return { title: pending.read ? `${agent} is thinking` : `Sent to ${agent}`, sub: sub || 'It reads it the moment it next listens.', busy: true, thinking: true };
  }
  if (!state.questions.length && !told.waiting) return { title: `${agent} is thinking`, sub: '', busy: true, thinking: true };
  return plain('Your turn.');
}

/**
 * With no question open, the same composer stays in its place: what is sent there reaches the agent as something the
 * person wrote to it. `/` brings the keyboard here (or to the question's composer, when one is open).
 */
function Talk({ name }: { name: string }) {
  const [error, setError] = useState('');
  const say = async ({ text, files }: Sent): Promise<boolean> => {
    try {
      const ids = await Promise.all(files.map(upload));
      await send('/api/message', { text, files: ids });
      setError('');
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      return false;
    }
  };
  return (
    <div class="talk glass">
      <AgentLine />
      <Composer label={`Write to ${name}`} placeholder={`Write to ${name}: a question, a thought, a change of mind`} onSend={say} />
      <Unheard />
      {error && <p class="error">{error}</p>}
    </div>
  );
}

export function Interview({ told, name, openSpec, openPrototype }: { told: Told; name: string; openSpec: () => void; openPrototype: () => void }) {
  const session = told.session;
  const scroller = useRef<HTMLDivElement>(null);
  // Drawn again once a reply has been owed for long enough to say so (one timer, for that moment alone).
  const [, again] = useState(0);
  const pending = session ? owed(told, session.entries) : null;
  useEffect(() => {
    if (!pending) return;
    const left = pending.since + QUIET_MS - Date.now();
    if (left <= 0) return;
    const timer = window.setTimeout(() => again((n) => n + 1), left + 500);
    return () => window.clearTimeout(timer);
  }, [pending?.since]);
  // Where the interview stands is the stage. While a question is open (or the agent at work) it is the whole view
  // and nothing scrolls: the earlier sections are drawn only once the person goes to one from the steps bar, above
  // the stage, until Esc or the next question. Once the spec is out and nothing is asked, the whole interview reads
  // from the top.
  const stage = useRef<HTMLElement>(null);
  const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  const asking = Boolean(session?.state.open) || session?.state.phase === 'interview' || session?.state.phase === 'changes';
  // The section gone to, for the question open then: a new question puts the history away again.
  const [visit, setVisit] = useState<{ step: string; during: string } | null>(null);
  const during = session ? `${session.id}:${session.state.open?.id ?? session.state.phase}` : '';
  const visiting = asking && visit?.during === during ? visit.step : null;
  const leaving = useRef(() => {});
  const toStage = (behavior: ScrollBehavior = 'auto') => {
    setVisit(null);
    stage.current?.scrollIntoView({ block: 'start', inline: 'nearest', behavior });
  };
  leaving.current = () => toStage();
  const placed = useRef(asking);
  placed.current = asking;
  const place = () => {
    if (placed.current) toStage();
    else scroller.current?.scrollTo({ top: 0 });
  };
  useLayoutEffect(place, [session?.state.open?.id, asking, session?.id]);
  useLayoutEffect(() => {
    if (visiting) scroller.current?.querySelector<HTMLElement>(`#obj-${CSS.escape(visiting)}`)?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: smooth() });
    else place();
  }, [visiting, visit]);
  // A view hidden behind another has no size to scroll; it is placed again the moment it is shown.
  useEffect(() => {
    const at = scroller.current;
    if (!at) return;
    let shown = at.clientHeight > 0;
    const watch = new ResizeObserver(() => {
      const now = at.clientHeight > 0;
      if (now && !shown) place();
      shown = now;
    });
    watch.observe(at);
    return () => watch.disconnect();
  }, [Boolean(session)]);
  // Esc goes back to where the interview stands, from a section the bar scrolled to.
  useEffect(() => {
    const back = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !scroller.current?.offsetParent) return;
      const at = document.activeElement;
      if (at instanceof HTMLTextAreaElement || at instanceof HTMLInputElement) return;
      leaving.current();
    };
    window.addEventListener('keydown', back);
    return () => window.removeEventListener('keydown', back);
  }, []);
  if (!session) return <div class="interview" />;
  // An objective scrolls to its section; the current one, to where the interview stands; "Approve the spec", to it.
  const jump = (step: string) => {
    const objective = session.state.steps.find((one) => one.id === step);
    if (objective && /approve( the)? spec/i.test(objective.name) && session.state.spec) return openSpec();
    if (step === session.state.step && asking) return toStage();
    if (asking) return setVisit({ step, during });
    scroller.current?.querySelector<HTMLElement>(`#obj-${CSS.escape(step)}`)?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: smooth() });
  };
  const state = session.state;
  const open = state.open;
  const unsaid = new Set(state.says.filter((one) => state.unsaid.includes(one.id)).map((one) => one.seq));
  const lately = sinceLast(session.entries).filter((one) => !unsaid.has(one.seq));
  const now = headline(told, state, name, session.entries, Date.now());
  const stageKey = open ? open.id : `${state.phase}-${now.thinking}`;
  return (
    <div class="with-rail">
      <StepRail state={state} jump={jump} label="Steps of the interview" />
    <div class="interview" ref={scroller}>
      {(!asking || visiting) && <History told={told} />}
      <section class="stage" aria-live="polite" ref={stage}>
        <div class="stage-inner arrive" key={stageKey}>
          {lately.map((entry) =>
            entry.kind === 'say' ? (
              <p key={entry.seq} class="remark said agent">
                <span class="remark-who">{told.agent?.name ?? 'Your agent'}</span>
                {entry.text}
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
              <h1 class={`stage-title ${now.thinking ? 'thinking' : ''}`}>
                {now.title}
                {now.thinking && (
                  <span class="dots" aria-hidden="true">
                    <span>.</span>
                    <span>.</span>
                    <span>.</span>
                  </span>
                )}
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
              {state.phase !== 'approved' && told.agent && <Talk name={told.agent.name} />}
            </div>
          )}
        </div>
      </section>
    </div>
    </div>
  );
}
