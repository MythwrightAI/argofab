// What the agent is at while the person waits (argofab-76), held in memory and kept nowhere: the last thing it did that
// came to the panel's door since it took what they sent, and the list of what it is doing where it says one (`argofab
// doing`; the whole list each time, in the shape of Mythwright's `agent.planned`, whose own will take its place,
// mythwright-1518). The list is over once the next question or the spec is there.

import type { Did, Task } from '../shared/waiting.ts';
import { tells } from '../shared/waiting.ts';

export interface ProgressTold {
  did: Did | null;
  tasks: Task[];
  /** When the list last changed: one standing still for long is said to be so. */
  tasksAt: string | null;
}

/** What ends the work a list was of: the next thing for the person is there. */
const OVER = new Set(['ask', 'reword', 'reask', 'spec', 'leave']);

export class Progress {
  private now: ProgressTold = { did: null, tasks: [], tasksAt: null };

  told = (): ProgressTold => this.now;

  /** The agent took what the person sent. */
  took(): void {
    this.now = { ...this.now, did: { what: 'read', count: 1, at: new Date().toISOString() } };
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
