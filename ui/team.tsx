// The Team: who builds the approved spec, as the person's agent proposed it, in a table the person edits (decision
// 0019, @-topics-1317): a lead, workers by workstream, reviewers, and agents the person brings themselves. Under it,
// what is worth saying (a workstream nobody takes, a program not on this machine, a card reviewed by the program
// that wrote it) and who takes each workstream's cards. Start building makes the team in Mythwright, checks it is
// there, and only then moves the cards that wait on nothing to Ready, where the team takes them at once.

import { useEffect, useRef, useState } from 'preact/hooks';
import { mac } from '../../moonglass/src/preact/index.ts';
import type { Board } from '../shared/plan.ts';
import { readyNow } from '../shared/plan.ts';
import type { Member, Program, Team } from '../shared/team.ts';
import { DOES, MAY, warnings, whoTakes } from '../shared/team.ts';
import { useAsked } from './keys.tsx';
import { usePlace } from './side.ts';
import type { Told } from './live.ts';
import { send } from './live.ts';
import { columnName } from './plan.tsx';

const DOES_NAMES: Record<string, string> = { lead: 'Lead', work: 'Work', review: 'Review', discuss: 'Discuss' };
const blank = (brought: boolean): Member => ({ name: '', does: brought ? 'discuss' : 'work', workstreams: [], program: '', model: '', count: 1, may: 'edit', brought, told: '' });

export function TeamView({ told }: { told: Told }) {
  const session = told.session;
  usePlace('team', 'On the team', () => 'the team');
  const state = session?.state;
  const board = told.making?.board ?? null;
  const programs = told.making?.programs ?? null;
  const team = state?.team ?? null;
  const [draft, setDraft] = useState<Member[]>(team?.members ?? []);
  const [review, setReview] = useState({ seats: team?.seats ?? 1, needed: team?.needed ?? 1 });
  const [dirty, setDirtyState] = useState(false);
  const changing = useRef(false);
  const setDirty = (now: boolean) => {
    changing.current = now;
    setDirtyState(now);
  };
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [invitations, setInvitations] = useState<{ name: string; invitation: string }[]>([]);
  const holder = useRef<HTMLDivElement>(null);
  // What the agent proposes, or the person saved, comes in as it is, unless the person is changing it.
  // Read through a ref, never the render's own copy: an effect still pending from a render before the person's click
  // would otherwise put back what they just changed.
  useEffect(() => {
    if (changing.current || !team) return;
    setDraft(team.members);
    setReview({ seats: team.seats, needed: team.needed });
  }, [JSON.stringify(team)]);
  const inFront = () => Boolean(holder.current && holder.current.offsetParent !== null);
  const started = Boolean(state?.building);
  const change = (at: number, fields: Partial<Member>) => {
    setDraft(draft.map((one, index) => (index === at ? { ...one, ...fields } : one)));
    setDirty(true);
  };
  const focusLast = useRef(false);
  const add = (brought: boolean) => {
    setDraft([...draft, blank(brought)]);
    setDirty(true);
    focusLast.current = true;
  };
  // The new row's name has the keyboard once it is drawn.
  useEffect(() => {
    if (!focusLast.current) return;
    focusLast.current = false;
    holder.current?.querySelector<HTMLInputElement>('.team-table tbody tr:last-child input')?.focus();
  }, [draft.length]);
  const save = async () => {
    try {
      await send('/api/team', { members: draft, review });
      setDirty(false);
      setError('');
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      return false;
    }
  };
  useAsked('team-add', () => inFront() && !started && add(false));
  useAsked('team-save', () => inFront() && dirty && void save());
  useAsked('team-start', () => inFront() && team && !dirty && !started && setConfirming(true));
  if (!session || !state) return null;
  if (!team && !draft.length)
    return (
      <div class="team" ref={holder}>
        <div class="plan-empty">
          <div class="plan-notice">
            <strong>No team yet.</strong>
            <p>Your agent proposes the team that builds the plan once the plan is on the board. You may make one yourself.</p>
            <button class="mg-button primary" onClick={() => add(false)}>
              Add a member
            </button>
          </div>
        </div>
      </div>
    );
  const shown: Team = { members: draft, seats: review.seats, needed: review.needed };
  const worth = draft.every((one) => one.name) ? warnings(shown, board, programs) : [];
  const labels = [...new Set((board?.cards ?? []).map((one) => one.labels[0]).filter(Boolean))] as string[];
  return (
    <div class="team" ref={holder}>
      <div class="plan-bar">
        <div class="spec-title">
          Team <span class="dim">· {draft.length} members · reviews {review.needed} of {review.seats}</span>
          {started && <span class="tag">building since {new Date(state.building!.at).toLocaleString()}</span>}
        </div>
        {!started && (
          <div class="plan-tools">
            <button class="mg-button quiet" onClick={() => add(false)} title="Add a member (A)">
              Add a member
            </button>
            <button class="mg-button quiet" onClick={() => add(true)} title="An agent you bring yourself, enrolled with an invitation">
              Bring one
            </button>
            {dirty && (
              <button class="mg-button" onClick={() => void save()} title={`Save the team (${mac ? '⌘' : 'Ctrl'}+S)`}>
                Save changes
              </button>
            )}
            <button class="mg-button primary" disabled={!team || dirty} onClick={() => setConfirming(true)} title={dirty ? 'Save the team first' : 'Start building (Alt+B)'}>
              Start building
            </button>
          </div>
        )}
      </div>
      {error && (
        <p class="error plan-error" role="alert">
          {error}
        </p>
      )}
      <div class="team-body">
        {started && (
          <div class="approved" role="status">
            <strong>The build has started.</strong> The team is in Mythwright project <code class="code">{state.project}</code> now, and is changed there (its Team settings). {state.building!.cards.length} card{state.building!.cards.length === 1 ? '' : 's'} went to Ready; the rest
            follow as what they wait on is done.
          </div>
        )}
        {invitations.length > 0 && (
          <div class="plan-notice team-invites" role="status">
            <strong>Invitations for the agents you bring, shown this once.</strong>
            <p>Each is a password, good for a day. Paste it to that agent's program, which joins with it (Mythwright's guide, An agent we do not ship):</p>
            {invitations.map((one) => (
              <pre key={one.name} class="code">{`${told.making?.mw ?? 'mw'} agent join --url ${told.making?.factory ?? '<Mythwright\'s address>'}  # as ${one.name}; the invitation on standard input:\n${one.invitation}`}</pre>
            ))}
          </div>
        )}
        <table class="team-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Does</th>
              <th>Workstreams</th>
              <th>Program</th>
              <th>Model</th>
              <th>How many</th>
              <th>May</th>
              <th aria-label="Take away" />
            </tr>
          </thead>
          <tbody>
            {draft.map((one, at) => (
              <tr key={at} class={one.brought ? 'is-brought' : ''}>
                <td>
                  <input class="field" aria-label="Name" value={one.name} disabled={started} onInput={(event) => change(at, { name: (event.target as HTMLInputElement).value.toLowerCase() })} />
                </td>
                <td>
                  <select class="field" aria-label="Does" value={one.does} disabled={started} onChange={(event) => change(at, { does: (event.target as HTMLSelectElement).value as Member['does'] })}>
                    {DOES.filter((does) => (one.brought ? does === 'work' || does === 'discuss' : does !== 'discuss')).map((does) => (
                      <option key={does} value={does}>
                        {DOES_NAMES[does]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input class="field" aria-label="Workstreams" value={one.workstreams.join(', ')} list="team-labels" disabled={started} onInput={(event) => change(at, { workstreams: (event.target as HTMLInputElement).value.split(',').map((label) => label.trim()).filter(Boolean) })} />
                </td>
                <td>
                  {one.brought ? (
                    <span class="dim">brought by you</span>
                  ) : (
                    <select class="field" aria-label="Program" value={one.program} disabled={started} onChange={(event) => change(at, { program: (event.target as HTMLSelectElement).value })}>
                      <option value="">Choose</option>
                      {(programs ?? []).concat(programs?.some((program) => program.name === one.program) || !one.program ? [] : [{ name: one.program, title: one.program, available: false } as Program]).map((program) => (
                        <option key={program.name} value={program.name}>
                          {program.title}
                          {program.available ? '' : ' (not here)'}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td>{!one.brought && <input class="field" aria-label="Model" value={one.model} placeholder="its usual" disabled={started} onInput={(event) => change(at, { model: (event.target as HTMLInputElement).value })} />}</td>
                <td>{!one.brought && <input class="field team-count" aria-label="How many" type="number" min={1} max={8} value={one.count} disabled={started} onInput={(event) => change(at, { count: Number((event.target as HTMLInputElement).value) || 1 })} />}</td>
                <td>
                  {!one.brought && (
                    <select class="field" aria-label="May" value={one.may} disabled={started} onChange={(event) => change(at, { may: (event.target as HTMLSelectElement).value })}>
                      {MAY.map((may) => (
                        <option key={may} value={may}>
                          {may}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td>
                  {!started && (
                    <button
                      class="mg-button quiet"
                      aria-label={`Take ${one.name || 'this member'} away`}
                      onClick={() => {
                        setDraft(draft.filter((_, index) => index !== at));
                        setDirty(true);
                      }}
                    >
                      ✕
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <datalist id="team-labels">
          {labels.map((one) => (
            <option key={one} value={one} />
          ))}
        </datalist>
        <div class="team-review">
          <label>
            <span class="dim">Review seats</span>
            <input class="field team-count" type="number" min={1} max={5} value={review.seats} disabled={started} onInput={(event) => (setReview({ ...review, seats: Number((event.target as HTMLInputElement).value) || 1 }), setDirty(true))} />
          </label>
          <label>
            <span class="dim">must approve</span>
            <input class="field team-count" type="number" min={1} max={review.seats} value={review.needed} disabled={started} onInput={(event) => (setReview({ ...review, needed: Number((event.target as HTMLInputElement).value) || 1 }), setDirty(true))} />
          </label>
          <span class="dim">
            The board: Ready, given out by workstream → Review, {review.needed} of {review.seats} must approve → Done, merged.
          </span>
        </div>
        {worth.length > 0 && (
          <ul class="team-worth">
            {worth.map((one) => (
              <li key={one}>{one}</li>
            ))}
          </ul>
        )}
        {board && labels.length > 0 && (
          <div class="team-streams">
            {labels.map((label) => {
              const taker = whoTakes({ labels: [label] }, shown);
              const count = board.cards.filter((card) => card.labels[0] === label).length;
              return (
                <span key={label} class="team-stream">
                  <strong>{label}</strong> <span class="dim">
                    {count} card{count === 1 ? '' : 's'} → {taker?.name || 'the first worker'}
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>
      {confirming && board && team && <Starting board={board} team={team} setup={(state.setup ?? []).filter((one) => one.keep && !state.setUp.includes(one.name)).map((one) => one.name)} close={() => setConfirming(false)} started={(given) => (setInvitations(given), setConfirming(false))} />}
    </div>
  );
}

/** The confirmation before the build starts: what starts at once and who takes it, and what waits. */
function Starting({ board, team, setup, close, started }: { board: Board; team: Team; setup: string[]; close: () => void; started: (invitations: { name: string; invitation: string }[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus(), []);
  const first = board.columns[0];
  const starting = readyNow(board)
    .map((id) => board.cards.find((card) => card.id === id)!)
    .filter((card) => card.status === first);
  const waiting = board.cards.filter((card) => card.status === first).length - starting.length;
  const start = async () => {
    setBusy(true);
    try {
      const answer = await send<{ invitations: { name: string; invitation: string }[] }>('/api/start');
      started(answer.invitations ?? []);
    } catch (failed) {
      setError((failed as Error).message);
      setBusy(false);
    }
  };
  return (
    <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && !busy && close()}>
      <div
        class="sheet team-start"
        role="dialog"
        aria-modal="true"
        aria-label="Start building"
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
          <h2>Start building</h2>
        </div>
        {setup.length > 0 && (
          <p>
            First Mythwright sets up what you kept for the application: <strong>{setup.join(', ')}</strong>.
          </p>
        )}
        <p>
          The team is made in Mythwright {setup.length ? 'next' : 'first'} ({team.members.length} members) and checked to be there. Only then do{' '}
          <strong>
            {starting.length} card{starting.length === 1 ? '' : 's'}
          </strong>{' '}
          that wait{starting.length === 1 ? 's' : ''} on nothing go to {columnName(board.columns[1] ?? 'ready')}, where the team takes {starting.length === 1 ? 'it' : 'them'} at once:
        </p>
        <ul class="team-starting">
          {starting.map((card) => (
            <li key={card.id}>
              {card.title} <span class="dim">→ {whoTakes(card, team)?.name ?? 'the first worker'}</span>
            </li>
          ))}
        </ul>
        <p class="dim">
          The other {waiting} card{waiting === 1 ? '' : 's'} stay in {columnName(first ?? 'backlog')} until what they wait on is done.
        </p>
        {error && (
          <p class="error" role="alert">
            {error}
          </p>
        )}
        <div class="card-actions">
          <button class="mg-button quiet" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button ref={go} class="mg-button primary" onClick={() => void start()} disabled={busy || !starting.length} title={`${mac ? '⌘' : 'Ctrl'}+Enter`}>
            {busy ? 'Making the team…' : `Start building: ${starting.length} card${starting.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
