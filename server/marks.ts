// Who is at work on what in the factory (argofab-31): `std/agent-reactions` puts the agent's own ⏳ on what it was asked
// as its turn begins and takes it off as it ends, on a message of the channel or a comment of a record. Read with each
// message and comment, and kept up by the events that say one put there or taken back, so the panel says an agent is
// at work because it is, never because a time has not passed.

import type { Heard } from './mythwright.ts';

/** The mark an agent has on what it is at work on, as Mythwright ships it (a factory may set another: not read). */
export const AT_WORK_MARK = '⏳';

/** The events of the factory's stream that say a reaction put on, or taken back: of a message, and of a comment. */
export const MARK_TOPICS = 'channel.reaction,comment.reacted';

/** A comment's key, as an entry read from it names it (`pinOf`): its record, and the number it was said at. */
export const commentKey = (record: unknown, seq: unknown) => `${record}#${seq}`;

export class Marks {
  private on = new Map<string, Set<string>>();
  /** When an event last said something of each: what was asked of the factory before then is older, and left. */
  private heardAt = new Map<string, number>();

  /** The reactions a message or a comment was read with, asked for at `asked` (milliseconds). */
  read(key: string, reactions: unknown, asked: number): void {
    if ((this.heardAt.get(key) ?? 0) >= asked) return;
    const mark = (Array.isArray(reactions) ? reactions : []).find((one) => one?.emoji === AT_WORK_MARK);
    const actors = ((mark?.by ?? []) as { actor?: unknown }[]).map((one) => String(one?.actor ?? '')).filter(Boolean);
    if (actors.length) this.on.set(key, new Set(actors));
    else this.on.delete(key);
  }

  /** One put on or taken back, as the factory's event says it; whether that changed anything kept here. */
  heard(event: Heard): boolean {
    const data = event.data as Record<string, unknown>;
    if (data.emoji !== AT_WORK_MARK) return false;
    const key = event.topic === 'comment.reacted' ? commentKey(data.record, data.comment) : String(data.id ?? '');
    const by = String(data.by ?? '');
    if (!key || !by) return false;
    this.heardAt.set(key, Date.now());
    const actors = this.on.get(key) ?? new Set<string>();
    const had = actors.has(by);
    if (data.did === 'removed') actors.delete(by);
    else actors.add(by);
    if (actors.size) this.on.set(key, actors);
    else this.on.delete(key);
    return had !== actors.has(by);
  }

  /** Whether the agent of this name is at work on it. */
  has(key: string, agent: string): boolean {
    return this.on.get(key)?.has(`agent:${agent}`) ?? false;
  }
}
