// What the person wrote, waiting for an answer (argofab-73). Plain values and pure functions; ui/taken.tsx draws them.

import type { Entry } from './said.ts';

/** What the agent says or does that answers what was written before it. */
const ANSWERING = new Set(['ask', 'say', 'spec', 'prototype', 'reword', 'reask', 'drop', 'pin-reply', 'taken', 'plan', 'team', 'setup']);

/** The last thing the person wrote, while nothing the agent did came after it; null once it has an answer. */
export function unanswered(entries: readonly Entry[]): Entry | null {
  const wrote = entries.findLast((one) => one.kind === 'message');
  return wrote && !entries.some((one) => one.seq > wrote.seq && one.from === 'agent' && ANSWERING.has(one.kind)) ? wrote : null;
}

/** A while in whole minutes, or seconds under two of them, as a person says it. */
export const whileSaid = (ms: number) => (ms < 2_000 ? 'a second' : ms < 120_000 ? `${Math.floor(ms / 1000)} seconds` : `${Math.floor(ms / 60_000)} minutes`);
