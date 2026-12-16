// The played simulation of the prototype (argofab-49): the agent writes, with each version, a tour of it as the person
// would use it (`argofab simulation`), and the panel plays it with moon glass's tour (its decision 0165) over a fresh
// copy of that version: the frame of no origin bridged by the tour's own script, which the server writes in (`?tour=1`),
// so nothing pressed there reaches the session or the Prototype view's own frame.
//
// It is offered, not sprung (argofab-80): once for a version, a small card on the page the person is on asks, never while
// they write or have a comment open, and nothing moves until they say so (look.toml's `simulation`, or the same in Help
// and settings: ask, always, never). ▶ Play simulation beside "Spec · version N" (P) plays it whenever. Played, the
// Prototype view comes first, still; the copy stands over its frame exactly, so nothing shifts; then the rest dims, and
// the first stop. When it ends or is left the light goes out and the person is back where they were, and where it was
// left is told to the agent (`played`). With motion off each is a plain step.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Tour } from '../../moonglass/src/core/tour.ts';
import type { TourPage } from '../../moonglass/src/preact/index.ts';
import { framedTourPage, TourPlayer } from '../../moonglass/src/preact/index.ts';
import type { Folded } from '../shared/session.ts';
import type { SimulationWhen } from '../shared/simulation.ts';
import { SIMULATION_WHENS, tourSaid, unoffered } from '../shared/simulation.ts';
import { ask, useAsked } from './keys.tsx';
import type { Meta, Told } from './live.ts';
import { send, shown as addressed } from './live.ts';
import { simulationSaid } from './look.ts';
import { animationsOff } from './motion.ts';
import { stillMaking } from './shaping.tsx';
import type { ViewId } from './views.ts';
import { choose, chosenView, listenViews } from './views.ts';

/** What plays now, and where the person was as it began; and who listens. */
let playing: { version: number; from: ViewId } | null = null;
const heard = new Set<() => void>();
const tell = () => heard.forEach((one) => one());

/** Plays the simulation of a version of the prototype, over the Prototype view. */
export function playSimulation(version: number): void {
  if (playing) return;
  playing = { version, from: chosenView() };
  choose('prototype');
  tell();
}

/** The version whose simulation ▶ Play simulation plays: the latest prototype's, the one shown beside the spec. */
export function playable(state: Folded): { version: number; tour: Tour | null } | null {
  const version = state.prototype?.version;
  if (!version) return null;
  return { version, tour: state.simulations?.[String(version)] ?? null };
}

// What this browser keeps: the person's word on being asked, over look.toml's, and which versions were asked about.
const WHEN = 'panel.simulation';
const ASKED = 'panel.simulation-asked';
const NOTED = 'panel.simulation-noted';

export function simulationWhen(): SimulationWhen {
  const kept = localStorage.getItem(WHEN) ?? simulationSaid();
  return SIMULATION_WHENS.find((one) => one === kept) ?? 'ask';
}

export function chooseSimulationWhen(next: SimulationWhen): void {
  localStorage.setItem(WHEN, next);
  tell();
}

export function listenSimulation(one: () => void): () => void {
  heard.add(one);
  return () => void heard.delete(one);
}

const asked = (): string[] => (localStorage.getItem(ASKED) ?? '').split(' ').filter(Boolean);
const keepAsked = (session: string, version: number) => localStorage.setItem(ASKED, [...asked().slice(-40), `${session}/${version}`].join(' '));

/** Whether the person is in the middle of something an offer would come across: words in a field they are in, a comment
 *  open or being placed, a dialog, a menu. */
function busy(): boolean {
  const at = document.activeElement;
  const writing = at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && at.type === 'text') ? at.value.trim() !== '' : at instanceof HTMLElement && at.isContentEditable;
  return writing || Boolean(document.querySelector('.mg-pin-dialog, .mg-pin.is-open, .mg-button[aria-pressed="true"], .mg-menu-layer, .mg-scrim, .mg-palette, [aria-modal="true"]'));
}

/** ▶ Play simulation, beside the version of the spec and of the prototype: there always, disabled with why where there is nothing to play. */
export function PlayButton({ state }: { state: Folded }) {
  const one = playable(state);
  const why = !one ? 'There is no prototype yet to play a simulation of' : !one.tour ? `Your agent has written no simulation of prototype version ${one.version} yet` : '';
  return (
    <button
      type="button"
      class="mg-button quiet play-simulation"
      aria-disabled={why ? 'true' : undefined}
      data-tip={why || `Play the simulation of prototype version ${one!.version}`}
      data-tip-key="P"
      onClick={() => !why && playSimulation(one!.version)}
    >
      <svg class="run-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M5 3.5v9l7.5-4.5z" />
      </svg>
      Play simulation
    </button>
  );
}

/** How long the offer waits for a still moment, and the line after Not now stands. */
const SETTLES_MS = 600;
const NOTED_MS = 7_000;

/** The offer: a small card at the foot of the page the person is on. Enter takes it and Esc puts it away, wherever the
 *  keyboard is but in words, a choice or a button; the keyboard itself is never taken. */
function Offer({ title, said, show, use, later, look }: { title: string; said: string; show: () => void; use: () => void; later: () => void; look: () => void }) {
  const acts = useRef({ show, later });
  acts.current = { show, later };
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || (event.key !== 'Enter' && event.key !== 'Escape') || busy()) return;
      const at = event.target instanceof Element ? event.target : null;
      if (at?.closest('button, a, select, summary, [role=radio], [role=checkbox], [role=tab], [role=menuitem], [role=dialog]')) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') acts.current.show();
      else acts.current.later();
    };
    window.addEventListener('keydown', keys, true);
    return () => window.removeEventListener('keydown', keys, true);
  }, []);
  return (
    <section class="simulation-offer arrive" role="status" aria-label="A tour of the prototype">
      <p class="simulation-offer-title">{title} is ready. Take a short tour? <span class="simulation-offer-said">{said}</span></p>
      <div class="simulation-offer-acts">
        <button type="button" class="mg-button primary" onClick={show} aria-keyshortcuts="Enter">
          Show me <kbd>Enter</kbd>
        </button>
        <button type="button" class="mg-button" onClick={use} data-tip="Run it as an application of its own" data-tip-key="R">
          Use it yourself
        </button>
        <button type="button" class="mg-button quiet" onClick={later} aria-keyshortcuts="Escape">
          Not now <kbd>Esc</kbd>
        </button>
        <button type="button" class="mg-button quiet" onClick={look}>
          Go to the prototype
        </button>
      </div>
    </section>
  );
}

/** The one player, over the Prototype view while a simulation plays, and the offer of one. */
export function SimulationPlayer({ told, meta }: { told: Told; meta: Meta }) {
  const [, redraw] = useState(0);
  useEffect(() => listenSimulation(() => redraw((was) => was + 1)), []);
  const session = told.session;
  const state = session?.state;
  const one = state ? playable(state) : null;
  const when = simulationWhen();
  const due = Boolean(session && state?.spec && state.phase !== 'approved' && one?.tour && !stillMaking(told) && !playing && when !== 'never' && unoffered(session.id, one.version, state.played ?? [], asked()));
  const [offered, setOffered] = useState<string | null>(null);
  const [noted, setNoted] = useState(false);
  const key = session && one ? `${session.id}/${one.version}` : '';
  // Offered once the page has been still for a moment: looked at again as the person leaves a field or closes a comment.
  useEffect(() => {
    if (!due || offered === key) return;
    let waiting = 0;
    // One that plays by itself still asks where it came as the person was at something.
    let crossed = busy();
    const look = () => {
      window.clearTimeout(waiting);
      waiting = window.setTimeout(() => {
        if (busy()) return void (crossed = true);
        if (when === 'always' && !crossed && one?.tour) play();
        else setOffered(key);
      }, SETTLES_MS);
    };
    look();
    const on = ['focusin', 'focusout', 'input', 'keyup', 'pointerup'] as const;
    on.forEach((name) => window.addEventListener(name, look, true));
    return () => {
      window.clearTimeout(waiting);
      on.forEach((name) => window.removeEventListener(name, look, true));
    };
  }, [due, key, when]);
  useEffect(() => {
    if (!noted) return;
    const timer = window.setTimeout(() => setNoted(false), NOTED_MS);
    return () => window.clearTimeout(timer);
  }, [noted]);
  const answered = () => {
    if (session && one) keepAsked(session.id, one.version);
    setOffered(null);
  };
  const play = () => {
    answered();
    setNoted(false);
    if (one?.tour) playSimulation(one.version);
  };
  useAsked('simulation', () => one?.tour && play());
  const tour = playing ? state?.simulations?.[String(playing.version)] : undefined;
  return (
    <>
      {due && offered === key && one?.tour && (
        <Offer
          key={key}
          title={state?.title?.text ?? 'Your prototype'}
          said={tourSaid(one.tour)}
          show={play}
          later={() => {
            answered();
            if (localStorage.getItem(NOTED)) return;
            localStorage.setItem(NOTED, 'yes');
            setNoted(true);
          }}
          use={() => {
            answered();
            choose('prototype');
            ask('run');
          }}
          look={() => (answered(), choose('prototype'))}
        />
      )}
      {noted && !playing && (
        <p class="simulation-offer simulation-noted arrive" role="status">
          ▶ Play simulation, beside the spec's version, plays it whenever you like <kbd>P</kbd>
        </p>
      )}
      {session && playing && tour && <Played key={`${session.id}-${playing.version}`} session={session.id} version={playing.version} from={playing.from} tour={tour} word={meta.id} />}
    </>
  );
}

/** The way in and out, in milliseconds: the prototype still, the rest dimming before the first stop, the light going out. */
const STILL_MS = 700;
const DIMS_MS = 900;
const LEAVES_MS = 320;
/** Whether a tour goes on by itself, as the person last had it in this browser; else each stop waits for Next. */
const AUTOPLAY = 'panel.tour-autoplay';
/** How long the Prototype view's own frame is waited for, where it has never been drawn. */
const VIEW_MS = 3_000;
const after = (ms: number) => new Promise<void>((done) => window.setTimeout(done, animationsOff() ? 0 : ms));

/** Where the Prototype view's own frame stands, which the copy stands over exactly; the whole window where there is none. */
function frameBox(): { left: number; top: number; width: number; height: number } {
  const box = document.querySelector('#pane-prototype .prototype-frame')?.getBoundingClientRect();
  return box?.width ? { left: box.left, top: box.top, width: box.width, height: box.height } : { left: 0, top: 0, width: innerWidth, height: innerHeight };
}

/** One playing: the version's page, fresh, over the Prototype view's own, and the tour over it. */
function Played({ session, version, from, tour, word }: { session: string; version: number; from: ViewId; tour: Tour; word: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<TourPage | null>(null);
  const [stands, setStands] = useState<'coming' | 'still' | 'playing' | 'leaving'>('coming');
  const [problem, setProblem] = useState('');
  const [box, setBox] = useState(frameBox);
  const entered = useRef(false);
  const ended = useRef(false);
  const last = useRef(0);
  useLayoutEffect(() => {
    const measure = () => setBox(frameBox());
    measure();
    const watch = new ResizeObserver(measure);
    const view = document.querySelector('#pane-prototype .prototype-frame');
    if (view) watch.observe(view);
    window.addEventListener('resize', measure);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  const end = async (how: 'done' | 'left', step: number, back: ViewId | null) => {
    if (ended.current) return;
    ended.current = true;
    // The person's presses in it reach nothing; only where it ended is said, to the agent.
    void send('/api/played', { version, how, step }).catch(() => undefined);
    // The light goes out where it was on; before that there is nothing to put out.
    setStands((was) => (was === 'coming' ? was : 'leaving'));
    if (back) await after(LEAVES_MS);
    playing = null;
    if (back) choose(back);
    tell();
  };
  // The way in, one thing at a time: the Prototype view drawn and still, then the copy over it, then the tour.
  const entering = async () => {
    const at = frame.current;
    if (!at || entered.current) return;
    entered.current = true;
    try {
      const ready = await framedTourPage(at, word);
      for (const until = Date.now() + VIEW_MS; Date.now() < until && document.querySelector('#pane-prototype .prototype-frame.is-coming'); ) await new Promise((done) => setTimeout(done, 50));
      await after(STILL_MS);
      if (ended.current) return ready.dispose();
      setStands('still');
      // The rest dims first, with no card and no pointer; then the first stop is found.
      const dimmed = after(DIMS_MS);
      let first = true;
      setPage({
        ...ready,
        find: async (target) => {
          if (first) await dimmed;
          first = false;
          return ready.find(target);
        },
      });
      await dimmed;
      setStands((was) => (was === 'still' ? 'playing' : was));
    } catch (failed) {
      setProblem((failed as Error).message);
    }
  };
  useEffect(() => () => page?.dispose(), [page]);
  // Another view chosen over it leaves it there, and the person where they went.
  useEffect(() => listenViews(() => chosenView() !== 'prototype' && void end('left', last.current, null)), []);
  useEffect(() => {
    if (page && !problem) return;
    const away = (event: KeyboardEvent) => event.key === 'Escape' && void end('left', 0, from);
    addEventListener('keydown', away);
    return () => removeEventListener('keydown', away);
  }, [page, problem]);
  return (
    <div class="simulation" data-stands={stands} role="dialog" aria-label={`A simulation of prototype version ${version}`} style={{ left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` }}>
      <iframe ref={frame} class="simulation-frame" title={`Prototype, version ${version}, played`} src={`${addressed(`/prototype/${session}/${version}`, 'frames')}&tour=1`} sandbox="allow-scripts" referrerpolicy="no-referrer" onLoad={() => void entering()} />
      {page && stands !== 'leaving' && <TourPlayer autoplay={localStorage.getItem(AUTOPLAY) === 'on'} onAutoplay={(on) => (on ? localStorage.setItem(AUTOPLAY, 'on') : localStorage.removeItem(AUTOPLAY))} tour={tour} page={page} over={frame} label={`A simulation of prototype version ${version}`} onStep={(step) => (last.current = step)} onEnd={({ how, step }) => void end(how, step, from)} />}
      {problem && (
        <div class="simulation-problem" role="alert">
          <p>This simulation could not be played: {problem}</p>
          <button type="button" class="mg-button" onClick={() => void end('left', 0, from)} autoFocus>
            Back
          </button>
        </div>
      )}
    </div>
  );
}
