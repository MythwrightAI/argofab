// Build (argofab-96, argofab-101): the button on Team and on Plan, and the window it opens first, which says what it
// does in one line and then what is set up, who works and which cards begin, each drawn from a list of steps
// (shared/members.ts's `buildSteps`), so that the blueprint that does them can be what fills it.

import { useEffect, useRef, useState } from 'preact/hooks';
import { mac } from '../../moonglass/src/preact/index.ts';
import { buildSteps, lacking } from '../shared/members.ts';
import { ask, useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send } from './live.ts';
import { openMember } from './side.ts';
import { giveInvitations, sendTeam, teamRefused, useTeam, whoIs } from './teamstate.ts';
import { choose } from './views.ts';

/** In the bar of Team and of Plan, once the plan is approved; while it builds, that it does. */
export function BuildButton({ told }: { told: Told }) {
  const state = told.session?.state;
  if (state?.phase !== 'approved') return null;
  if (state.building)
    return (
      <span class="build-now" data-tip={`Since ${new Date(state.building.at).toLocaleString()}`}>
        <span class="team-dot is-lit" aria-hidden="true" />
        Building
      </span>
    );
  return (
    <button class="mg-button primary" onClick={() => ask('team-start')} data-tip="Your agents start working on it" data-tip-key={mac ? '⌥B' : 'Alt+B'}>
      Build
    </button>
  );
}

export function BuildWindow({ told }: { told: Told }) {
  const [open, setOpen] = useState(false);
  useAsked('team-start', () => setOpen(true));
  const state = told.session?.state;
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
          <p>Your agents start working on the cards that can start now, using your own accounts.</p>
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
