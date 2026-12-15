// The played simulation of the prototype (argofab-49): the agent writes, with each version, a tour of it as the person
// would use it (`argofab simulation`), and the panel plays it with moon glass's tour (its decision 0165) over a fresh
// copy of that version, filling the panel: the frame of no origin bridged by the tour's own script, which the server
// writes in (`?tour=1`), so nothing pressed there reaches the session or the Prototype view's own frame. It plays by
// itself once, the first time a simulation is there beside the spec (not over what the person is typing: then a line
// offers it), and again from ▶ Play simulation beside "Spec · version N" (P). When it ends or is left, the spec is
// shown, and where it was left is told to the agent (`played`).

import { useEffect, useRef, useState } from 'preact/hooks';
import type { Tour } from '../../moonglass/src/core/tour.ts';
import type { TourPage } from '../../moonglass/src/preact/index.ts';
import { framedTourPage, TourPlayer } from '../../moonglass/src/preact/index.ts';
import type { Folded } from '../shared/session.ts';
import { useAsked } from './keys.tsx';
import type { Meta, Told } from './live.ts';
import { send, shown as addressed } from './live.ts';
import { choose } from './views.ts';

/** What plays now, told to the one player; and who listens. */
let playing: number | null = null;
const heard = new Set<() => void>();
const tell = () => heard.forEach((one) => one());

/** Plays the simulation of a version of the prototype. */
export function playSimulation(version: number): void {
  playing = version;
  tell();
}

/** The version whose simulation ▶ Play simulation plays: the latest prototype's, the one shown beside the spec. */
export function playable(state: Folded): { version: number; tour: Tour | null } | null {
  const version = state.prototype?.version;
  if (!version) return null;
  return { version, tour: state.simulations?.[String(version)] ?? null };
}

/** Sessions whose simulation has played by itself on this page, so it never does twice before its `played` arrives. */
const playedBy = new Set<string>();

/** Whether the person is typing: a field of the page with words in it has the keyboard. */
const typing = () => {
  const at = document.activeElement;
  return at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && at.type === 'text') ? at.value.trim() !== '' : Boolean(at instanceof HTMLElement && at.isContentEditable);
};

/** ▶ Play simulation, beside "Spec · version N": there always, disabled with why where there is nothing to play. */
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

/** The one player, over the whole panel while a simulation plays; the line offering it where it would not play by itself. */
export function SimulationPlayer({ told, meta }: { told: Told; meta: Meta }) {
  const [, redraw] = useState(0);
  useEffect(() => {
    const one = () => redraw((was) => was + 1);
    heard.add(one);
    return () => void heard.delete(one);
  }, []);
  const session = told.session;
  const state = session?.state;
  const [offered, setOffered] = useState(false);
  // Once, the first time there is a simulation beside the spec and none was ever played.
  const one = state ? playable(state) : null;
  useEffect(() => {
    if (!session || !state?.spec || !one?.tour || state.played?.length || playedBy.has(session.id) || playing !== null) return;
    playedBy.add(session.id);
    if (typing()) setOffered(true);
    else playSimulation(one.version);
  }, [session?.id, state?.spec?.version, one?.version, Boolean(one?.tour)]);
  useAsked('simulation', () => one?.tour && playSimulation(one.version));
  const version = playing;
  const tour = version !== null ? state?.simulations?.[String(version)] : undefined;
  return (
    <>
      {offered && version === null && one?.tour && (
        <div class="simulation-offer" role="status">
          <span>The prototype is ready, with a simulation of how it is used.</span>
          <button type="button" class="mg-button primary" onClick={() => (setOffered(false), playSimulation(one.version))}>
            Play simulation
          </button>
          <button type="button" class="mg-button quiet" onClick={() => setOffered(false)}>
            Later
          </button>
        </div>
      )}
      {session && version !== null && tour && <Played key={`${session.id}-${version}`} session={session.id} version={version} tour={tour} word={meta.id} />}
    </>
  );
}

/** One playing: the version's page, fresh, filling the panel, and the tour over it. */
function Played({ session, version, tour, word }: { session: string; version: number; tour: Tour; word: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<TourPage | null>(null);
  const [problem, setProblem] = useState('');
  const end = (how: 'done' | 'left', step: number) => {
    playing = null;
    tell();
    choose('spec');
    // The person's presses in it reach nothing; only where it ended is said, to the agent.
    void send('/api/played', { version, how, step }).catch(() => undefined);
  };
  useEffect(() => {
    if (!problem) return;
    const away = (event: KeyboardEvent) => event.key === 'Escape' && end('left', 0);
    addEventListener('keydown', away);
    return () => removeEventListener('keydown', away);
  }, [problem]);
  return (
    <div class="simulation" role="dialog" aria-label={`A simulation of prototype version ${version}`}>
      <iframe
        ref={frame}
        class="simulation-frame"
        title={`Prototype, version ${version}, played`}
        src={`${addressed(`/prototype/${session}/${version}`, 'frames')}&tour=1`}
        sandbox="allow-scripts"
        referrerpolicy="no-referrer"
        onLoad={() =>
          frame.current &&
          framedTourPage(frame.current, word).then(
            (ready) => setPage(ready),
            (failed: Error) => setProblem(failed.message),
          )
        }
      />
      {page && <TourPlayer tour={tour} page={page} over={frame} label={`A simulation of prototype version ${version}`} onEnd={({ how, step }) => end(how, step)} />}
      {problem && (
        <div class="simulation-problem" role="alert">
          <p>This simulation could not be played: {problem}</p>
          <button type="button" class="mg-button" onClick={() => end('left', 0)} autoFocus>
            Back to the spec
          </button>
        </div>
      )}
    </div>
  );
}
