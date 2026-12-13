// Under the person's composer, once what they sent has sat unread a while (`nudge_after` in the settings, 45 seconds
// to start), the agent listening or not: one line, with a nudge to paste into the agent's terminal. Until then the
// stage's "Sent to …" line says it; the line leaves the moment the agent reads what was sent, and never comes where
// the agent read it in time.

import { useEffect, useState } from 'preact/hooks';
import { presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';
import type { Entry } from '../shared/session.ts';
import { meta, useTold } from './live.ts';

const SENDING = new Set(['brief', 'rebrief', 'answer', 'message', 'changes', 'revise', 'pin', 'pin-reply']);

let named: Promise<{ name: string; id: string }> | null = null;

/** What the person sent last, while the agent has not read it: whether to say so now, or when. */
export function unheard(entries: readonly Entry[], read: number, after: number, now: number): { now: boolean; at: number } | null {
  const sent = entries.findLast((one) => one.from === 'person' && SENDING.has(one.kind));
  if (!sent || read >= sent.seq) return null;
  const at = Date.parse(sent.at) + after;
  return { now: now >= at, at };
}

export function Unheard() {
  const told = useTold();
  const [, again] = useState(0);
  const [nudge, setNudge] = useState('');
  const [copied, setCopied] = useState(false);
  const found = told?.agent && told.session ? unheard(told.session.entries, told.read ?? 0, told.nudgeAfterMs ?? 45_000, Date.now()) : null;
  const shown = usePresence(Boolean(found?.now), { kind: 'fade' });
  // Drawn again when the while runs out (one timer, for that moment alone).
  useEffect(() => {
    if (!found || found.now) return;
    const timer = window.setTimeout(() => again((n) => n + 1), found.at - Date.now() + 100);
    return () => window.clearTimeout(timer);
  }, [found?.at, found?.now]);
  useEffect(() => {
    if (!found?.now) return setCopied(false);
    named ??= meta();
    void named.then(({ name, id }) => setNudge(`Carry on the ${name} interview: run \`${id} wait\` and answer what's waiting.`));
  }, [found?.now]);
  if (!shown.rendered) return null;
  const copy = () => navigator.clipboard.writeText(nudge).then(() => setCopied(true), () => setCopied(false));
  return (
    <p {...presenceProps(shown, 'unheard')} role="status">
      Your agent hasn't picked this up.{' '}
      <button type="button" class="unheard-copy" onClick={() => void copy()} disabled={!nudge} title={nudge}>
        {copied ? 'Copied' : 'Copy nudge'}
      </button>
    </p>
  );
}
