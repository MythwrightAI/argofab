// How a card is built, the plan's fourth layer (argofab-116, decision 0049): folded under its details, for everyone, and
// read only as it is opened, and again as the session changes while it is open (the page never polls). Its branch and
// what changed there, what its review is, its rounds with the turns each took, and its history, as Mythwright has them.
// With Developer tools on, the card's id, its address in Mythwright and each answer whole are under it too.

import { useEffect, useState } from 'preact/hooks';
import type { Built } from '../server/hood.ts';
import type { Told } from './live.ts';
import { get } from './live.ts';

const when = (at: number | string) => {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const took = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`);

export function HowBuilt({ told, id }: { told: Told; id: string }) {
  const [open, setOpen] = useState(false);
  const [built, setBuilt] = useState<Built | null>(null);
  const [problem, setProblem] = useState('');
  const last = told.session?.state.last ?? 0;
  useEffect(() => {
    if (!open) return;
    let gone = false;
    get<Built>(`/api/card/${encodeURIComponent(id)}/built`).then(
      (answer) => !gone && (setBuilt(answer), setProblem('')),
      (failed: Error) => !gone && setProblem(failed.message),
    );
    return () => void (gone = true);
  }, [open, id, last]);
  return (
    <details class="plan-details-built" onToggle={(event) => setOpen((event.currentTarget as HTMLDetailsElement).open)}>
      <summary>How it is built</summary>
      {problem && (
        <p class="error" role="alert">
          {problem}
        </p>
      )}
      {open && !built && !problem && <p class="dim">Reading…</p>}
      {built && (
        <div class="built-parts">
          <section class="built-branch" aria-label="Its branch">
            <h5>Its branch</h5>
            {built.branch ? (
              <>
                <p>
                  <code>{built.branch.name}</code> <span class="dim">{built.branch.commits.length === 1 ? '1 change' : `${built.branch.commits.length} changes`}</span>
                </p>
                {built.branch.commits.length > 0 && (
                  <ul class="built-commits">
                    {built.branch.commits.map((one) => (
                      <li key={`${one.at}-${one.subject}`}>
                        {one.subject} <span class="dim">{when(one.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {built.branch.stat && <pre class="built-stat">{built.branch.stat}</pre>}
              </>
            ) : (
              <p class="dim">{built.noBranch || 'Nothing has been worked on it yet.'}</p>
            )}
          </section>
          <section class="built-review" aria-label="Its review">
            <h5>Its review</h5>
            {built.review ? (
              <p>
                {built.review.stage ? `${built.review.stage}: ` : ''}
                {built.review.says || 'as the project reviews its cards'}
                {built.review.person ? ' It waits on you there.' : ''}
              </p>
            ) : (
              <p class="dim">Not read.</p>
            )}
          </section>
          <section class="built-rounds" aria-label="Its rounds">
            <h5>Its rounds</h5>
            {built.rounds.length ? (
              <ol>
                {built.rounds.map((round) => (
                  <li key={round.n}>
                    Round {round.n}: {round.turns.length ? round.turns.map((turn) => `${turn.agent} ${turn.does}${turn.status ? ` (${turn.status})` : ''}`).join(', ') : 'no turns yet'}
                  </li>
                ))}
              </ol>
            ) : (
              <p class="dim">No round yet.</p>
            )}
            {built.spent && built.spent.turns > 0 && (
              <p class="dim">
                {built.spent.turns === 1 ? '1 turn' : `${built.spent.turns} turns`}, {took(built.spent.tookMs)}
                {built.spent.costUsd !== null ? `, $${built.spent.costUsd.toFixed(2)}` : ''}
              </p>
            )}
          </section>
          <section class="built-history" aria-label="What happened to it">
            <h5>What happened to it</h5>
            {built.history.length ? (
              <ol>
                {built.history.map((line, at) => (
                  <li key={`${line.at}-${at}`}>
                    <span class="dim">{when(line.at)}</span> {line.who} {line.said}
                  </li>
                ))}
              </ol>
            ) : (
              <p class="dim">Nothing yet.</p>
            )}
          </section>
          {built.unread.map((one) => (
            <p key={one} class="dim built-unread">
              Not read: {one}
            </p>
          ))}
          {built.raw && (
            <details class="built-raw">
              <summary>
                Developer tools: <code>{built.raw.id}</code>
              </summary>
              <p>
                In Mythwright: <code>{built.raw.address}</code>
              </p>
              <pre>{JSON.stringify(built.raw.answers, null, 2)}</pre>
            </details>
          )}
        </div>
      )}
    </details>
  );
}
