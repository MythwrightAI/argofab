// Under the person's composer, once what they sent sits unread: their agent is not listening (its turn ended with no
// `wait` open), or it has not read it within a while. One line, with a nudge to paste into the agent's terminal; it
// leaves the moment the agent reads what was sent.

import { useEffect, useState } from 'preact/hooks';
import { presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';
import type { Entry } from '../shared/session.ts';
import { meta, useTold } from './live.ts';

/** How long what was sent may sit unread while the agent is listening before the line says so. */
const UNHEARD_MS = 20_000;
const SENDING = new Set(['brief', 'answer', 'message', 'changes', 'revise', 'pin', 'pin-reply']);

let named: Promise<{ name: string; id: string }> | null = null;

/** What the person sent last, while the agent has not read it: whether to say so now, or when. */
export function unheard(entries: readonly Entry[], read: number, listening: boolean, now: number): { now: boolean; at: number } | null {
  const sent = entries.findLast((one) => one.from === 'person' && SENDING.has(one.kind));
  if (!sent || read >= sent.seq) return null;
  const at = Date.parse(sent.at) + UNHEARD_MS;
  return { now: !listening || now >= at, at };
}

export function Unheard() {
  const told = useTold();
  const [, again] = useState(0);
  const [nudge, setNudge] = useState('');
  const [copied, setCopied] = useState(false);
  const found = told?.agent && told.session ? unheard(told.session.entries, told.read ?? 0, told.listening, Date.now()) : null;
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
