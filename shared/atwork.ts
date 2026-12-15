// Where the agent is with what the person said last somewhere (argofab-25: a pin's thread, changes asked, an answer):
// sent, until the agent's `wait` hands it over; at work from then, while the agent is (the server says so, argofab-39:
// until it waits again, or has been silent too long); then only seen. None where the agent answered last. In a channel
// what it is at work on is what it has its ⏳ on there (`atWork`, argofab-31). Pure, and no time is guessed here.

export type With = 'sent' | 'seen' | 'working';

/** What the server tells of the agent: how far it has read, and whether it is at work. */
export interface Reading {
  read: number;
  working: boolean;
  /** In a channel, the person's entries (by number) the agent has its ⏳ on now; null where it is told by its wait. */
  atWork?: readonly number[] | null;
}

export function agentWith(said: { seq: number; answered: boolean }, reading: Reading): With | null {
  if (said.answered) return null;
  if (reading.atWork) return reading.atWork.includes(said.seq) ? 'working' : reading.read < said.seq ? 'sent' : 'seen';
  if (reading.read < said.seq) return 'sent';
  return reading.working ? 'working' : 'seen';
}

/** It said in words, the agent by its name: "Sent to Claude", "Seen by Claude", "Claude is at work on it". */
export function withSaid(state: With, agent: string): string {
  return state === 'sent' ? `Sent to ${agent}` : state === 'seen' ? `Seen by ${agent}` : `${agent} is at work on it`;
}
