// The interview. The question open now is the page's headline, on the stage, with its choices and room for the
// person's own words; what the agent said since the person last spoke sits under the field. Above the stage, scrolled out of
// the way while a question is open, the whole interview so far, by objective (history.tsx); once the spec is out, it
// reads from the top.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Entry, Folded, Question } from '../shared/session.ts';
import type { Told } from './live.ts';
import { send, shown, upload, useFollowing, useTold } from './live.ts';
import { chosenView, listenViews } from './views.ts';
import { keepWords, TALK, usePicks, useWordsKept, wordsOf } from './drafts.ts';
import { nudgeAfterMs, previewAfterMs, previewTallest } from './look.ts';
import { Composer, FitText } from '../../moonglass/src/preact/index.ts';
import { AgentLine } from './agentline.tsx';
import { useNobody } from './connecting.tsx';
import { pressed } from '../shared/several.ts';
import { unanswered } from '../shared/taken.ts';
import type { Fitting } from '../shared/fitted.ts';
import { refitted, UNFITTED } from '../shared/fitted.ts';
import { Remark } from './remark.tsx';
import { Taken } from './taken.tsx';
import { stillMaking } from './shaping.tsx';
import { isApproval } from '../shared/steps.ts';
import { ServiceCards } from './services.tsx';
import { Waiting } from './waiting.tsx';
import { NudgeCopy, Unheard } from './unheard.tsx';
import type { ComposerProps, Sent } from '../../moonglass/src/preact/index.ts';
import { StepRail } from './steprail.tsx';
import { SlideOf, under } from './history.tsx';
import { useAsked } from './keys.tsx';
import { ColumnFoot, ProjectHead } from './column.tsx';
import { Carousel } from './carousel.tsx';
import { Folded as FoldedColumn, useFolded } from './fold.tsx';
import { PreviewBar } from './previewbar.tsx';
import { ofShown } from './palette.tsx';
import { isDesktop } from '../../moonglass/src/core/desktop.ts';
import { typesText } from '../../moonglass/src/core/keyboard.ts';
import { OnBody } from '../../moonglass/src/preact/onbody.tsx';
import { DESIGN_OWN, designable } from '../shared/design.ts';
import { DesignSlate, designedFiles } from './design.tsx';
import { isLong } from '../shared/choices.ts';
import { answerKeys, CHOICE, LongChoices, longKeys } from './longchoices.tsx';
import { AfterApproval } from './after.tsx';

type Revising = { chosen: string[]; text: string; done: () => void };

/**
 * A question being answered: what is chosen, the send, and the keys. Its choices (`Choices`) and its field
 * (`AnswerField`) stand apart on the interview's slides, where the field stays below them, for a question open now and for
 * an answer being changed alike. A click or a digit only selects; the answer goes when the person sends it (the composer's send or Enter,
 * or Enter on a choice): the choices, with the words. Words with no choice pressed are words, not the answer: they go
 * to the agent as a message under the question, which it judges before the question moves on (card argofab-29).
 * Alt+Shift+S skips.
 */
export function useAnswer(question: Question, revising?: Revising, where?: () => Promise<string>) {
  // Pressed here or in the drawer beside another view (argofab-88), the choices are the same ones.
  const [chosen, setChosen] = usePicks(revising ? null : question.id, revising?.chosen ?? []);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const choices = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const extra = useRef<() => string>(() => '');
  // A new question takes the keyboard only where the person was not typing elsewhere (the / field): its first choice
  // after an answer, so digits go on choosing; as the page loads, with nothing focused yet, the composer's field.
  useEffect(() => {
    const at = document.activeElement;
    const words = field.current?.querySelector<HTMLElement>('textarea');
    const here = Boolean(at && (choices.current?.closest('.interview, .card, .side-chat')?.contains(at) || field.current?.contains(at)));
    if (where && !here && at !== document.body) return;
    if (!revising && (!at || at === document.body) && words) words.focus({ preventScroll: true });
    else if (revising || !at || at === document.body || here) (choices.current?.querySelector<HTMLElement>(`${CHOICE}[aria-checked="true"]`) ?? choices.current?.querySelector<HTMLElement>(CHOICE) ?? words)?.focus({ preventScroll: true });
  }, [question.id]);

  // Reworded with other choices, a choice no longer offered is let go; what was typed stays.
  useEffect(() => setChosen((was) => was.filter((one) => question.options.includes(one) || one === DESIGN_OWN)), [question.options.join('|')]);
  // Where the choices carry pictures, a last one of the person's own drawing (argofab-40).
  const offered = designable(question) ? [...question.options, DESIGN_OWN] : question.options;

  /** Sends the answer: the choices given, the words and files of the composer; false where it failed, to keep them. */
  const answer = async (picked: string[], typed: string, files: File[] = [], skipped = false): Promise<boolean> => {
    if (sending) return false;
    // What was written and done on the services' cards goes with the composer's words (services.tsx).
    let text = skipped ? typed : [extra.current(), typed].filter((one) => one.trim()).join('\n') || (question.services && !picked.length ? 'None of these for now.' : '');
    // What was drawn goes as its shapes and a picture of them, the drawing itself an answer (argofab-40).
    const designed = !skipped && picked.includes(DESIGN_OWN);
    if (designed) {
      try {
        const made = designedFiles(question.id);
        files = [...files, ...made.files];
        text = [made.words, text].filter(Boolean).join('\n');
        picked = picked.filter((one) => one !== DESIGN_OWN);
      } catch (failed) {
        setError((failed as Error).message);
        return false;
      }
    }
    setSending(true);
    try {
      const ids = await Promise.all(files.map(upload));
      if (revising) {
        // A changed answer, from the objective it was asked under: it goes to the agent as one.
        await send('/api/revise', { question: question.id, chosen: picked, text, files: ids });
        setSending(false);
        revising.done();
      } else if (!skipped && !picked.length && !question.services && !designed) {
        await send('/api/message', { text, files: ids, during: question.id, where: await where?.() });
        setSending(false);
      } else {
        await send('/api/answer', { question: question.id, chosen: picked, text, skipped, files: ids });
        setChosen(() => []);
      }
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      setSending(false);
      return false;
    }
  };
  // A click only selects: a single choice is changed by a click on another and cleared by a second click on itself;
  // several are toggled. Nothing is sent until the person sends, with the composer's send or Enter.
  // Where the agent asked for one, the person may take more all the same (argofab-75): by Pick more than one, or with
  // Shift or Ctrl held. In a channel Mythwright takes one answer to such a question, and it is not offered.
  const [more, setMore] = useState((revising?.chosen.length ?? 0) > 1);
  const mayTake = question.multi || (!useTold()?.channel && question.options.length > 1);
  const several = question.multi || (mayTake && more);
  const choose = (option: string, add = false) => {
    if (add && mayTake) setMore(true);
    setChosen((was) => pressed(was, option, several || (add && mayTake), question.alone));
  };
  const takeMore = (on: boolean) => {
    setMore(on);
    if (!on) setChosen((was) => was.slice(0, 1));
  };
  const picked = useRef<string[]>([]);
  picked.current = chosen;
  /** Sends what is selected with the composer's words and files, through its send. */
  const submit = () => field.current?.querySelector<HTMLButtonElement>('.mg-composer-send:not(:disabled, [aria-disabled="true"])')?.click();
  const onKeyDown = (event: KeyboardEvent) => {
    if (longKeys(event, choices.current, chosen, choose, submit)) return;
    const typing = typesText(event.target as Element);
    if (event.altKey && event.shiftKey && event.code === 'KeyS') {
      event.preventDefault();
      void answer([], '', [], true);
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && question.services) {
      event.preventDefault();
      event.stopPropagation();
      submit();
    } else if (event.key === 'Enter' && !event.shiftKey && !typing && (event.target as Element).classList.contains('option')) {
      if (!chosen.length) return;
      event.preventDefault();
      submit();
    } else if (!typing && (/^[0-9]$/.test(event.key) || (event.shiftKey && /^Digit[0-9]$/.test(event.code))) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      // 1 to 9, and 0 for the tenth. The keyboard goes to the choice too, so what it shows is shown at once, as the
      // arrows and the pointer show it (card argofab-19).
      // With Shift it is taken beside what is chosen already.
      const digit = /^[0-9]$/.test(event.key) ? event.key : event.code.slice(-1);
      const at = digit === '0' ? 9 : Number(digit) - 1;
      const option = offered[at];
      if (option) {
        event.preventDefault();
        choose(option, event.shiftKey);
        choices.current?.querySelectorAll<HTMLButtonElement>('.option')[at]?.focus({ preventScroll: true });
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
  return { question, offered, revising, chosen, choose, several, mayTake, takeMore, error, sending, answer, picked, onKeyDown, choices, field, extra, submit };
}

export type Answering = ReturnType<typeof useAnswer>;

/** What a preview beside its choices leaves free under it on its slide, which ends over the chevrons (slides.css). */
const PREVIEW_SPARE = 12;

/** The size a prototype is drawn at beside a question, before it is made small to fit: a laptop's window. */
const SCREEN = { w: 1440, h: 900 };

/** How long a frame that has loaded has to say so (its page's own line, `argofab:shown`) before it is taken as the
 *  browser's error page, and how long one may take to load at all. */
const SAY_MS = 2_500;
const LOAD_MS = 12_000;

type Load = { again: number; tried: number; ok: boolean; failed: boolean; screen: boolean; fit: Fitting; timer?: ReturnType<typeof setTimeout> };

/**
 * Whether each thing a question shows has loaded (card argofab-18). A frame of no origin cannot be read from here, so
 * its page says when it has loaded (the server adds the line); one that loads and never says so holds the browser's
 * error page (a connection reset, as through WSL's forwarding of the panel's port), as one that never loads does. It
 * is tried again once by itself, a new request; then the panel says so in its own words, with Try again. A picture
 * says it by its own load and error.
 */
function useLoads(all: readonly string[]) {
  const [, setTick] = useState(0);
  const redraw = () => setTick((n) => n + 1);
  const loads = useRef(new Map<string, Load>());
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const of = (one: string): Load => {
    let load = loads.current.get(one);
    if (!load) loads.current.set(one, (load = { again: 0, tried: 0, ok: false, failed: false, screen: false, fit: UNFITTED }));
    return load;
  };
  const wait = (one: string, ms: number) => {
    const load = of(one);
    clearTimeout(load.timer);
    load.timer = setTimeout(() => missed(one), ms);
  };
  const missed = (one: string) => {
    const load = of(one);
    if (load.ok) return;
    clearTimeout(load.timer);
    if (load.tried < 1) {
      load.tried += 1;
      load.again += 1;
      wait(one, LOAD_MS);
    } else load.failed = true;
    redraw();
  };
  const shown = (one: string, screen = false, size?: { w: number; h: number; room: [number, number]; flows: boolean }) => {
    const load = of(one);
    clearTimeout(load.timer);
    load.ok = true;
    // How much it takes in the room it has, as its page measured it: the size it is laid out at, then scaled whole into
    // the box by (shared/fitted.ts).
    if (size) {
      const next = refitted(load.fit, size, { w: size.room[0], h: size.room[1] }, size.flows);
      if (next !== load.fit) {
        load.fit = next;
        redraw();
      }
    }
    // A whole editor (a page from a moon glass template, as its line says) is drawn as a screen, scaled into the box.
    if (load.failed || (screen && !load.screen)) {
      load.failed = false;
      load.screen ||= screen;
      redraw();
    }
  };
  // Each new thing shown is waited for from its first load.
  useEffect(() => {
    for (const one of all) if (!loads.current.has(one)) wait(one, LOAD_MS);
  }, [all.join('\n')]);
  useEffect(() => {
    const heard = (event: MessageEvent) => {
      const said = event.data as { type?: unknown; screen?: unknown; width?: unknown; height?: unknown; room?: unknown } | null;
      if (said?.type !== 'argofab:shown') return;
      const room = Array.isArray(said.room) && said.room.length === 2 && said.room.every((one) => typeof one === 'number' && one > 0) ? (said.room as [number, number]) : null;
      const size = room && typeof said.width === 'number' && typeof said.height === 'number' && said.width > 0 && said.height > 0 && said.width < 20000 && said.height < 20000 ? { w: said.width, h: said.height, room, flows: typeof said.screen === 'boolean' } : undefined;
      for (const [one, frame] of frames.current) if (frame.contentWindow && frame.contentWindow === event.source) shown(one, said.screen === true, size);
    };
    addEventListener('message', heard);
    return () => {
      removeEventListener('message', heard);
      for (const load of loads.current.values()) clearTimeout(load.timer);
    };
  }, []);
  return {
    /** Which load of it this is, for its address. */
    again: (one: string) => of(one).again,
    failed: (one: string) => of(one).failed,
    /** Whether its page said it is a whole editor. */
    screen: (one: string) => of(one).screen,
    /** Its natural size, as its page said it. */
    size: (one: string) => of(one).fit.size,
    /** The box is another size: each page is measured in it afresh. */
    refit: () => {
      for (const load of loads.current.values()) load.fit = UNFITTED;
      redraw();
    },
    frame: (one: string) => (at: HTMLIFrameElement | null) => void (at ? frames.current.set(one, at) : frames.current.delete(one)),
    /** A frame loaded: its page has a moment to say it is the one sent. */
    loaded: (one: string) => void (of(one).ok ? undefined : wait(one, SAY_MS)),
    shown,
    missed,
    /** Try again, pressed: a new request, and one more tried by itself after it. */
    retry: (one: string) => {
      const load = of(one);
      Object.assign(load, { failed: false, ok: false, tried: 0, again: load.again + 1 });
      wait(one, LOAD_MS);
      redraw();
    },
  };
}

/**
 * Holds what holds the question still while a frame of it takes the keyboard by itself (argofab-23): a page in a frame
 * that focuses a field of its own as it loads (an editor template does) makes the browser scroll every box around the
 * frame to show it, which took the question out of view. A scroll that comes with the keyboard inside the frame and no
 * wheel, key, touch or press of the person's just before it is put back; any of theirs is kept.
 */
function useHeldStill(box: { current: HTMLElement | null }) {
  useEffect(() => {
    const at = box.current;
    if (!at) return;
    const around: HTMLElement[] = [];
    for (let up = at.parentElement; up; up = up.parentElement) around.push(up);
    const kept = new Map(around.map((one) => [one, [one.scrollTop, one.scrollLeft] as const]));
    let theirs = 0;
    const touched = () => void (theirs = performance.now());
    const scrolled = (event: Event) => {
      const one = event.currentTarget as HTMLElement;
      const byFrame = at.contains(document.activeElement) && document.activeElement?.tagName === 'IFRAME' && performance.now() - theirs > 600;
      if (!byFrame) return void kept.set(one, [one.scrollTop, one.scrollLeft]);
      const [top, left] = kept.get(one) ?? [0, 0];
      if (one.scrollTop !== top || one.scrollLeft !== left) one.scrollTo({ top, left, behavior: 'instant' });
    };
    const inputs = ['wheel', 'keydown', 'pointerdown', 'touchstart'] as const;
    for (const kind of inputs) addEventListener(kind, touched, { capture: true, passive: true });
    for (const one of around) one.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      for (const kind of inputs) removeEventListener(kind, touched, { capture: true });
      for (const one of around) one.removeEventListener('scroll', scrolled);
    };
  }, []);
}

/**
 * What a question shows beside its choices (decision 0026): the visual the agent sent, or its prototype at an anchor,
 * each in its own sandboxed frame, loaded once and shown as it is pointed at. A picture is drawn as one. `said` names
 * the choice whose picture is shown, under it; none for the question's own.
 */
const LEAST_ROOM = 120;

export function Visuals({ showing, all, said = null, large = false, onLarge, design = null }: { showing: string | null; all: string[]; said?: string | null; large?: boolean; onLarge?: () => void; /** The slate in the pictures' place (Design your own, argofab-40). */ design?: ComponentChildren }) {
  const told = useTold();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Beside the choices, the box is no taller than the stage leaves under its top (and above what follows the choices),
  // so what it shows is never cut by the stage's foot (argofab-23); above the choices, the stylesheet's height holds.
  // Small until it is measured: a first drawing too tall for the stage would have the question set smaller for it, and
  // then larger again under the person's press.
  const [room, setRoom] = useState<number | null>(LEAST_ROOM);
  useLayoutEffect(() => {
    const at = box.current;
    if (!at) return;
    const upper = at.closest<HTMLElement>('.mg-stage-upper');
    const measure = () => {
      setSize({ w: at.clientWidth, h: at.clientHeight });
      // Seen large, it is as tall as that view is.
      if (at.closest('.is-large')) return setRoom(null);
      const shows = at.closest<HTMLElement>('.q-shows');
      const options = shows?.querySelector<HTMLElement>('.options')?.getBoundingClientRect();
      // The whole of it, the bar of tools over the picture too: with one, the picture takes what is left.
      const here = (at.closest('.q-preview') ?? at).getBoundingClientRect();
      if (!upper || !shows || !options || options.left < here.right - 1) return setRoom(null);
      // What stands over it and under it on its slide, however far down the stage the slide stands (argofab-91).
      const inner = at.closest('.stage-inner, .slide-inner')?.getBoundingClientRect() ?? here;
      const after = Math.max(0, inner.bottom - shows.getBoundingClientRect().bottom);
      // Its slide ends sooner than the stage, over the chevrons beside it (slides.css), and begins at the first line.
      const slide = at.closest('.mg-stage-slide');
      const floor = Math.min(upper.getBoundingClientRect().bottom, slide?.getBoundingClientRect().bottom ?? Infinity);
      const first = slide ? slide.getBoundingClientRect().top + parseFloat(getComputedStyle(slide).paddingTop) : inner.top;
      setRoom(Math.floor(floor - PREVIEW_SPARE - first - (here.top - inner.top) - after));
    };
    const seen = new ResizeObserver(measure);
    seen.observe(at);
    if (upper) seen.observe(upper);
    // The question over it wraps as the window narrows, and moves it down.
    const question = at.closest('.card-choices')?.querySelector('.card-question');
    if (question) seen.observe(question);
    return () => seen.disconnect();
  }, []);
  const loads = useLoads(all);
  useLayoutEffect(() => loads.refit(), [size.w, size.h]);
  useHeldStill(box);
  // Open alone, for a picture shown at under half its size: a new tab in a browser; in the panel's own window, which
  // opens no tab, the picture whole over the window, as the prototype's was (argofab-26).
  const [whole, setWhole] = useState<string | null>(null);
  const openWhole = (address: string) => (isDesktop() ? setWhole(address) : window.open(address, '_blank', 'noopener,noreferrer'));
  useEffect(() => {
    if (!whole) return;
    const key = (event: KeyboardEvent) => event.key === 'Escape' && setWhole(null);
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [whole]);
  const session = told?.session;
  if (!session) return null;
  // The address, with which load it is (a frame tried again is a new request, never the error page kept).
  const src = (one: string) => {
    const again = loads.again(one) ? `&again=${loads.again(one)}` : '';
    return one.startsWith('visual:') ? `${shown(`/visual/${session.id}/${encodeURIComponent(one.slice('visual:'.length))}`, 'frames')}${again}` : `${shown(`/prototype/${session.id}/${session.state.prototype?.version ?? 1}`, 'frames')}${again}${one.includes('#') ? one.slice(one.indexOf('#')) : ''}`;
  };
  // The prototype is a whole screen: drawn at a screen's size and made small to fit, so it is laid out as it would
  // be, never squeezed into the box; one not shown keeps its size, hidden, so it never runs at none.
  const scale = Math.min(size.w / SCREEN.w, size.h / SCREEN.h) || 0;
  const fitted = (one: string) => ({ width: `${SCREEN.w}px`, height: `${SCREEN.h}px`, transform: `scale(${scale})`, left: `${(size.w - SCREEN.w * scale) / 2}px`, top: `${(size.h - SCREEN.h * scale) / 2}px`, visibility: one === showing ? 'visible' : 'hidden' });
  // A whole screen (the prototype, a template drawn as a choice would make it, or any page that says it is a template's
  // editor, whatever the agent named it) is laid out at a screen's size and scaled whole into the box, one at a time;
  // a visual made for the question fills the box (argofab-23).
  const screen = (one: string) => one.startsWith('prototype') || one.startsWith('visual:template-') || loads.screen(one);
  // A visual made for the question is laid out at its natural size and, where that is larger than the box either way,
  // scaled whole into it and centred, never scrolled and never cut (argofab-41); one that fits fills the box as before.
  const scaled = (one: string) => {
    const natural = loads.size(one);
    if (!natural || !size.w || !size.h || (natural.w <= size.w + 1 && natural.h <= size.h + 1)) return null;
    const by = Math.min(size.w / natural.w, size.h / natural.h);
    return { by, style: { position: 'absolute', maxWidth: 'none', transformOrigin: '0 0', width: `${natural.w}px`, height: `${natural.h}px`, transform: `scale(${by})`, left: `${(size.w - natural.w * by) / 2}px`, top: `${(size.h - natural.h * by) / 2}px` } };
  };
  const small = showing && !screen(showing) ? scaled(showing) : null;
  // A frame not shown is hidden and inert: it takes no focus, so nothing in it can scroll the question away.
  const away = (one: string) => one !== showing || loads.failed(one);
  // Above it, the bar of tools for what is shown (decision 0040): its colours first.
  return (
    <div class="q-preview" style={room !== null && !large ? { '--preview-h': `${Math.max(LEAST_ROOM, Math.min(previewTallest(), room))}px` } : undefined}>
      <PreviewBar box={box} showing={showing} />
      <div class={`q-visual ${design ? 'is-designing' : ''}`} aria-live="polite" ref={box}>
        {design}
        {onLarge && (
          <button type="button" class="q-visual-large" aria-pressed={large} onClick={onLarge} aria-label={large ? 'Back to the question' : 'See it large'} data-tip={large ? 'Back to the question' : 'See it large'} data-tip-key={large ? 'Esc' : 'V'}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d={large ? 'M6.5 2.5v4h-4M9.5 13.5v-4h4' : 'M9.5 2.5h4v4M6.5 13.5h-4v-4'} />
            </svg>
          </button>
        )}
        {all.map((one) =>
          /\.(png|jpe?g|webp|gif)$/i.test(one) ? (
            <img key={one} src={src(one)} alt="" hidden={one !== showing || loads.failed(one)} data-visual={one} onLoad={() => loads.shown(one)} onError={() => loads.missed(one)} />
          ) : (
            <iframe
              key={one}
              ref={loads.frame(one)}
              onLoad={() => loads.loaded(one)}
              class={screen(one) ? 'q-visual-screen' : undefined}
              src={src(one)}
              title="What this question shows"
              sandbox="allow-scripts"
              referrerpolicy="no-referrer"
              style={screen(one) ? { ...fitted(one), ...(away(one) ? { visibility: 'hidden' } : {}) } : scaled(one)?.style}
              data-scaled={!screen(one) && scaled(one) ? String(Math.round(scaled(one)!.by * 100) / 100) : undefined}
              hidden={!screen(one) && away(one)}
              inert={away(one)}
              aria-hidden={away(one)}
              tabIndex={away(one) ? -1 : 0}
              data-visual={one}
              data-screen={screen(one) || undefined}
              data-of={one.startsWith('prototype') || /\.html?$/i.test(one) ? ofShown(one) : undefined}
            />
          ),
        )}
        {!showing && <p class="q-visual-hint">Point at a choice to see it.</p>}
        {small && small.by < 0.5 && !loads.failed(showing!) && (
          // Shown at under half its size: said, with a way to see it whole.
          <p class="q-visual-small">
            At {Math.round(small.by * 100)}% of its size.{' '}
            <button type="button" class="mg-button quiet" onClick={() => openWhole(`${src(showing!)}&whole=1`)}>
              Open alone ↗
            </button>
          </p>
        )}
        {whole && (
          <OnBody>
          <div class="prototype-alone" role="dialog" aria-label="The picture alone">
            <div class="prototype-alone-bar">
              <span>The picture, whole</span>
              <button class="mg-button" onClick={() => setWhole(null)} autoFocus title="Back (Esc)">
                Back
              </button>
            </div>
            <iframe class="prototype-alone-frame" title="The picture, whole" src={whole} sandbox="allow-scripts" referrerpolicy="no-referrer" />
          </div>
          </OnBody>
        )}
        {showing && loads.failed(showing) && (
          // Never the browser's error page: the panel's own words, and a way to try again (card argofab-18).
          <div class="q-visual-failed" role="alert">
            <p>This picture could not be shown.</p>
            <button type="button" class="mg-button" onClick={() => loads.retry(showing)}>
              Try again
            </button>
          </div>
        )}
        {showing && said && <p class="q-visual-said">{said}</p>}
      </div>
    </div>
  );
}

/**
 * Beside a preview the choices are one narrow column, each on one line (slides.css): one too long for it ends in an
 * ellipsis and a tip. Above 80 characters it wraps in the choice instead.
 */
export function useCutTips(on: boolean, options: readonly string[]) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const at = list.current;
    if (!at || !on) return;
    const tip = () => {
      for (const one of at.querySelectorAll<HTMLElement>('.option')) {
        const text = one.querySelector<HTMLElement>('.option-text');
        const words = text?.textContent ?? '';
        one.toggleAttribute('data-wrap', words.length > 80);
        if (text && words.length <= 80 && text.scrollWidth > text.clientWidth + 1) one.dataset.tip = words;
        else delete one.dataset.tip;
      }
    };
    tip();
    const seen = new ResizeObserver(tip);
    seen.observe(at);
    return () => seen.disconnect();
  }, [on, options.join('|')]);
  return list;
}

/**
 * The picture seen large with its choices at hand (argofab-74): over the whole page while it is, the same element in
 * the browser's top layer, never drawn again elsewhere, so a page in it goes on from where it was. V and the button on
 * it turn it; Esc, or the question answered, comes back.
 */
function useLarge() {
  const [large, setLarge] = useState(false);
  const shown = useRef<HTMLDivElement>(null);
  const toggle = () => setLarge((was) => !was);
  useAsked('preview', () => shown.current?.getClientRects().length && !shown.current.closest('[inert]') && toggle());
  useLayoutEffect(() => {
    const at = shown.current;
    if (!large || !at) return;
    at.popover = 'manual';
    at.showPopover();
    const back = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setLarge(false);
    };
    window.addEventListener('keydown', back, true);
    return () => {
      window.removeEventListener('keydown', back, true);
      at.popover = null;
    };
  }, [large]);
  return { large, toggle, shown };
}

/**
 * The choice last looked at, by its place; none before any is, and none again for another question. The keys look at
 * once. The pointer looks once it has rested on a choice for look.toml's `preview_after`: crossing one on the way to
 * the preview is no rest, however slow, while the pointer heads for the preview rather than along the list.
 */
function useLooked(question: string) {
  const [at, setAt] = useState<{ question: string; choice: number } | null>(null);
  const rest = useRef<{ choice: number; timer: number; x: number; y: number } | null>(null);
  const off = () => {
    window.clearTimeout(rest.current?.timer);
    rest.current = null;
  };
  useEffect(() => off, []);
  const look = (choice: number) => {
    off();
    setAt({ question, choice });
  };
  const over = (choice: number, event: MouseEvent) => {
    const was = rest.current;
    if (was?.choice === choice) {
      // Where the preview is, seen from the choices: at their side, or above them in a narrow window.
      const shows = (event.currentTarget as HTMLElement).closest('.q-shows');
      const preview = shows?.querySelector('.q-visual')?.getBoundingClientRect();
      const here = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const [dx, dy] = [event.clientX - was.x, event.clientY - was.y];
      if (Math.abs(dx) + Math.abs(dy) < 3) return;
      const beside = preview && preview.right <= here.left + 1;
      const heading = preview && (beside ? -dx > Math.abs(dy) : -dy > Math.abs(dx));
      was.x = event.clientX;
      was.y = event.clientY;
      if (!heading) return;
    }
    off();
    rest.current = { choice, x: event.clientX, y: event.clientY, timer: window.setTimeout(() => look(choice), previewAfterMs()) };
  };
  return { looked: at?.question === question ? at.choice : null, look, over, off };
}

/** The question, why it matters and its choices; beside them, what it shows, where it shows something. */
export function Choices({ a }: { a: Answering }) {
  const { question, chosen } = a;
  // What is shown: the choice last looked at (rested on by the pointer, or reached by the keys), which stays until
  // another is, so the pointer can go into the preview (argofab-72); before any is, the last chosen with a visual of
  // its own, else the question's own, else the first choice's. Which choice that is is said under it, and marked on it.
  // Asked again in place with another picture, that one is shown, whatever the pointer was left on.
  const { looked, look, over, off } = useLooked(`${question.id} ${question.show ?? ''}`);
  const { large, toggle, shown } = useLarge();
  const shows = question.shows ?? [];
  const chosenAt = chosen.map((one) => question.options.indexOf(one)).filter((at) => shows[at]).at(-1) ?? null;
  // With none pointed at or chosen, the first choice with a picture is previewed, never marked chosen (argofab-38):
  // the box is never blank where the choices carry pictures and the question has none of its own.
  const first = shows.findIndex(Boolean);
  const resting = chosenAt ?? (question.show || first < 0 ? null : first);
  // A choice looked at with no picture of its own shows the question's, where it has one.
  const from = looked === null || looked >= question.options.length ? resting : shows[looked] ? looked : question.show ? null : resting;
  const showing = (from !== null ? shows[from] : null) || question.show || null;
  const said = from !== null ? (question.options[from] ?? null) : null;
  const all = [...new Set([question.show, ...shows].filter((one): one is string => Boolean(one)))];
  // Beside a preview the choices are one narrow column, each on one line: one too long for it ends in an ellipsis,
  // its whole words in a tip (and, being its text, to a screen reader).
  const list = useCutTips(all.length > 0, a.offered);
  const session = useTold()?.session;
  const options = question.options.length > 0 && (
    // A long list is a grid of compact tiles, wider than the column: one column up to four, two up to eight, three
    // past that, as the room allows (slides.css); beside a preview, always one.
    <div ref={list} class={`options cols-${all.length || question.options.length <= 4 ? 1 : question.options.length <= 8 ? 2 : 3}`} role={a.several ? 'group' : 'radiogroup'} aria-labelledby={`q-${question.id}`}>
      {a.offered.map((option, at) => {
        const key = chosen.includes(option) ? '✓' : at < 9 ? String(at + 1) : at === 9 ? '0' : '';
        return (
          <button
            key={option}
            class="option"
            role={a.several ? 'checkbox' : 'radio'}
            aria-checked={chosen.includes(option)}
            disabled={a.sending}
            data-shown={all.length > 0 && from === at && !chosen.includes(DESIGN_OWN) ? 'true' : undefined}
            onClick={(event) => a.choose(option, event.shiftKey || event.ctrlKey || event.metaKey)}
            onMouseEnter={(event) => over(at, event)}
            onMouseMove={(event) => over(at, event)}
            onMouseLeave={off}
            onFocus={() => look(at)}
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
  // Under the choices: beside a preview, in their column, so it takes no room from the preview.
  const hint = question.multi ? (
    <div class="card-hint">Choose any that apply.</div>
  ) : (
    a.mayTake && (
      <button type="button" class="card-hint card-more" aria-pressed={a.several} onClick={() => a.takeMore(!a.several)} data-tip={a.several ? 'Back to one answer' : 'Or hold Shift as you press a choice or its number'}>
        {a.several ? 'Choose any that apply. Pick one only' : 'Pick more than one'}
      </button>
    )
  );
  return (
    <div class="card-choices" ref={a.choices} onKeyDown={a.onKeyDown}>
      <FitText as="h1" class="card-question" id={`q-${question.id}`}>
        {question.question}
      </FitText>
      {question.reasked && <p class="card-reasked">Asked again: {question.reasked}</p>}
      {question.why && <p class="card-why">{question.why}</p>}
      {question.services ? (
        <ServiceCards a={a} services={question.services} />
      ) : all.length > 0 ? (
        <div class={`q-shows ${large ? 'is-large' : ''}`} ref={shown}>
          <Visuals showing={showing} all={all} said={said} large={large} onLarge={toggle} design={chosen.includes(DESIGN_OWN) && session ? <DesignSlate question={question} session={session.id} /> : null} />
          {options}
          {hint}
        </div>
      ) : isLong(question) ? (
        <LongChoices question={question} chosen={chosen} several={a.several} onChoose={a.choose} onSeveral={!question.multi && a.mayTake ? a.takeMore : undefined} disabled={a.sending} />
      ) : (
        options
      )}
      {!all.length && !question.services && !isLong(question) && hint}
    </div>
  );
}

/** The answer's field: moon glass's composer in the front screen's glass, with the agent over its right end. */
export function AnswerField({ a, beside = false, actions }: { a: Answering; /** In the drawer beside another view (chat.tsx). */ beside?: boolean; /** What its + offers besides files. */ actions?: ComposerProps['actions'] }) {
  const { question, chosen } = a;
  useFollowing(listenViews, chosenView);
  useWordsKept(a.field, question.id, !a.revising && (chosenView() === 'interview') !== beside);
  const { end, lines, onKeyDownCapture: connect } = useNobody(a.field, useTold(), chosen.length > 0 || Boolean(question.services));
  return (
    <>
      <div class={`connects ${beside ? '' : 'glass'}`} ref={a.field} onKeyDown={a.onKeyDown} onKeyDownCapture={(event) => answerKeys(event, connect, a.choices.current)}>
        <AgentLine />
        <Composer
          look={beside ? 'plain' : 'glass'}
          key={question.id}
          initial={a.revising?.text ?? wordsOf(question.id)}
          onText={a.revising ? undefined : (text) => keepWords(question.id, text)}
          label="Your answer, in your own words"
          actions={actions}
          end={end}
          placeholder={question.options.length ? (chosen.length ? 'Add your own words, or send' : 'Or answer in your own words') : 'Your answer'}
          disabled={a.sending}
          mayBeEmpty={chosen.length > 0 || Boolean(question.services)}
          onSend={({ text, files }: Sent) => a.answer(a.picked.current, text, files)}
        />
        {lines}
      </div>
      {a.error && <p class="error">{a.error}</p>}
    </>
  );
}

/** What the agent said, and what the person asked it, since the person last answered or approved. */
function sinceLast(entries: readonly Entry[]): Entry[] {
  const last = entries.findLastIndex((one) => one.kind === 'answer' || one.kind === 'taken' || one.kind === 'approved' || one.kind === 'changes' || one.kind === 'started' || one.kind === 'brief');
  return entries.slice(last + 1).filter((one) => one.kind === 'say' || one.kind === 'message');
}

/** What the agent does that the person reads: until one of these comes after what they sent, the agent owes them. */
const ANSWERING = new Set(['ask', 'say', 'spec', 'prototype', 'reword', 'pin-reply', 'taken']);
const SENDING = new Set(['answer', 'message', 'brief', 'rebrief', 'changes', 'revise', 'pin', 'pin-reply']);
const GOING_ON = new Set(['approved', 'plan', 'team', 'setup', 'building']);

/** Whether the agent owes the person a reply: what they sent last, whether the agent has read it, and when the panel
 *  says it sat unread too long (`nudge_after`). */
function owed(told: Told, entries: readonly Entry[]) {
  const sent = entries.findLast((one) => one.from === 'person' && SENDING.has(one.kind));
  const answered = entries.findLast((one) => one.from === 'agent' && ANSWERING.has(one.kind));
  if (!sent) return null;
  // What it has not read it has not answered: a reply to what came before may land after it (argofab-39).
  const read = (told.read ?? 0) >= sent.seq;
  // A word of its own answers what was written to it; after an answer it goes on to the next question, and while it is
  // at that it owes one still (argofab-76).
  const onlySaid = answered?.kind === 'say' && told.working && (sent.kind === 'answer' || sent.kind === 'brief' || sent.kind === 'rebrief' || sent.kind === 'changes');
  if (read && answered && answered.seq > sent.seq && !onlySaid) return null;
  // With the spec out, an agent that read it and waits again has nothing to add: the spec is the person's to answer.
  const phase = told.session?.state.phase;
  if (read && told.waiting && phase === 'spec') return null;
  // After approval, one that read it owes nothing once it is not at work, nor once the person went on to something else
  // (approved, changed the team, pressed Build): what it does then is seen where it is.
  if (read && phase === 'approved' && (told.waiting || !(told.atWork ? told.atWork.length : told.working) || entries.some((one) => one.from === 'person' && one.seq > sent.seq && GOING_ON.has(one.kind)))) return null;
  return { read, late: Date.parse(sent.at) + nudgeAfterMs() };
}

/**
 * The stage's one voice where no question is open: where the interview stands, and what became of what the person
 * sent: sent; the agent working on it (it read it and is at work, or it listens); read by an agent gone quiet since; or,
 * unread past `nudge_after` with the agent neither listening nor at work, that it isn't listening, with a nudge to copy.
 */
function headline(told: Told, state: Folded, entries: readonly Entry[], now: number): { title: string; sub: string; busy: boolean; thinking: boolean; nudge?: boolean } {
  const agent = told.agent?.name ?? 'Your agent';
  const plain = (title: string, sub = '', busy = false) => ({ title, sub, busy, thinking: false });
  const pending = owed(told, entries);
  if (pending && !told.agent) return plain('Sent. It waits for your agent.', 'Whichever agent you connect reads it first.');
  if (pending) {
    if (!pending.read && !told.listening && !told.working && now >= pending.late) return { title: `${agent} isn't listening.`, sub: '', busy: false, thinking: false, nudge: true };
    // In a channel the agent's own ⏳ says whether it is at work (argofab-31); else it read it, or it listens.
    const working = told.atWork ? told.atWork.length > 0 : (pending.read && told.working) || told.listening;
    const sub = working ? `${agent} is working on it.` : pending.read && !told.atWork && !told.channel ? `${agent} read it, and has been quiet since.` : told.atWork ? `It waits for ${agent}'s next turn.` : 'It reads it the moment it next listens.';
    if (state.phase === 'changes') return { title: `${agent} is making your changes`, sub, busy: true, thinking: true };
    return { title: `Sent to ${agent}`, sub, busy: true, thinking: true };
  }
  // Where the build stands is said in its place (after.tsx).
  if (state.phase === 'approved') return plain('Approved.');
  if (state.phase === 'spec' && state.prototype) return plain('The spec and a prototype are ready.', 'Read the spec, try the prototype, then approve them, or say what should change.');
  if (state.phase === 'spec') return plain('The spec is ready.', 'Read it, then approve it, or say what should change. Your agent may add a prototype to try.');
  if (!state.questions.length && !told.waiting && told.agent) return { title: `${agent} is thinking`, sub: '', busy: true, thinking: true };
  return plain('Your turn.');
}

/**
 * With no question open, the same composer stays in its place: what is sent there reaches the agent as something the
 * person wrote to it. `/` brings the keyboard here (or to the question's composer, when one is open).
 */
function Talk({ name }: { name: string }) {
  const [error, setError] = useState('');
  const holder = useRef<HTMLDivElement>(null);
  useFollowing(listenViews, chosenView);
  useWordsKept(holder, TALK, chosenView() === 'interview');
  const told = useTold();
  const { end, lines, onKeyDownCapture } = useNobody(holder, told);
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
    <div class="talk glass connects" ref={holder} onKeyDownCapture={onKeyDownCapture}>
      <AgentLine />
      <Composer look="glass" end={end} label={`Write to ${name}`} placeholder="Ask a question or suggest a change" initial={wordsOf(TALK)} onText={(text) => keepWords(TALK, text)} onSend={say} />
      {lines}
      {error && <p class="error">{error}</p>}
    </div>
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
export function Interview({ told, openSpec, openPrototype }: { told: Told; openSpec: () => void; openPrototype: () => void }) {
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
      // With the composer under every slide, an empty one is no reason to stay.
      if (event.key === 'Escape' && !(typing && (at as HTMLInputElement).value !== '')) moves.current.home();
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
    // Edit stands by the words, once the slide is in view.
    requestAnimationFrame(() => requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('.slide.is-here .past-change')?.focus({ preventScroll: true })));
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
  // The objectives every interview ends with have slides once the spec is approved, not before (they stand dim).
  const slided = steps.filter((one) => !one.fixed || state.phase === 'approved');
  const ids = [...(state.brief !== null ? ['start'] : []), ...slided.flatMap((one) => [...pastUnder(one), ...(one.id === homeId || !pastUnder(one).length ? [one.id] : [])]), ...(homeId === 'now' ? ['now'] : [])];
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
    if (objective && isApproval(objective) && state.spec) return openSpec();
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
  const now = headline(told, state, session.entries, Date.now());
  // While it is the agent's turn the stage itself says what was sent and what came back (waiting.tsx).
  const sent = session.entries.findLast((one) => one.from === 'person' && SENDING.has(one.kind));
  const making = stillMaking(told);
  const onAgent = Boolean(!open && sent && state.brief !== null && (making || (pending && (now.busy || now.nudge))));
  const stageKey = open ? open.id : `${state.phase}-${now.thinking}`;
  const said = lately.map((entry) =>
    entry.kind === 'say' ? <Remark key={entry.seq} who={told.agent?.name ?? 'Your agent'} text={entry.text} kind="agent" /> : entry.kind === 'message' ? <Remark key={entry.seq} who="You said" text={entry.text} kind="person" /> : null,
  );
  // What became of the last thing written, under it, until the agent has answered it.
  const waiting = unanswered(session.entries);
  if (waiting && lately.some((one) => one.seq === waiting.seq)) said.push(<Taken key={`taken-${waiting.seq}`} told={told} entry={waiting} />);
  const frame = (main: ComponentChildren, foot: ComponentChildren, question: Question | null) => (
    <Carousel
      ids={ids}
      names={Object.fromEntries(ids.map((id) => [id, id === 'start' ? 'Initial instructions' : id.startsWith('q-') ? (state.questions.find((one) => `q-${one.id}` === id)?.question ?? id) : id === homeId ? 'The question open now' : (steps.find((one) => one.id === id)?.name ?? 'Where the interview stands')]))}
      at={at}
      homeId={homeId}
      go={go}
      question={question}
      back={question ? 'Back to the question' : 'Back to where the interview stands'}
      slide={(id) => <SlideOf told={told} id={id} />}
      heading={heading}
      foot={foot}
      under={said.some(Boolean) && !onAgent ? <div class="remarks">{said}</div> : null}
      home={
        <div class="stage-inner arrive" key={stageKey}>
          {heading(homeId) && <p class="slide-objective">{heading(homeId)}</p>}
          {main}
        </div>
      }
    />
  );
  // Waiting on the agent: what it heard, what it is at and what is known so far, in the status' place (waiting.tsx).
  const status = onAgent && (making || !now.nudge) ? (
    <Waiting told={told} state={state} entries={session.entries} sent={sent!} gone={false} go={go} add={() => root.current?.querySelector<HTMLElement>('.slides-field-home .mg-composer-field')?.focus({ preventScroll: true })} />
  ) : onAgent ? (
    <Waiting told={told} state={state} entries={session.entries} sent={sent!} gone go={go} add={() => undefined} />
  ) : state.phase === 'approved' ? (
    <AfterApproval told={told} />
  ) : (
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
      session={session.id}
      held={Boolean(told.channel?.held)}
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
        {open ? <Asking key={open.id} question={open} frame={frame} /> : frame(status, <Talk name={told.agent?.name ?? 'your agent'} />, null)}
      </div>
    </div>
  );
}
