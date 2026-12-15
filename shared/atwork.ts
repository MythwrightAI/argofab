// Where the agent is with what the person said last somewhere (argofab-25: a pin's thread, changes asked, an answer):
// sent, until the agent's `wait` hands it over; at work from then, until the agent answers there, waits again, or a
// wait's own time passes with neither (an agent at work waits again within it); then only seen. None where the agent
// answered last. In a channel nothing is guessed: what the agent is at work on is what it has its ⏳ on there
// (`atWork`, argofab-31). Pure: the panel draws it from what the server tells it.

/** A wait's own time (`argofab wait` gives up after 110 seconds): past it with no answer and no wait, only seen. */
export const AT_WORK_MS = 110_000;

export type With = 'sent' | 'seen' | 'working';

/** What the server tells of the agent's reading: how far, when it was last handed something, and whether it waits. */
export interface Reading {
  read: number;
  readAt: string | null;
  waiting: boolean;
  /** In a channel, the person's entries (by number) the agent has its ⏳ on now; null where it is told by its wait. */
  atWork?: readonly number[] | null;
}

export function agentWith(said: { seq: number; answered: boolean }, reading: Reading, now: number): With | null {
  if (said.answered) return null;
  if (reading.atWork) return reading.atWork.includes(said.seq) ? 'working' : reading.read < said.seq ? 'sent' : 'seen';
  if (reading.read < said.seq) return 'sent';
  if (reading.waiting) return 'seen';
  const at = reading.readAt ? Date.parse(reading.readAt) : Number.NaN;
  return Number.isFinite(at) && now - at < AT_WORK_MS ? 'working' : 'seen';
}

/** When what is said of it next changes by time alone (at work giving way to seen), or none. */
export function changesAt(state: With | null, reading: Reading): number | null {
  if (state !== 'working' || !reading.readAt || reading.atWork) return null;
  return Date.parse(reading.readAt) + AT_WORK_MS;
}

/** It said in words, the agent by its name: "Sent to Claude", "Seen by Claude", "Claude is at work on it". */
export function withSaid(state: With, agent: string): string {
  return state === 'sent' ? `Sent to ${agent}` : state === 'seen' ? `Seen by ${agent}` : `${agent} is at work on it`;
}
