// What the agent is at while the person waits (argofab-76), held in memory and kept nowhere: the last thing it did that
// came to the panel's door since it took what they sent, and the list of what it is doing where it says one (`argofab
// doing`; the whole list each time, in the shape of Mythwright's `agent.planned`, whose own will take its place,
// mythwright-1518). The list is over once the next question or the spec is there.

import type { DraftTold } from '../shared/shaping.ts';
import type { Did, Task } from '../shared/waiting.ts';
import { tells } from '../shared/waiting.ts';

export interface ProgressTold {
  did: Did | null;
  tasks: Task[];
  /** When the list last changed: one standing still for long is said to be so. */
  tasksAt: string | null;
}

/** With what is being made before approval (argofab-79): the spec as far as it was sent; whether the first one is out
 *  with the agent still at the rest of it; and how long this took in the person's own earlier interviews. */
export interface MakingTold extends ProgressTold {
  draft: DraftTold;
  figures: string[];
  rest: boolean;
  before: number[];
}

/** What ends the work a list was of: the next thing for the person is there. */
const OVER = new Set(['ask', 'reword', 'reask', 'leave']);

export class Progress {
  private now: ProgressTold = { did: null, tasks: [], tasksAt: null };
  /** The last entry there as the agent last waited on the person; none since the server began. */
  private waitedAt: number | null = null;

  told = (): ProgressTold => this.now;

  /** The agent took what the person sent. */
  took(): void {
    this.now = { ...this.now, did: { what: 'read', count: 1, at: new Date().toISOString() } };
  }

  /** The agent waits on the person: with the spec out, all it had to make is made. */
  waited(last: number, out: boolean): void {
    this.waitedAt = last;
    if (out) this.now = { ...this.now, tasks: [], tasksAt: null };
  }

  /** Whether something written as entry `seq` came after the agent last waited: it is still at what goes with it. */
  since(seq: number | undefined): boolean {
    return seq !== undefined && this.waitedAt !== null && seq > this.waitedAt;
  }

  /** A command of the agent's, done. */
  command(what: string): void {
    if (OVER.has(what)) this.now = { did: null, tasks: [], tasksAt: null };
    else if (tells(what)) {
      const was = this.now.did;
      this.now = { ...this.now, did: { what, count: was?.what === what ? was.count + 1 : 1, at: new Date().toISOString() } };
    }
  }

  list(tasks: Task[]): void {
    this.now = { ...this.now, tasks, tasksAt: tasks.length ? new Date().toISOString() : null };
  }

  /** Another agent, or another session: nothing of the one before. */
  clear(): void {
    this.now = { did: null, tasks: [], tasksAt: null };
  }
}
