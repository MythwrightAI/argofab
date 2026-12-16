// The stage while the agent works on what the person sent (argofab-76): what it heard, what it is at and how long that
// has been, and what is known so far, which is the part worth reading meanwhile. It builds up as the wait goes on, so a
// quick answer flashes no page by: at once only what was heard; after a few seconds what it is doing and for how long;
// then what is settled. Each part keeps its place as the next comes, from the first line down, and gives way whole as the
// question comes. Nothing is shown as under way that is not known to be: the line at hand is the agent's own word, and
// with none what it last did is said as done. A clock runs, and nothing else moves.

import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { agentWith } from '../shared/atwork.ts';
import type { Entry, Folded } from '../shared/session.ts';
import { Doing } from '../../moonglass/src/preact/index.ts';
import { aboutSaid, atHand, clockSaid, didSaid, isLong, settledIn, stepsOf, usual, waits } from '../shared/waiting.ts';
import type { Told } from './live.ts';
import { readingOf } from './atwork.ts';
import { refreshClear } from './bubbles.tsx';
import { isApproval } from '../shared/steps.ts';
import { Shaping, stillMaking } from './shaping.tsx';
import { NudgeCopy } from './unheard.tsx';

/** When each part comes, from what was sent on. */
const DOING_MS = 5_000;
const KNOWN_MS = 8_000;
/** How long a list or the last thing done may stand before its age is said. */
const STILL_MS = 60_000;

/** The time now, as it goes by the second, while the stage waits. */
function useClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const ticking = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(ticking);
  }, []);
  return now;
}

/** What the person sent last, in their words. */
function sentWords(entry: Entry): string {
  if (entry.kind === 'answer' || entry.kind === 'revise') return entry.kind === 'answer' && entry.skipped ? 'Skipped' : [entry.chosen.join(', '), entry.text].filter(Boolean).join('. ');
  return 'text' in entry && typeof entry.text === 'string' ? entry.text : '';
}

const Part = ({ name, children }: { name: string; children: ComponentChildren }) => <section class={`wait-part wait-${name} arrive`}>{children}</section>;

export function Waiting({ told, state, entries, sent, gone, go, add }: { told: Told; state: Folded; entries: readonly Entry[]; sent: Entry; gone: boolean; go: (slide: string) => void; add: () => void }) {
  const now = useClock();
  const agent = told.agent?.name ?? 'Your agent';
  const since = Date.parse(sent.at);
  const been = Math.max(0, now - since);
  const back = entries.findLast((one) => one.kind === 'say' && one.seq > sent.seq);
  const { did, tasks, tasksAt } = told.progress;
  const hand = atHand(tasks);
  const usually = usual(waits(entries));
  const long = isLong(been, usually);
  const last = did && didSaid(did);
  const stood = hand && tasksAt ? now - Date.parse(tasksAt) : did ? now - Date.parse(did.at) : 0;
  const settled = settledIn(state);
  const objectives = state.steps.filter((one) => !one.fixed);
  const done = objectives.filter((one) => state.done.includes(one.id) && !(state.reopened ?? []).includes(one.id)).length;
  const words = sentWords(sent);
  // A part that comes with time, and not with a word of the server's, is told to the bubbles as it comes.
  const parts = `${gone}${been >= DOING_MS}${been >= KNOWN_MS}${settled.length}${long}`;
  useEffect(() => void requestAnimationFrame(refreshClear), [parts]);
  // Before approval the wait has a page of its own (shaping.tsx): as the spec begins to come, or once it is clear that it
  // is being written and no quick word.
  const atSpec = state.phase === 'interview' && !state.spec && isApproval(state.steps.find((one) => one.id === state.step));
  if (stillMaking(told) || (!state.spec && told.progress.draft.sections.length > 0) || (atSpec && (tasks.length > 0 || been >= DOING_MS))) return <Shaping told={told} state={state} entries={entries} sent={sent} gone={gone} now={now} />;
  const taken = agentWith({ seq: sent.seq, answered: false }, readingOf(told)) !== 'sent';
  const title = gone ? `${agent} isn't listening.` : state.phase === 'changes' ? `${agent} is making your changes` : taken ? `${agent} has what you sent` : `Sent to ${agent}`;
  return (
    // Said once as it changes, the heading; the clock and what is settled are read, not announced.
    <div class="waiting" aria-live="off">
      <div class="wait-part wait-heard">
        <h1 class={`stage-title wait-said ${gone ? 'unheard' : ''}`}>
          <span role="status">{title}</span>
        </h1>
        {words && <blockquote class="past-said-words">{words}</blockquote>}
        {back?.kind === 'say' && (
          <p class="wait-back">
            <span class="wait-who">{agent}</span> {back.text}
          </p>
        )}
      </div>
      {gone ? (
        <Part name="doing">
          <p class="wait-time">
            {last ? `The last it did, ${clockSaid(stood)} ago: ${last.toLowerCase()}.` : `Nothing from it for ${clockSaid(been)}.`} What you sent is kept. <NudgeCopy />
          </p>
        </Part>
      ) : (
        been >= DOING_MS && (
          <Part name="doing">
            {/* Its own list where it says one, opened by a press to every line (argofab-73). */}
            {hand ? (
              <div class="wait-hand">
                <Doing steps={stepsOf(tasks, tasksAt)} label={`What ${agent} is doing`} />
              </div>
            ) : (
              <p class="wait-hand">{last ?? (told.working || told.atWork?.length ? `${agent} is at it` : 'It reads it the moment it next listens')}</p>
            )}
            <p class="wait-time">
              <span class="wait-clock">{clockSaid(been)}</span>
              {usually !== null && !long ? `; it usually takes ${aboutSaid(usually)} here.` : long && usually !== null ? `, longer than is usual here: ${aboutSaid(usually)}.` : '.'}
              {stood >= STILL_MS && ` ${hand ? 'At this' : 'Since then'} for ${clockSaid(stood)}.`}
            </p>
            {long && (
              <p class="wait-choices">
                You can go on waiting: the question comes here by itself. Or{' '}
                <button type="button" class="wait-add" onClick={add} data-tip="Write to it" data-tip-key="/">
                  add a thought
                </button>
                ; {agent} reads it as it next listens.
              </p>
            )}
          </Part>
        )
      )}
      {(been >= KNOWN_MS || gone) && settled.length > 0 && (
        <Part name="known">
          <h2 class="wait-title">
            {state.title?.text ?? 'So far'}
            {objectives.length > 0 && <span class="wait-of">{`${done} of ${objectives.length} settled`}</span>}
          </h2>
          {objectives.length > 0 && (
            <div class="wait-steps" aria-hidden="true">
              {objectives.map((one) => (
                <span key={one.id} class={state.done.includes(one.id) ? 'is-done' : one.id === state.step ? 'is-now' : ''} />
              ))}
            </div>
          )}
          <ul class="wait-lines">
            {settled.map((one, at) => (
              <li key={one.seq} class="arrive">
                <button type="button" onClick={() => one.slide && go(one.slide)} disabled={!one.slide}>
                  {/* An objective's name once, over all that was settled under it. */}
                  <span class="wait-step">{one.step === settled[at - 1]?.step ? '' : one.step}</span>
                  <span class="wait-words">{one.words}</span>
                </button>
              </li>
            ))}
          </ul>
        </Part>
      )}
    </div>
  );
}
