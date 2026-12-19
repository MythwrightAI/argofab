// Build (argofab-96, argofab-101): the button on Team, on Plan and on Chat's stage, which is Stop while it builds and Start
// once it is stopped, each at once; and the window Build opens first, which says what it
// does in one line and then what is set up, who works and which cards begin, each drawn from a list of steps
// (shared/members.ts's `buildSteps`), so that the blueprint that does them can be what fills it.

import { useMemo, useEffect, useRef, useState } from 'preact/hooks';
import { mac } from '../../moonglass/src/preact/index.ts';
import { buildSteps, lacking } from '../shared/members.ts';
import { progressOf } from '../shared/after.ts';
import { buildSaid } from '../shared/work.ts';
import type { Gate } from '../shared/gates.ts';
import { waiting } from '../shared/gates.ts';
import { holdsMilestones } from '../shared/team.ts';
import { ask, useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send } from './live.ts';
import { openMember } from './side.ts';
import { giveInvitations, sendTeam, teamRefused, useTeam, whoIs } from './teamstate.ts';
import { choose } from './views.ts';

const KEY = mac ? '⌥B' : 'Alt+B';
const GO_KEY = mac ? '⌥G' : 'Alt+G';

/** Keep Start for an explicit stop, even if the last card finished meanwhile. */
export function allDone(told: Told | null): boolean {
  const board = told?.making?.board;
  const work = told?.work?.build;
  if (!board || !told?.session?.state.building || work?.stopped || work?.ending || work?.atWork || goingOn(told)) return false;
  const { done, of } = progressOf(board);
  return of > 0 && of === done;
}

/** The gate that waits for the person to go on, where the build has reached one (argofab-130). */
export function goingOn(told: Told | null): Gate | null {
  const state = told?.session?.state;
  const board = told?.making?.board;
  return state?.building && board ? (waiting(board, state.passed ?? [], holdsMilestones(state.team))[0] ?? null) : null;
}

/** Go on from the gate that waits, once for a press. */
let going = false;
async function goOn(told: Told): Promise<void> {
  const gate = goingOn(told);
  if (!gate || going) return;
  going = true;
  await send('/api/goon', { gate: gate.id }).catch((failed: Error) => alert(failed.message));
  going = false;
}

// When the focused build action disappears, return to the selected view tab.
// Wait for the new controls so we never move focus away from another choice.
function useBuildFocus() {
  return useMemo(() => {
    let button: HTMLButtonElement | null = null;
    return (next: HTMLButtonElement | null) => {
      if (!next && button === document.activeElement) queueMicrotask(() => {
        if (document.activeElement === document.body) document.querySelector<HTMLElement>('.segment[aria-selected="true"]')?.focus();
      });
      button = next;
    };
  }, []);
}

/** Go on, where a gate waits for the person. */
export function GoOnButton({ told }: { told: Told }) {
  const gate = goingOn(told);
  const focus = useBuildFocus();
  return gate ? (
    <button ref={focus} class="mg-button primary go-on" onClick={() => ask('go-on')} data-tip={`What ${gate.kind === 'checkpoint' ? 'waits on it' : 'comes after it'} is built next`} data-tip-key={GO_KEY}>
      Go on
    </button>
  ) : null;
}

/** In the bar of Team and of Plan, once the plan is approved; once pressed, how it stands and Stop or Start. `bare`: the
 *  button alone, where how it stands is said in words already. */
export function BuildButton({ told, bare = false }: { told: Told; bare?: boolean }) {
  const state = told.session?.state;
  const focus = useBuildFocus();
  if (state?.phase !== 'approved') return null;
  if (allDone(told)) return <span class="build-now" role="status">Every card is done.</span>;
  if (state.building) {
    const stands = told.work?.build ?? null;
    const board = told.making?.board;
    return (
      <>
        {!bare && (
          <span class="build-now" role="status" data-tip={`Since ${new Date(state.building.at).toLocaleString()}`}>
            <span class={`team-dot ${!stands || stands.atWork ? 'is-lit' : ''}`} aria-hidden="true" />
            {goingOn(told) ? `Waiting for you: ${goingOn(told)!.name}` : buildSaid(stands, board ? progressOf(board) : null)}
          </span>
        )}
        {!bare && <GoOnButton told={told} />}
        {stands && (
          <button ref={focus} class={`mg-button ${stands.stopped ? 'primary' : ''}`} onClick={() => ask('team-start')} data-tip={stands.stopped ? 'Your agents go on from where they were' : 'Stop this build and keep progress. Press Start to resume.'} data-tip-key={KEY}>
            {stands.stopped ? 'Start' : 'Stop'}
          </button>
        )}
      </>
    );
  }
  return (
    <button class="mg-button primary" onClick={() => ask('team-start')} data-tip="Your agents start working on it" data-tip-key={KEY}>
      Build
    </button>
  );
}

/** Stop or Start, whichever it stands for, once for a press however quickly it is pressed again. */
let pressing = false;
async function stopOrStart(told: Told): Promise<void> {
  const stands = told.work?.build;
  if (!stands || pressing || allDone(told)) return;
  pressing = true;
  await send('/api/build', { to: stands.stopped ? 'start' : 'stop' }).catch((failed: Error) => alert(failed.message));
  pressing = false;
}

export function BuildWindow({ told }: { told: Told }) {
  const [open, setOpen] = useState(false);
  const state = told.session?.state;
  useAsked('team-start', () => (state?.building ? void stopOrStart(told) : setOpen(true)));
  useAsked('go-on', () => void goOn(told));
  return open && state?.phase === 'approved' && !state.building && told.making?.board ? <Window told={told} close={() => setOpen(false)} /> : null;
}

function Window({ told, close }: { told: Told; close: () => void }) {
  const team = useTeam(told);
  const { as, label } = whoIs(told);
  const state = told.session!.state;
  const board = told.making!.board!;
  const programs = told.making!.programs ?? null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = useRef<HTMLButtonElement>(null);
  const before = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    go.current?.focus();
    return () => before.current?.focus?.();
  }, []);
  const steps = buildSteps(team, as, board, programs, (state.setup ?? []).filter((one) => one.keep && !state.setUp.includes(one.name)).map((one) => one.name), label);
  const short = lacking(team, as, programs);
  const none = !steps.some((one) => one.id === 'cards');
  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (!(await sendTeam())) throw new Error(teamRefused());
      const answer = await send<{ invitations: { name: string; invitation: string }[] }>('/api/start');
      giveInvitations(answer.invitations ?? []);
      if (answer.invitations?.length) choose('team');
      close();
    } catch (failed) {
      setError((failed as Error).message);
      setBusy(false);
    }
  };
  return (
    <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && !busy && close()}>
      <div
        class="sheet build-window"
        role="dialog"
        aria-modal="true"
        aria-label="Build"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy) {
            event.preventDefault();
            event.stopPropagation();
            close();
          } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void start();
          }
        }}
      >
        <div class="sheet-head">
          <h2>Build</h2>
        </div>
        <div class="build-body">
          <p>Your agents work through the whole plan in its order, using your own accounts, and wait for you where it says.</p>
          {short.length > 0 && (
            <ul class="build-short" role="alert">
              {short.map((one) => (
                <li key={one.says}>
                  {one.says}{' '}
                  {one.member && (
                    <button class="mg-button quiet" onClick={() => (close(), choose('team'), openMember(one.member!))}>
                      Details
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {none && <p class="dim">No card can start now: each waits on another, or is done.</p>}
          {steps.map((one) => (
            <section key={one.id}>
              <h3>{one.title}</h3>
              <ul>
                {one.lines.map((line, at) => (
                  <li key={at}>
                    <span>{line.says}</span>
                    {line.note && <span class="dim">{line.note}</span>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {error && (
            <p class="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div class="card-actions">
          <button class="mg-button quiet" onClick={close} disabled={busy}>
            Not yet
          </button>
          <button ref={go} class="mg-button primary" onClick={() => void start()} aria-busy={busy} data-tip-key={mac ? '⌘Enter' : 'Ctrl+Enter'}>
            {busy ? 'Starting…' : 'Build'}
          </button>
        </div>
      </div>
    </div>
  );
}
