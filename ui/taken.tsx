// Under what the person wrote, what became of it (argofab-73), said by the panel itself and at once: Sent, then Read as
// the agent takes it, until the agent says something after it, which is the answer to it. Read and with no word for
// longer than look.toml's `slow_after`, it says plainly how long the agent has been at it.

import { useEffect, useState } from 'preact/hooks';
import type { Entry } from '../shared/session.ts';
import { agentWith } from '../shared/atwork.ts';
import { whileSaid } from '../shared/taken.ts';
import { readingOf } from './atwork.ts';
import type { Told } from './live.ts';
import { slowAfterMs } from './look.ts';

export function Taken({ told, entry }: { told: Told; entry: Entry }) {
  const [, again] = useState(0);
  const agent = told.agent?.name ?? 'Your agent';
  const state = agentWith({ seq: entry.seq, answered: false }, readingOf(told));
  const read = state !== 'sent';
  // Since it was read, where that is known; else since it was sent.
  const since = Math.max(Date.parse(entry.at), told.readAt ? Date.parse(told.readAt) : 0);
  const at = Date.now() - since;
  const slow = read && at >= slowAfterMs();
  // Drawn again as it becomes slow, then as the words change: each once, never looked at between.
  useEffect(() => {
    if (!read) return;
    const next = !slow ? slowAfterMs() - at : at < 120_000 ? 10_000 : 60_000;
    const timer = window.setTimeout(() => again((n) => n + 1), Math.max(250, next + 50));
    return () => window.clearTimeout(timer);
  });
  return (
    <p class="remark-taken" role="status" data-taken={read ? 'read' : 'sent'}>
      {read ? 'Read' : 'Sent'}
      {slow && (state === 'working' ? `. ${agent} has been at it for ${whileSaid(at)}.` : `. Nothing from ${agent} for ${whileSaid(at)}.`)}
    </p>
  );
}
