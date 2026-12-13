// The interview. The question open now is the page's headline, on the stage, with its choices and room for the
// person's own words; what the agent said since the person last spoke sits under the field. Above the stage, scrolled out of
// the way while a question is open, the whole interview so far, by objective (history.tsx); once the spec is out, it
// reads from the top.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Entry, Folded, Question } from '../shared/session.ts';
import type { Told } from './live.ts';
import { send, upload, useTold } from './live.ts';
import { Composer, presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';
import { AgentLine } from './agentline.tsx';
import { NudgeCopy, Unheard } from './unheard.tsx';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { StepRail } from './steprail.tsx';
import { SlideOf, under } from './history.tsx';
import { useAsked } from './keys.tsx';
import { ColumnFoot, ProjectHead } from './column.tsx';
import { holdClear, refreshClear } from './bubbles.tsx';
import { Folded as FoldedColumn, useFolded } from './fold.tsx';


type Revising = { chosen: string[]; text: string; done: () => void };

/**
 * A question being answered: what is chosen, the send, and the keys. Its choices (`Choices`) and its field
 * (`AnswerField`) may stand apart, as on the interview's slides, where the field stays below them; `Card` puts the two
 * together. A click or a digit only selects; the answer goes when the person sends it (the composer's send or Enter,
 * or Enter on a choice): the choices with the words, or the words alone. Alt+Shift+S skips.
 */
export function useAnswer(question: Question, revising?: Revising) {
  const [chosen, setChosen] = useState<string[]>(revising?.chosen ?? []);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const choices = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  // A new question takes the keyboard only where the person was not typing elsewhere (the / field): its first choice
  // after an answer, so digits go on choosing; as the page loads, with nothing focused yet, the composer's field.
  useEffect(() => {
    const at = document.activeElement;
    const words = field.current?.querySelector<HTMLElement>('textarea');
    const here = Boolean(at && (choices.current?.closest('.interview, .card')?.contains(at) || field.current?.contains(at)));
    if (!revising && (!at || at === document.body) && words) words.focus({ preventScroll: true });
    else if (revising || !at || at === document.body || here) (choices.current?.querySelector<HTMLElement>('.option') ?? words)?.focus({ preventScroll: true });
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
  const submit = () => field.current?.querySelector<HTMLButtonElement>('.mg-composer-send:not(:disabled)')?.click();
  const onKeyDown = (event: KeyboardEvent) => {
    const typing = (event.target as Element).tagName === 'TEXTAREA';
    if (event.altKey && event.shiftKey && event.code === 'KeyS') {
      event.preventDefault();
      void answer([], '', [], true);
    } else if (event.key === 'Enter' && !event.shiftKey && !typing && (event.target as Element).classList.contains('option')) {
      if (!chosen.length) return;
      event.preventDefault();
      submit();
    } else if (!typing && /^[0-9]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      // 1 to 9, and 0 for the tenth.
      const option = question.options[event.key === '0' ? 9 : Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        choose(option);
      }
    } else if (!typing && (event.target as Element).classList.contains('option') && /^Arrow(Up|Down|Left|Right)$/.test(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) {
      // Within the choices: up and down a row; left and right too where they stand in columns (in one column, left and
      // right are the slides').
      const tiles = [...(choices.current?.querySelectorAll<HTMLButtonElement>('.option') ?? [])];
      const here = tiles.indexOf(event.target as HTMLButtonElement);
      const columns = Math.max(1, new Set(tiles.map((one) => one.offsetLeft)).size);
      const by = { ArrowUp: -columns, ArrowDown: columns, ArrowLeft: -1, ArrowRight: 1 }[event.key as 'ArrowUp'] ?? 0;
      if (columns === 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) return;
      const to = tiles[here + by];
      event.preventDefault();
      to?.focus();
    }
  };
  return { question, revising, chosen, choose, error, sending, answer, picked, onKeyDown, choices, field };
}

export type Answering = ReturnType<typeof useAnswer>;

/** How long the bubbles hold their places after an answer is sent, for the agent's next question to come in. */
const ANSWERED_HOLD_MS = 1500;

/**
 * "more" under a question clamped to a few lines (a slide too tall for the window, Carousel): it opens the question
 * whole, and the slides may then scroll. Shown by slides.css only where the slide in view is clamped.
 */
export function More() {
  return (
    <button type="button" class="link q-more" onClick={(event) => event.currentTarget.dispatchEvent(new CustomEvent('slides-expand', { bubbles: true }))}>
      more
    </button>
  );
}

/** A remark longer than this is drawn as two lines with "more" (the agent's command line warns it, too). */
const LONG_REMARK = 200;

/** A window short enough that what was said stands as one line that opens (slides.css holds the same). */
const SHORT = '(max-height: 640px)';

/** The size a prototype is drawn at beside a question, before it is made small to fit: a laptop's window. */
const SCREEN = { w: 1440, h: 900 };

/**
 * What a question shows beside its choices (decision 0026): the visual the agent sent, or its prototype at an anchor,
 * each in its own sandboxed frame, loaded once and shown as it is pointed at. A picture is drawn as one.
 */
export function Visuals({ showing, all }: { showing: string | null; all: string[] }) {
  const told = useTold();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const at = box.current;
    if (!at) return;
    const seen = new ResizeObserver(() => setSize({ w: at.clientWidth, h: at.clientHeight }));
    seen.observe(at);
    return () => seen.disconnect();
  }, []);
  const session = told?.session;
  if (!session) return null;
  const src = (one: string) => (one.startsWith('visual:') ? `/visual/${session.id}/${encodeURIComponent(one.slice('visual:'.length))}` : `/prototype/${session.id}/${session.state.prototype?.version ?? 1}${one.includes('#') ? one.slice(one.indexOf('#')) : ''}`);
  // The prototype is a whole screen: drawn at a screen's size and made small to fit, so it is laid out as it would
  // be, never squeezed into the box; one not shown keeps its size, hidden, so it never runs at none.
  const scale = Math.min(size.w / SCREEN.w, size.h / SCREEN.h) || 0;
  const fitted = (one: string) => ({ width: `${SCREEN.w}px`, height: `${SCREEN.h}px`, transform: `scale(${scale})`, left: `${(size.w - SCREEN.w * scale) / 2}px`, top: `${(size.h - SCREEN.h * scale) / 2}px`, visibility: one === showing ? 'visible' : 'hidden' });
  return (
    <div class="q-visual" aria-live="polite" ref={box}>
      {all.map((one) =>
        /\.(png|jpe?g|webp|gif)$/i.test(one) ? (
          <img key={one} src={src(one)} alt="" hidden={one !== showing} data-visual={one} />
        ) : one.startsWith('prototype') ? (
          <iframe key={one} class="q-visual-screen" src={src(one)} title="What this question shows" sandbox="allow-scripts" referrerpolicy="no-referrer" style={fitted(one)} aria-hidden={one !== showing} tabIndex={one === showing ? 0 : -1} data-visual={one} />
        ) : (
          <iframe key={one} src={src(one)} title="What this question shows" sandbox="allow-scripts" referrerpolicy="no-referrer" hidden={one !== showing} data-visual={one} />
        ),
      )}
      {!showing && <p class="q-visual-hint">Point at a choice to see it.</p>}
    </div>
  );
}

/** The question, why it matters and its choices; beside them, what it shows, where it shows something. */
export function Choices({ a }: { a: Answering }) {
  const { question, chosen } = a;
  // What is shown: the choice pointed at (hovered or focused), else the last chosen with a visual of its own, else
  // the question's own.
  const [pointed, setPointed] = useState<number | null>(null);
  const shows = question.shows ?? [];
  const chosenShow = chosen.map((one) => shows[question.options.indexOf(one)]).filter(Boolean).at(-1) ?? null;
  const showing = (pointed !== null ? shows[pointed] : null) || chosenShow || question.show || null;
  const all = [...new Set([question.show, ...shows].filter((one): one is string => Boolean(one)))];
  const options = question.options.length > 0 && (
    // A long list is a grid of compact tiles, wider than the column: one column up to four, two up to eight, three
    // past that, as the room allows (slides.css).
    <div class={`options cols-${question.options.length <= 4 ? 1 : question.options.length <= 8 ? 2 : 3}`} role={question.multi ? 'group' : 'radiogroup'} aria-labelledby={`q-${question.id}`}>
      {question.options.map((option, at) => {
        const key = chosen.includes(option) ? '✓' : at < 9 ? String(at + 1) : at === 9 ? '0' : '';
        return (
          <button
            key={option}
            class="option"
            role={question.multi ? 'checkbox' : 'radio'}
            aria-checked={chosen.includes(option)}
            disabled={a.sending}
            onClick={() => a.choose(option)}
            onMouseEnter={() => setPointed(at)}
            onMouseLeave={() => setPointed(null)}
            onFocus={() => setPointed(at)}
            onBlur={() => setPointed(null)}
          >
            {key && (
              <span class="option-key" aria-hidden="true">
                {key}
              </span>
            )}
            <span class="option-text">{option}</span>
          </button>
        );
      })}
    </div>
  );
  return (
    <div class="card-choices" ref={a.choices} onKeyDown={a.onKeyDown}>
      <h1 class="card-question" id={`q-${question.id}`}>
        {question.question}
      </h1>
      <More />
      {question.reasked && <p class="card-reasked">Asked again: {question.reasked}</p>}
      {question.why && <p class="card-why">{question.why}</p>}
      {all.length > 0 ? (
        <div class="q-shows">
          <Visuals showing={showing} all={all} />
          {options}
        </div>
      ) : (
        options
      )}
      {question.multi && <div class="card-hint">Choose any that apply.</div>}
    </div>
  );
}

/** The answer's field: moon glass's composer in the front screen's glass, with the agent over Send. */
export function AnswerField({ a }: { a: Answering }) {
  const { question, chosen } = a;
  return (
    <>
      <div class="glass" ref={a.field} onKeyDown={a.onKeyDown}>
        <AgentLine />
        <Composer
          key={question.id}
          initial={a.revising?.text ?? ''}
          label="Your answer, in your own words"
          placeholder={question.options.length ? (chosen.length ? 'Add your own words, or send' : 'Or answer in your own words') : 'Your answer'}
          disabled={a.sending}
          mayBeEmpty={chosen.length > 0}
          onSend={({ text, files }: Sent) => a.answer(a.picked.current, text, files)}
        />
      </div>
      {a.error && <p class="error">{a.error}</p>}
    </>
  );
}

/** A question with its field beneath it, as one: changing an earlier answer. */
export function Card({ question, revising }: { question: Question; revising?: Revising }) {
  const a = useAnswer(question, revising);
  return (
    <div class="card" role="group" aria-labelledby={`q-${question.id}`}>
      <Choices a={a} />
      <AnswerField a={a} />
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
const SENDING = new Set(['answer', 'message', 'brief', 'rebrief', 'changes', 'revise', 'pin', 'pin-reply']);

/** Whether the agent owes the person a reply: what they sent last, whether the agent has read it, and when the panel
 *  says it sat unread too long (`nudge_after`). */
function owed(told: Told, entries: readonly Entry[]) {
  const sent = entries.findLast((one) => one.from === 'person' && SENDING.has(one.kind));
  const answered = entries.findLast((one) => one.from === 'agent' && ANSWERING.has(one.kind));
  if (!sent || (answered && answered.seq > sent.seq)) return null;
  return { read: (told.read ?? 0) >= sent.seq, late: Date.parse(sent.at) + (told.nudgeAfterMs ?? 45_000) };
}

/**
 * The stage's one voice where no question is open: where the interview stands, and what became of what the person
 * sent: sent; the agent working on it (it read it, or it listens); or, unread past `nudge_after` with the agent not
 * listening, that it isn't, with a nudge to copy.
 */
function headline(told: Told, state: Folded, name: string, entries: readonly Entry[], now: number): { title: string; sub: string; busy: boolean; thinking: boolean; nudge?: boolean } {
  const agent = told.agent?.name ?? 'Your agent';
  const plain = (title: string, sub = '', busy = false) => ({ title, sub, busy, thinking: false });
  if (!told.agent) return plain('Your agent is not connected.', 'Connect it again to carry on where you left off.');
  if (state.phase === 'approved') return plain('Approved.', `${name} stops here in this version: nothing is built yet.`);
  const pending = owed(told, entries);
  if (pending) {
    if (!pending.read && !told.listening && now >= pending.late) return { title: `${agent} isn't listening.`, sub: '', busy: false, thinking: false, nudge: true };
    const sub = pending.read || told.listening ? `${agent} is working on it.` : 'It reads it the moment it next listens.';
    if (state.phase === 'changes') return { title: `${agent} is making your changes`, sub, busy: true, thinking: true };
    return { title: `Sent to ${agent}`, sub, busy: true, thinking: true };
  }
  if (state.phase === 'spec' && state.prototype) return plain('The spec and a prototype are ready.', 'Read the spec, try the prototype, then approve them or ask for changes.');
  if (state.phase === 'spec') return plain('The spec is ready.', 'Read it, then approve it or ask for changes. Your agent may add a prototype to try.');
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
      {error && <p class="error">{error}</p>}
    </div>
  );
}

/**
 * The slides: one in view, side by side and slid to, with ‹ and › just outside it and centred on it; the field under
 * it, held where the front screen's field stood: the slide sits above the field and grows upward, a notch above it.
 * The view is as tall as the slide in view (measured); a slide taller than the room above moves the field down only
 * as far as it needs, smoothly, and a short one leaves it where it is.
 */
function Carousel({ ids, names, at, homeId, home, slide, foot, under, go, question, back, heading }: { ids: string[]; names: Record<string, string>; at: number; homeId: string; home: ComponentChildren; slide: (id: string) => ComponentChildren; foot: ComponentChildren; under?: ComponentChildren; go: (id: string) => void; question: Question | null; back: string; heading: (id: string) => string | null }) {
  const here = ids[at];
  const track = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState<number | null>(null);
  // A slide taller than the room between the floor under the pill and the window's foot: its question goes a type
  // step smaller (1), then is clamped to a few lines with "more" (2); "more" opens it whole (and the slides scroll).
  const [fit, setFit] = useState(0);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    setFit(0);
    setExpanded(false);
  }, [here]);
  useEffect(() => {
    const again = () => setFit(0);
    window.addEventListener('resize', again);
    const at = body.current;
    const open = () => setExpanded(true);
    at?.addEventListener('slides-expand', open);
    return () => {
      window.removeEventListener('resize', again);
      at?.removeEventListener('slides-expand', open);
    };
  }, []);
  useLayoutEffect(() => {
    const at = body.current;
    const upper = at?.querySelector<HTMLElement>('.slides-upper');
    const foot = at?.querySelector<HTMLElement>('.slides-foot');
    if (!at || !upper || !foot || tall === null || fit >= 2) return;
    const px = (element: Element, what: 'paddingTop' | 'paddingBottom') => parseFloat(getComputedStyle(element)[what]) || 0;
    const room = at.clientHeight - px(at, 'paddingBottom') - foot.offsetHeight - px(upper, 'paddingTop') - px(upper, 'paddingBottom');
    if (tall > room + 1) setFit(fit + 1);
  }, [tall, fit, here]);
  // How wide the slide's content stands (its column, or a wider grid of choices or a visual beside them): the
  // chevrons stand just outside it.
  const [wide, setWide] = useState(720);
  useLayoutEffect(() => {
    const shown = track.current?.querySelector<HTMLElement>(`:scope > [data-slide="${CSS.escape(here ?? '')}"]`);
    if (!shown) return;
    const measure = () => {
      setTall(shown.offsetHeight);
      const widest = [...shown.querySelectorAll<HTMLElement>('.card-question, .options, .q-shows, .past, .status')].reduce((most, one) => Math.max(most, one.getBoundingClientRect().width), 0);
      setWide(Math.max(widest, 320));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(shown);
    return () => watch.disconnect();
  }, [here]);
  // A slide gone to, or a new question come in, is content the bubbles flow round from now on: the bubbles hold through
  // the crossfade and go round it once it has come to rest (moon glass's holdClear), never frame by frame.
  // A question just answered gives way to the agent's loader for a moment before the next comes: the bubbles hold for
  // a while longer then, so they move once, round the next question, rather than into the gap and out again.
  const asked = useRef(question?.id ?? null);
  useEffect(() => {
    const ms = parseFloat(getComputedStyle(track.current ?? document.body).getPropertyValue('--slide-ms')) || 560;
    const answered = asked.current !== null && !question;
    asked.current = question?.id ?? null;
    holdClear(answered ? ANSWERED_HOLD_MS : ms);
  }, [here, question?.id]);
  return (
    <div class={`slides ${question ? 'card' : ''} ${fit >= 1 ? 'is-cramped' : ''} ${fit >= 2 ? 'is-clamped' : ''} ${expanded ? 'is-expanded' : ''}`} role={question ? 'group' : undefined} aria-labelledby={question ? `q-${question.id}` : undefined}>
      <div class="slides-body" ref={body}>
        <div class="slides-upper">
        <div class="slides-frame" style={{ '--slides-wide': `${wide}px` }}>
        {at > 0 && (
          <button type="button" class="slides-step is-before" onClick={() => go(ids[at - 1]!)} aria-label={`The slide before: ${names[ids[at - 1]!]}`} aria-keyshortcuts="ArrowLeft" data-tip={names[ids[at - 1]!]} data-tip-key="←">
            <svg class="slides-chevron" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M10.25 3.5 5.75 8l4.5 4.5" />
            </svg>
          </button>
        )}
        {at < ids.length - 1 && (
          <button type="button" class="slides-step is-after" onClick={() => go(ids[at + 1]!)} aria-label={`The slide after: ${names[ids[at + 1]!]}`} aria-keyshortcuts="ArrowRight" data-tip={names[ids[at + 1]!]} data-tip-key="→">
            <svg class="slides-chevron" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5.75 3.5 10.25 8l-4.5 4.5" />
            </svg>
          </button>
        )}
        <div class="slides-view" style={tall === null ? undefined : { height: `${tall}px` }}>
          <div class="slides-track" ref={track} onTransitionEnd={(event) => event.propertyName === 'opacity' && refreshClear()}>
            {ids.map((id, index) => (
              <section key={id} class={`slide ${id === homeId ? 'stage' : ''} ${index === at ? 'is-here' : index < at ? 'is-before' : 'is-after'}`} id={id === 'now' ? undefined : `obj-${id}`} data-slide={id} aria-hidden={id !== here} inert={id !== here} aria-live={id === homeId ? 'polite' : undefined}>
                {id === homeId ? (
                  home
                ) : (
                  <div class="stage-inner slide-inner">
                    {heading(id) && <p class="slide-objective">{heading(id)}</p>}
                    {slide(id)}
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
        </div>
        </div>
        <div class="slides-foot">
          {here === homeId ? (
            foot
          ) : (
            <button type="button" class="mg-button slides-back" onClick={() => go(homeId)}>
              {back}
            </button>
          )}
          {/* What the agent said, and what the person asked it, under the field (the owner, 2026-12-13): the
              question and the field keep their places, and a remark that comes as the person types moves nothing. */}
          {here === homeId && under}
        </div>
      </div>
    </div>
  );
}

/**
 * What was said since the person last answered, under the field: a quiet, compact block that comes in by presence. A
 * long one, or any where the window is short (slides.css), stands clamped ("Claude: All twelve together is a lot… ▸")
 * and opens in place on a click.
 */
function Remark({ who, text, kind }: { who: string; text: string; kind: 'agent' | 'person' }) {
  const [open, setOpen] = useState(false);
  const shown = usePresence(true, { kind: 'slide-down' });
  // Only where the window is short (slides.css) is it a button that opens; a button to the backdrop too, so a click on
  // it is never taken for a bubble passing behind (moon glass's inspector, which leaves a press on a button be).
  const [short, setShort] = useState(() => matchMedia(SHORT).matches);
  useEffect(() => {
    const query = matchMedia(SHORT);
    const heard = () => setShort(query.matches);
    query.addEventListener('change', heard);
    return () => query.removeEventListener('change', heard);
  }, []);
  // A long remark (over LONG_REMARK characters) stands as two lines with "more", in any window.
  const long = text.length > LONG_REMARK;
  const opens = short || long;
  return (
    <p
      {...presenceProps(shown, `remark said ${kind} ${open ? 'is-open' : ''} ${long ? 'is-long' : ''}`)}
      role={opens ? 'button' : undefined}
      tabIndex={opens ? 0 : undefined}
      onClick={() => opens && setOpen(!open)}
      onKeyDown={(event) => {
        if (opens && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          setOpen(!open);
        }
      }}
      aria-expanded={opens ? open : undefined}
    >
      <span class="remark-who">{who}</span>
      <span class="remark-text">{text}</span>
      {long && !open && <span class="remark-more">more</span>}
    </p>
  );
}

/** The question open now on its slide, its field in the foot below the slides. */
function Asking({ question, frame }: { question: Question; frame: (home: ComponentChildren, foot: ComponentChildren, question: Question) => ComponentChildren }) {
  const a = useAnswer(question);
  return (
    <>
      {frame(
        <>
          <Choices a={a} />
          <Unheard />
        </>,
        <AnswerField a={a} />,
        question,
      )}
    </>
  );
}

/**
 * The interview as slides, one objective a slide (and "Initial instructions" first), side by side in the column the
 * front screen's field is as wide as: the one where the interview stands is home, with the question open now; the
 * others show their answers (each with Edit) or what is to come. The steps bar, ← and → (with the field empty or not
 * focused), ‹ › and the dots slide to one; Esc and a new question come home. Nothing scrolls the questions vertically.
 */
export function Interview({ told, name, openSpec, openPrototype }: { told: Told; name: string; openSpec: () => void; openPrototype: () => void }) {
  const session = told.session;
  const root = useRef<HTMLDivElement>(null);
  const folded = useFolded('interview');
  // Drawn again once what was sent has sat unread long enough to say so (one timer, for that moment alone).
  const [, again] = useState(0);
  const pending = session ? owed(told, session.entries) : null;
  useEffect(() => {
    if (!pending || pending.read) return;
    const left = pending.late - Date.now();
    if (left <= 0) return;
    const timer = window.setTimeout(() => again((n) => n + 1), left + 100);
    return () => window.clearTimeout(timer);
  }, [pending?.late, pending?.read]);
  // The slide gone to, for the question open then: a new question (or phase) brings the interview home again.
  const [visit, setVisit] = useState<{ slide: string; during: string } | null>(null);
  const during = session ? `${session.id}:${session.state.open?.id ?? session.state.phase}` : '';
  const moves = useRef({ by: (_: number) => {}, home: () => {} });
  useEffect(() => {
    const away = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !root.current?.offsetParent) return;
      const at = document.activeElement;
      if (at?.closest('[role=dialog], .mg-scrim, .mg-palette, [role=tablist], .segments, select')) return;
      const typing = at instanceof HTMLTextAreaElement || at instanceof HTMLInputElement;
      if (event.key === 'Escape' && !typing) moves.current.home();
      else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !(typing && (at as HTMLInputElement).value !== '')) {
        event.preventDefault();
        moves.current.by(event.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', away);
    return () => window.removeEventListener('keydown', away);
  }, []);
  useAsked('edit', () => {
    // E: to the last answer given (what was begun with, before any), its Edit taking the keyboard.
    if (!session || !root.current?.offsetParent) return;
    const state = session.state;
    const last = state.questions.filter((one) => one.answer).sort((x, y) => y.answer!.seq - x.answer!.seq)[0];
    const target = last ? `q-${last.id}` : state.brief !== null ? 'start' : null;
    if (target) setVisit({ slide: target, during });
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-slide="${target}"] .past-change`)?.focus({ preventScroll: true }));
  });
  if (!session) return <div class="interview" ref={root} />;
  const state = session.state;
  const steps = state.steps ?? [];
  const open = state.open;
  // The slides in order: the initial instructions, then each objective's past questions (a slide each, `q-<id>`, as
  // their screens looked), home where the interview is (the objective it is at, or a slide of its own while there are
  // no objectives), and an objective with no question asked under it as a slide of its own.
  const homeId = steps.some((one) => one.id === state.step) ? state.step : 'now';
  const pastUnder = (step: { id: string; name: string }) => state.questions.filter((one) => under(state, step, one.step) && one.id !== open?.id && !state.queue.includes(one.id) && (one.answer || one.dropped)).map((one) => `q-${one.id}`);
  const ids = [...(state.brief !== null ? ['start'] : []), ...steps.flatMap((one) => [...pastUnder(one), ...(one.id === homeId || !pastUnder(one).length ? [one.id] : [])]), ...(homeId === 'now' ? ['now'] : [])];
  // The objective a slide belongs to, which the steps bar marks.
  const objectiveOf = (id: string) => (id.startsWith('q-') ? steps.find((step) => under(state, step, state.questions.find((one) => `q-${one.id}` === id)?.step ?? ''))?.id ?? null : id);
  const viewing = visit?.during === during && ids.includes(visit.slide) ? visit.slide : homeId;
  const at = ids.indexOf(viewing);
  const go = (id: string) => setVisit(id === homeId ? null : { slide: id, during });
  moves.current = { by: (by: number) => go(ids[Math.max(0, Math.min(ids.length - 1, at + by))]!), home: () => setVisit(null) };
  // An objective in the steps bar slides to it; "Approve the spec", to the spec once there is one.
  const jump = (step: string) => {
    if (step === 'start') return go('start');
    const objective = steps.find((one) => one.id === step);
    if (objective && /approve( the)? spec/i.test(objective.name) && state.spec) return openSpec();
    // An objective's first slide: its first past question, else its own.
    go(objective ? (pastUnder(objective)[0] ?? step) : step);
  };
  // With the column folded, each slide's heading says the objective it belongs to, as the steps bar would.
  const heading = (id: string) => {
    const objective = id === 'start' ? null : objectiveOf(id === 'now' ? state.step : id);
    const at = steps.findIndex((one) => one.id === objective);
    return at >= 0 ? `${at + 1} · ${steps[at]!.name}` : null;
  };
  const unsaid = new Set(state.says.filter((one) => state.unsaid.includes(one.id)).map((one) => one.seq));
  const lately = sinceLast(session.entries).filter((one) => !unsaid.has(one.seq));
  const now = headline(told, state, name, session.entries, Date.now());
  const stageKey = open ? open.id : `${state.phase}-${now.thinking}`;
  const said = lately.map((entry) =>
    entry.kind === 'say' ? <Remark key={entry.seq} who={told.agent?.name ?? 'Your agent'} text={entry.text} kind="agent" /> : entry.kind === 'message' ? <Remark key={entry.seq} who="You asked" text={entry.text} kind="person" /> : null,
  );
  const frame = (main: ComponentChildren, foot: ComponentChildren, question: Question | null) => (
    <Carousel
      ids={ids}
      names={Object.fromEntries(ids.map((id) => [id, id === 'start' ? 'Initial instructions' : id.startsWith('q-') ? (state.questions.find((one) => `q-${one.id}` === id)?.question ?? id) : id === homeId ? 'The question open now' : (steps.find((one) => one.id === id)?.name ?? 'Where the interview stands')]))}
      at={at}
      homeId={homeId}
      go={go}
      question={question}
      back={question ? 'Back to the current question' : 'Back to where the interview stands'}
      slide={(id) => <SlideOf told={told} id={id} />}
      heading={heading}
      foot={foot}
      under={said.some(Boolean) ? <div class="remarks">{said}</div> : null}
      home={
        <div class="stage-inner arrive" key={stageKey}>
          {heading(homeId) && <p class="slide-objective">{heading(homeId)}</p>}
          {main}
        </div>
      }
    />
  );
  const status = (
    <div class="status">
      <h1 class={`stage-title ${now.thinking ? 'thinking' : ''} ${now.nudge ? 'unheard' : ''}`}>
        {now.title}
        {now.nudge && (
          <>
            {' '}
            <NudgeCopy />
          </>
        )}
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
    </div>
  );
  const rail = (close?: () => void) => (
    <StepRail
      state={state}
      viewing={viewing === homeId ? null : viewing === 'start' ? 'start' : objectiveOf(viewing)}
      jump={(step) => {
        jump(step);
        close?.();
      }}
      label="Steps of the interview"
      start
      head={<ProjectHead state={state} />}
      foot={<ColumnFoot />}
    />
  );
  const number = steps.findIndex((one) => one.id === state.step) + 1;
  return (
    <div class={`with-rail interview-rail ${folded ? 'is-folded' : ''}`}>
      {folded ? (
        <FoldedColumn label="The project and its objectives" badge={number > 0 ? String(number) : undefined}>
          {(close) => <div onClick={(event) => (event.target as Element).closest('.column-item') && close()}>{rail(close)}</div>}
        </FoldedColumn>
      ) : (
        rail()
      )}
      <div class="interview is-slides" ref={root}>
        {open ? <Asking key={open.id} question={open} frame={frame} /> : frame(status, state.phase !== 'approved' && told.agent ? <Talk name={told.agent.name} /> : null, null)}
      </div>
    </div>
  );
}
