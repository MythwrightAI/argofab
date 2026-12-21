// Once what the person sent has sat unread a while (`nudge_after` in the settings, 45 seconds to start): "Claude isn't
// listening", with a nudge to paste into the agent's terminal; never while the agent is at work, which reads it as it next
// waits (argofab-39). Until then the stage's "Sent to …" says it; it leaves
// the moment the agent reads what was sent, and never comes where the agent read it in time.

import { useEffect, useState } from 'preact/hooks';
import { presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';
import type { Entry } from '../shared/session.ts';
import { meta, useTold } from './live.ts';
import { nudgeAfterMs } from './look.ts';

const SENDING = new Set(['brief', 'rebrief', 'answer', 'message', 'changes', 'revise', 'pin', 'pin-reply']);

let named: Promise<{ name: string; id: string }> | null = null;

/** What the person sent last, while the agent has not read it: whether to say so now, or when. */
export function unheard(entries: readonly Entry[], read: number, after: number, now: number): { now: boolean; at: number } | null {
  const sent = entries.findLast((one) => one.from === 'person' && SENDING.has(one.kind));
  if (!sent || read >= sent.seq) return null;
  const at = Date.parse(sent.at) + after;
  return { now: now >= at, at };
}

/** Copy nudge: one short line to paste into the agent's terminal, read from the panel's name and command. */
export function NudgeCopy() {
  const [nudge, setNudge] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    named ??= meta();
    // What wakes it, and what keeps it awake (argofab-175): the wait again after each answer, in the same turn.
    void named.then(({ name, id }) => setNudge(`Carry on the ${name} interview: run \`${id} wait\` and answer what's waiting. Then run it again each time it ends, without ending your turn.`));
  }, []);
  const copy = () => navigator.clipboard.writeText(nudge).then(() => setCopied(true), () => setCopied(false));
  return (
    <button type="button" class="unheard-copy" onClick={() => void copy()} disabled={!nudge} title={nudge}>
      {copied ? 'Copied' : 'Copy nudge'}
    </button>
  );
}

/**
 * The same voice under an open question, for what was changed there (an earlier answer, what was begun with) and sits
 * unread: where no question is open, the stage's status says it itself (interview.tsx).
 */
export function Unheard() {
  const told = useTold();
  const [, again] = useState(0);
  const found = told?.agent && told.session ? unheard(told.session.entries, told.read ?? 0, nudgeAfterMs(), Date.now()) : null;
  const shown = usePresence(Boolean(found?.now) && !told?.working, { kind: 'fade' });
  // Drawn again when the while runs out (one timer, for that moment alone).
  useEffect(() => {
    if (!found || found.now) return;
    const timer = window.setTimeout(() => again((n) => n + 1), found.at - Date.now() + 100);
    return () => window.clearTimeout(timer);
  }, [found?.at, found?.now]);
  if (!shown.rendered) return null;
  const agent = told?.agent?.name ?? 'Your agent';
  return (
    <p {...presenceProps(shown, 'unheard')} role="status">
      {told?.listening ? `${agent} hasn't picked this up.` : `${agent} isn't listening.`} <NudgeCopy />
    </p>
  );
}
