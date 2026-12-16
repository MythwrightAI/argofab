// The models a person's own agent may run on, where it named none (argofab-60): Mythwright knows how each program it has
// a package for is asked for its own list, with no prompt, so the panel asks Mythwright (`/api/providers/<name>/models`)
// and never the agent nor its program. The agent is matched to a package by the name it gave. Where Mythwright has that
// package, it is asked as the agent connects, in the background; in the panel's own engine a package is added only as
// the person picks it, so there it is added and asked as they first open the menu of models. Again only when they press
// Refresh. Where nothing fits, nothing answers or Mythwright refuses, there is no list, and the menu offers to ask the
// agent as before.

import type { Offer, Package } from '../shared/offered.ts';
import { offersOf, packageOf } from '../shared/offered.ts';
import type { Factory } from './factory.ts';

/** What Mythwright lists for an agent: the program's title as its package says it, and its models. */
export interface Listed {
  by: string;
  models: Offer[];
}

const at = encodeURIComponent;

export class Offered {
  private factory: Factory;
  private changed: () => void;
  /** By agent, as it connected: what was listed, or null while it is asked and where there is none. */
  private kept = new Map<string, Listed | null>();

  /** Being asked now: the person's press may have started the agent's program, so the menu says so. */
  private asking = new Set<string>();

  constructor(factory: Factory, changed: () => void) {
    this.factory = factory;
    this.changed = changed;
  }

  private key = (agent: { name: string; joined: string }) => `${agent.joined} ${agent.name}`;

  /** What is listed for this agent now; the first time it is asked for, Mythwright is asked behind it. */
  of(agent: { name: string; joined: string }): Listed | null {
    const key = this.key(agent);
    const known = this.kept.get(key);
    if (known !== undefined) return known;
    // One agent holds the door at a time: the one before it is done with.
    this.kept.clear();
    this.kept.set(key, null);
    void this.ask(agent, 'there').then((listed) => listed && this.keep(key, listed), () => undefined);
    return null;
  }

  /** Whether its program is being asked which models it offers now. */
  isAsking(agent: { name: string; joined: string }): boolean {
    return this.asking.has(this.key(agent));
  }

  /** The menu opened by the person: what could not be listed as the agent connected is asked for now. */
  async opened(agent: { name: string; joined: string }): Promise<void> {
    const listed = this.kept.get(this.key(agent)) ? null : await this.ask(agent, 'add').catch(() => null);
    if (listed) this.keep(this.key(agent), listed);
  }

  /** Refresh: has the program asked again. What was listed stands until it answers; refused, Mythwright's sentence. */
  async again(agent: { name: string; joined: string }): Promise<void> {
    const listed = await this.ask(agent, 'again');
    if (listed) this.keep(this.key(agent), listed);
  }

  /** The models of one of Mythwright's programs, picked by the person: its package is added to the panel's own engine then. */
  async forProgram(program: string): Promise<Offer[]> {
    if (!program || program === 'builtin') return [];
    await this.factory.package(program);
    return offersOf((await this.factory.api.get(`/api/providers/${at(program)}/models`)).models);
  }

  private keep(key: string, listed: Listed): void {
    // An agent that has been taken over from meanwhile is nobody's to list for.
    if (!this.kept.has(key)) return;
    this.kept.set(key, listed);
    this.changed();
  }

  private async ask(agent: { name: string; joined: string }, how: 'there' | 'add' | 'again'): Promise<Listed | null> {
    const api = this.factory.api;
    const said = await api.get('/api/packages');
    const read = (rows: unknown): Package[] => ((rows ?? []) as Record<string, unknown>[]).filter((one) => one.agent && one.available).map((one) => ({ name: String(one.name), title: String(one.title ?? one.name), program: String(one.program ?? '') }));
    const there = read(said.packages);
    const found = packageOf(agent.name, [...there, ...(this.factory.own ? read(said.offered) : [])]);
    if (!found) return null;
    if (!there.includes(found) && how === 'there') return null;
    const key = this.key(agent);
    this.asking.add(key);
    this.changed();
    try {
      if (!there.includes(found)) await this.factory.package(found.name);
      const path = `/api/providers/${at(found.name)}/models`;
      const models = offersOf((how === 'again' ? await api.post(path) : await api.get(path)).models);
      return models.length ? { by: found.title, models } : null;
    } finally {
      this.asking.delete(key);
      this.changed();
    }
  }
}
