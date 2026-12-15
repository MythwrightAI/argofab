// The Plan: the approved spec broken into cards, drawn as Mythwright says they are (decision 0019): a Board (the
// board's columns, Backlog first, grouped by kind or workstream, filtered) and a Graph (the build order from start to
// finish, lanes by workstream, milestones over their columns, the longest chain marked, what can start now plain to
// see). Both are editable: what the person changes is written to Mythwright, and comes back drawn from there. A
// comment may be pinned on any card, in either.

import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import { Segmented } from '../../moonglass/src/preact/index.ts';
import { mac } from '../../moonglass/src/preact/index.ts';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Board, PlanCard } from '../shared/plan.ts';
import { CHECKPOINT, criticalPath, doneColumn, isCheckpoint, partsOf, PRIORITIES, readyNow } from '../shared/plan.ts';
import { BoardView } from './board.tsx';
import { Details } from './details.tsx';
import { GraphView } from './graph.tsx';
import { LevelsView } from './levels.tsx';
import { ChangesButton, setPlacing } from './changes.tsx';
import { useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send } from './live.ts';
import { PinsOn } from './sides.tsx';

export type PlanMode = 'board' | 'graph' | 'levels';
export type Grouping = 'none' | 'kind' | 'lane' | 'epic';

/**
 * What the board's cards come to for drawing: which can start, which are on the longest chain, which are done, each
 * epic's parts, and the colour each kind is drawn in.
 */
export interface Marks {
  ready: Set<string>;
  critical: Set<string>;
  done: Set<string>;
  parts: Map<string, string[]>;
  ink: (kind: string) => string;
}

/** Mythwright's kind colours, as text on the panel's dark ground (each 4.5:1 or better on a raised card). */
const INK: Record<string, string> = { grey: '#a3a7b0', accent: '#8ab4f8', amber: '#f3c26b', green: '#7fd6a0', blue: '#8ab4f8', red: '#ff9e8f', purple: '#c5a6ff', rose: '#f4a3c0', olive: '#c8c97a' };

export function marksOf(board: Board): Marks {
  const finished = doneColumn(board);
  const parts = partsOf(board.cards);
  const worked = board.cards.filter((one) => !parts.has(one.id));
  return {
    ready: new Set(readyNow(board)),
    critical: new Set(criticalPath(worked)),
    done: new Set(board.cards.filter((one) => one.status === finished).map((one) => one.id)),
    parts,
    ink: (kind) => INK[board.kinds.find((one) => one.name === kind)?.colour ?? 'grey'] ?? INK.grey!,
  };
}

/** Writes a change of the plan to Mythwright through the server; the sentence it was refused with, or none. */
export async function change(body: Record<string, unknown>): Promise<string> {
  try {
    await send('/api/plan', body);
    return '';
  } catch (failed) {
    return (failed as Error).message;
  }
}

const COLUMN_NAMES: Record<string, string> = { backlog: 'Backlog', ready: 'Ready', doing: 'Doing', review: 'Review', done: 'Done' };
export const columnName = (column: string) => COLUMN_NAMES[column] ?? column.charAt(0).toUpperCase() + column.slice(1);

export function Plan({ told, app }: { told: Told; app: MoonGlass }) {
  const making = told.making;
  const session = told.session;
  const [mode, setMode] = useState<PlanMode>('board');
  const [filter, setFilter] = useState('');
  const [grouping, setGrouping] = useState<Grouping>('none');
  const [editing, setEditing] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [commenting, setCommenting] = useState(false);
  const [error, setError] = useState('');
  const [trying, setTrying] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const inFront = () => Boolean(holder.current && holder.current.offsetParent !== null);
  useAsked('plan-board', () => inFront() && setMode('board'));
  useAsked('plan-graph', () => inFront() && setMode('graph'));
  useAsked('plan-levels', () => inFront() && setMode('levels'));
  useAsked('plan-add', () => inFront() && making?.board && setEditing('new'));
  useAsked('plan-filter', () => inFront() && holder.current?.querySelector<HTMLInputElement>('.plan-filter')?.focus());
  useAsked('comment', () => inFront() && making?.board?.cards.length && setCommenting(!commenting));
  useEffect(() => {
    if (inFront()) setPlacing(commenting);
  }, [commenting]);
  const naming = session?.state.naming ?? null;
  const renamable = Boolean(making?.project && naming && naming.name !== making.project);
  const forgettable = Boolean(making?.project && !session?.state.building);
  const rename = () => {
    if (!making?.project || !naming) return;
    if (!confirm(`Give the Mythwright project ${making.project} the id ${naming.name} (and the title "${naming.title}")?\n\nIts cards keep their ids, and ${making.project} answers for it as an alias for a while. Mythwright starts again to carry it, and nothing may be working in the project meanwhile.`)) return;
    send('/api/project/rename').then(() => setError(''), (failed: Error) => setError(failed.message));
  };
  const forget = () => {
    if (!making?.project) return;
    if (!confirm(`Forget the draft project ${making.project}?\n\nWhat runs for it is stopped and it goes into Mythwright's Trash, with its board and every card of the plan; its files stay where they are. Your agent can draft the plan again.`)) return;
    send('/api/project/forget').then(() => setError(''), (failed: Error) => setError(failed.message));
  };
  useAsked('plan-checkpoint', () => {
    const card = opened && making?.board?.cards.find((one) => one.id === opened);
    if (!inFront() || !card) return;
    void change({ id: card.id, labels: isCheckpoint(card) ? card.labels.filter((one) => one !== CHECKPOINT) : [...card.labels, CHECKPOINT] }).then(setError);
  });
  useAsked('plan-rename', () => inFront() && renamable && rename());
  useAsked('plan-forget', () => inFront() && forgettable && forget());
  if (!making || !session) return <div class="spec empty">The plan comes once the spec is approved.</div>;
  const retry = () => {
    setTrying(true);
    send('/api/factory')
      .catch(() => undefined)
      .finally(() => setTrying(false));
  };
  if (making.gone) {
    return (
      <div class="plan" ref={holder}>
        <div class="plan-empty">
          <div class="plan-notice" role="alert">
            <strong>{told.engine ? 'This interview was building somewhere else.' : "This interview's Mythwright project is gone."}</strong>
            <p>{making.error}</p>
            <div class="card-actions">
              <button class="mg-button" onClick={() => app.run('session.new')}>
                New interview
              </button>
              {!session.state.building && (
                <button class="mg-button primary" onClick={() => send('/api/project/anew').catch((failed: Error) => setError(failed.message))}>
                  Make a new project
                </button>
              )}
            </div>
            {error && <p class="error">{error}</p>}
          </div>
        </div>
      </div>
    );
  }
  const board = making.board;
  if (!board) {
    return (
      <div class="plan" ref={holder}>
        <div class="plan-empty">
          {making.taken && !making.project ? (
            <Taken taken={making.taken} said={making.error ?? ''} />
          ) : making.error ? (
            <div class="plan-notice" role="alert">
              <strong>{making.project ? 'The board cannot be read.' : 'There is no Mythwright project to build in.'}</strong>
              <p>{making.error}</p>
              <button class="mg-button primary" onClick={retry} disabled={trying}>
                {trying ? 'Trying…' : 'Try again'}
              </button>
            </div>
          ) : making.project ? (
            <p class="dim">Reading the board of Mythwright project {making.project}…</p>
          ) : session.state.phase !== 'approved' ? (
            <p class="dim">Your agent drafts the plan with the spec, as cards on a Mythwright board made for it. It shows here when it is written, for you to review beside the spec and the prototype.</p>
          ) : (
            <div class="plan-notice">
              <strong>The build is made with Mythwright.</strong>
              <p>
                {told.engine ? 'Its project is made with the plan, or as the spec is approved.' : `Its project is made in Mythwright at ${making.factory} with the plan, or as the spec is approved.`} This one has none yet: make it now.
              </p>
              <button class="mg-button primary" onClick={retry} disabled={trying}>
                {trying ? 'Making it…' : 'Make the Mythwright project'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }
  const marks = marksOf(board);
  const words = filter.trim().toLowerCase();
  const shown = words ? board.cards.filter((one) => [one.title, one.kind, one.priority, one.milestone, one.id, ...one.labels].join(' ').toLowerCase().includes(words)) : board.cards;
  const act = async (body: Record<string, unknown>) => {
    const refused = await change(body);
    setError(refused);
    return !refused;
  };
  const pinned = (card: PlanCard, face: preact.ComponentChildren) => (
    <PinsOn
      told={told}
      pins={session.state.pins.filter((one) => one.target === 'plan' && one.figure === card.id)}
      current={session.state.plan?.version ?? 1}
      commenting={commenting}
      done={() => setCommenting(false)}
      target={{ target: 'plan', figure: card.id }}
      look={() => Promise.resolve({ spot: { role: 'card', label: card.id, text: card.title, path: '' }, view: mode })}
    >
      {face}
    </PinsOn>
  );
  // A card pressed opens its details; pressed again, puts them away.
  const press = (id: string) => setOpened((was) => (was === id ? null : id));
  const ready = board.cards.filter((one) => marks.ready.has(one.id) && !marks.done.has(one.id)).length;
  return (
    <div class={`plan ${opened && board.cards.some((one) => one.id === opened) ? 'has-details' : ''}`} ref={holder}>
      <div class="plan-bar">
        <div class="spec-title">
          Plan <span class="dim">· Mythwright project {board.project} · {board.cards.length} cards · {ready} can start now</span>
        </div>
        <div class="plan-tools">
          <Segmented label="Show the plan as" options={['board', 'graph', 'levels'] as const} value={mode} onChange={setMode} names={{ board: 'Board', graph: 'Graph', levels: 'Levels' }} />
          <input
            class="field plan-filter"
            type="search"
            placeholder="Filter cards"
            aria-label="Filter the cards (F)"
            value={filter}
            onInput={(event) => setFilter((event.target as HTMLInputElement).value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setFilter('');
                (event.target as HTMLInputElement).blur();
              }
            }}
          />
          {mode === 'board' && (
            <label class="plan-group">
              <span class="dim">Group</span>
              <select class="field" value={grouping} onChange={(event) => setGrouping((event.target as HTMLSelectElement).value as Grouping)} aria-label="Group the cards in each column by">
                <option value="none">None</option>
                <option value="kind">Kind</option>
                <option value="lane">Workstream</option>
                <option value="epic">Epic</option>
              </select>
            </label>
          )}
          <button class={`mg-button ${commenting ? 'primary' : 'quiet'}`} aria-pressed={commenting} onClick={() => setCommenting(!commenting)} title="Comment on a card (M)">
            {commenting ? 'Commenting: click a card' : 'Comment'}
          </button>
          {session.state.spec && session.state.phase !== 'approved' && <ChangesButton session={session.id} />}
          <button class="mg-button" onClick={() => setEditing('new')} title="Add a card (N)">
            Add card
          </button>
          {renamable && (
            <button class="mg-button quiet" onClick={rename} title="Rename the project after the application (Alt+R)">
              Rename to {naming!.name}
            </button>
          )}
          {forgettable && (
            <button class="mg-button quiet" onClick={forget} title="Forget this draft project (Alt+Shift+F)">
              Forget the draft
            </button>
          )}
        </div>
      </div>
      {(error || making.error) && (
        <p class="error plan-error" role="alert">
          {error || making.error}
          {error && (
            <button class="mg-button quiet" onClick={() => setError('')}>
              Dismiss
            </button>
          )}
        </p>
      )}
      <div class="plan-body">
        {!board.cards.length ? (
          <div class="plan-empty">
            <p class="dim">Your agent is breaking the spec into cards on the board of Mythwright project {board.project}. They show here as they are written.</p>
          </div>
        ) : mode === 'board' ? (
          <BoardView board={board} cards={shown} marks={marks} grouping={grouping} edit={press} act={act} pinned={pinned} />
        ) : mode === 'graph' ? (
          <GraphView app={app} board={board} cards={shown} marks={marks} open={press} opened={opened} act={act} pinned={pinned} commenting={commenting} />
        ) : (
          <LevelsView app={app} board={board} cards={shown} marks={marks} open={press} opened={opened} act={act} pinned={pinned} commenting={commenting} />
        )}
        <Details board={board} id={opened} marks={marks} close={() => setOpened(null)} edit={setEditing} act={act} version={session.state.last} />
      </div>
      {editing && <CardEditor board={board} card={board.cards.find((one) => one.id === editing) ?? null} close={() => setEditing(null)} act={act} />}
    </div>
  );
}

/** A card's kind, priority and marks, as a short line of chips. */
export function Chips({ card, marks }: { card: PlanCard; marks: Marks }) {
  return (
    <span class="plan-chips">
      <span class="plan-kind" style={{ color: marks.ink(card.kind) }}>
        {card.kind || 'card'}
      </span>
      {(card.priority === 'urgent' || card.priority === 'high') && <span class={`plan-priority is-${card.priority}`}>{card.priority}</span>}
      {marks.ready.has(card.id) && !marks.done.has(card.id) && <span class="plan-ready">can start</span>}
      {marks.critical.has(card.id) && <span class="plan-critical" title="On the longest chain: it decides how long the build takes">longest chain</span>}
      {isCheckpoint(card) && <span class="plan-checkpoint" title="A checkpoint: a prototype is shown here before work goes past it">◆ checkpoint</span>}
    </span>
  );
}

/** The card editor: every field of a card, or a new one; what it waits on chosen from the board's other cards. */
function CardEditor({ board, card, close, act }: { board: Board; card: PlanCard | null; close: () => void; act: (body: Record<string, unknown>) => Promise<boolean> }) {
  const [title, setTitle] = useState(card?.title ?? '');
  const [kind, setKind] = useState(card?.kind || 'task');
  const [priority, setPriority] = useState(card?.priority || 'normal');
  const [labels, setLabels] = useState(card?.labels.join(', ') ?? '');
  const [milestone, setMilestone] = useState(card?.milestone ?? '');
  const [done, setDone] = useState(card?.done ?? '');
  const [after, setAfter] = useState<string[]>(card?.after ?? []);
  const [partOf, setPartOf] = useState(card?.partOf ?? '');
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(document.activeElement);
  useLayoutEffect(() => first.current?.focus(), []);
  const shut = () => {
    close();
    (before.current as HTMLElement | null)?.focus?.();
  };
  const milestones = [...new Set(board.cards.map((one) => one.milestone).filter(Boolean))];
  const save = async () => {
    if (!title.trim()) return;
    setBusy(true);
    const body: Record<string, unknown> = { title, kind, priority, labels: labels.split(',').map((one) => one.trim()).filter(Boolean), milestone, done, after, partOf };
    if (card) body.id = card.id;
    const kept = await act(body);
    setBusy(false);
    if (kept) shut();
  };
  return (
    <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()}>
      <div class="sheet plan-editor" role="dialog" aria-modal="true" aria-label={card ? `Edit ${card.title}` : 'Add a card'}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            shut();
          } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void save();
          }
        }}
      >
        <div class="sheet-head">
          <h2>{card ? card.title : 'A new card'}</h2>
          {card && <span class="dim">{card.id} · {columnName(card.status)}</span>}
        </div>
        <label class="plan-field">
          <span>Title</span>
          <input ref={first} class="field" value={title} maxLength={120} onInput={(event) => setTitle((event.target as HTMLInputElement).value)} />
        </label>
        <div class="plan-row">
          <label class="plan-field">
            <span>Kind</span>
            <select class="field" value={kind} onChange={(event) => setKind((event.target as HTMLSelectElement).value)}>
              {board.kinds.map((one) => (
                <option key={one.name} value={one.name} title={one.description}>
                  {one.name}
                </option>
              ))}
            </select>
          </label>
          <label class="plan-field">
            <span>Priority</span>
            <select class="field" value={priority} onChange={(event) => setPriority((event.target as HTMLSelectElement).value)}>
              {PRIORITIES.map((one) => (
                <option key={one} value={one}>
                  {one}
                </option>
              ))}
            </select>
          </label>
          <label class="plan-field">
            <span>Milestone</span>
            <input class="field" list="plan-milestones" value={milestone} maxLength={60} onInput={(event) => setMilestone((event.target as HTMLInputElement).value)} />
            <datalist id="plan-milestones">
              {milestones.map((one) => (
                <option key={one} value={one} />
              ))}
            </datalist>
          </label>
        </div>
        <label class="plan-field">
          <span>Part of (an epic, or another card it is a piece of)</span>
          <select class="field" value={partOf} onChange={(event) => setPartOf((event.target as HTMLSelectElement).value)}>
            <option value="">Nothing</option>
            {board.cards
              .filter((one) => one.id !== card?.id && one.partOf !== card?.id)
              .sort((a, b) => Number(b.kind === 'epic') - Number(a.kind === 'epic'))
              .map((one) => (
                <option key={one.id} value={one.id}>
                  {one.title} ({one.kind || 'card'})
                </option>
              ))}
          </select>
        </label>
        <label class="plan-field">
          <span>Workstreams (labels, the first is its lane)</span>
          <input class="field" value={labels} onInput={(event) => setLabels((event.target as HTMLInputElement).value)} placeholder="canvas, files" />
        </label>
        <label class="plan-field">
          <span>Done when</span>
          <textarea class="field" rows={3} value={done} onInput={(event) => setDone((event.target as HTMLTextAreaElement).value)} />
        </label>
        <fieldset class="plan-field plan-after">
          <legend>Waits on</legend>
          <div class="plan-after-list">
            {board.cards
              .filter((one) => one.id !== card?.id)
              .map((one) => (
                <label key={one.id} class="plan-after-one">
                  <input type="checkbox" checked={after.includes(one.id)} onChange={(event) => setAfter((event.target as HTMLInputElement).checked ? [...after, one.id] : after.filter((id) => id !== one.id))} />
                  <span>{one.title}</span>
                </label>
              ))}
          </div>
        </fieldset>
        <div class="card-actions">
          <button type="button" class="mg-button quiet" onClick={shut}>
            Cancel
          </button>
          <button type="submit" class="mg-button primary" disabled={!title.trim() || busy} title={`${mac ? '⌘' : 'Ctrl'}+Enter`}>
            {busy ? 'Writing to Mythwright…' : card ? 'Save' : 'Add to the board'}
          </button>
        </div>
      </form>
      </div>
    </div>
  );
}

/**
 * The project's name taken already in Mythwright (argofab-55): what Mythwright said, whose it is, and the person's
 * choice: open that project for this build, or call this one something else. It is never made as name-2 by itself.
 */
function Taken({ taken, said }: { taken: string; said: string }) {
  const [called, setCalled] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const act = (body: Record<string, string>) => {
    setBusy(true);
    send('/api/project/use', body)
      .then(
        () => setError(''),
        (failed: Error) => setError(failed.message),
      )
      .finally(() => setBusy(false));
  };
  return (
    <div class="plan-notice plan-taken" role="alert">
      <strong>That name is taken in Mythwright.</strong>
      <p>{said}</p>
      <div class="card-actions">
        <button class="mg-button" onClick={() => act({ project: taken })} disabled={busy}>
          Open {taken}
        </button>
      </div>
      <form
        class="plan-taken-name"
        onSubmit={(event) => {
          event.preventDefault();
          if (called.trim()) act({ called: called.trim() });
        }}
      >
        <input class="field" value={called} placeholder="Call this one something else" aria-label="Call this project something else" onInput={(event) => setCalled((event.target as HTMLInputElement).value)} />
        <button type="submit" class="mg-button primary" disabled={busy || !called.trim()}>
          Make it
        </button>
      </form>
      {error && <p class="error">{error}</p>}
    </div>
  );
}
