// An interview held in a Mythwright project's channel (decision 0030), as the panel's server keeps it: from the
// person's first message the factory has a project for it (with no fleet: its team comes with the plan) and a channel
// in that project, and what the person types or chooses in the panel is said there, as them. The agent asks there,
// with its own sign-in, never through this server; the panel is a view over the channel, read again whenever the
// factory says something was said or answered there (it never polls).
//
// What is said in the channel, as the session's entries, is `shared/fromchannel.ts`; it is kept in the session's
// folder as a copy (`heard.json`), so the panel shows it while the factory is out of reach. The files the person
// attaches are kept in the session's folder too, as in an interview of files, and sent with what they went with.

import { readFileSync } from 'node:fs';
import { brand } from '../shared/brand.ts';
import type { ChannelMessage, FromChannel } from '../shared/fromchannel.ts';
import { askedIn, entriesFromChannel, SKIPPED } from '../shared/fromchannel.ts';
import type { Asked, Attached } from '../shared/session.ts';
import { admit, Refused } from '../shared/session.ts';
import { BuildRefused } from './building.ts';
import type { Factory } from './factory.ts';
import { FactoryRefused } from './factory.ts';
import type { Heard } from './mythwright.ts';
import { MythwrightRefused } from './mythwright.ts';
import type { Channelled, Session, Store } from './store.ts';

const at = (part: string) => encodeURIComponent(part);
/** Words a project's first name does not end on. */
const SMALL = new Set(['a', 'an', 'the', 'for', 'my', 'our', 'your', 'of', 'to', 'and', 'or', 'with', 'in', 'on', 'that', 'which', 'i', 'we']);
/** How many of a channel's messages are read at a time, going back. */
const PAGE = 100;

/** What went wrong, said for the person: a refusal of the factory's with its status, or that it is out of reach. */
function refused(error: unknown): never {
  if (error instanceof Refused) throw new BuildRefused(409, error.message);
  if (error instanceof MythwrightRefused || error instanceof FactoryRefused) throw new BuildRefused(error.status >= 400 && error.status < 500 ? error.status : 503, error.message);
  throw error;
}

/** A project's id and title from the first words of what the person wants made, until the agent names it. */
export function firstName(brief: string): { id: string; title: string } {
  const first = brief.replace(/\s+/g, ' ').trim().split(' ').slice(0, 6);
  // Not ending on a small word ("a tile map editor for my"): "a tile map editor".
  while (first.length > 1 && SMALL.has(first.at(-1)!.toLowerCase().replace(/[^a-z]/g, ''))) first.pop();
  const words = first.join(' ').replace(/[.,;:!?]+$/, '');
  const title = words.length > 60 ? `${words.slice(0, 57).trimEnd()}…` : words || 'A new application';
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'application';
  return { id, title };
}

export class ChannelInterview {
  private store: Store;
  private factory: Factory;
  private changed: () => void;
  private following: { session: string; stop: () => void } | null = null;
  private reading = new Map<string, Promise<void>>();
  private again = new Set<string>();
  private closed = false;

  constructor(store: Store, factory: Factory, changed: () => void) {
    this.store = store;
    this.factory = factory;
    this.changed = changed;
  }

  /**
   * What the person wants made, from the front screen: a project for it in the factory (with no fleet), a channel in
   * that project, the session held in it, and the brief said there as the person. The session, read from the channel.
   */
  async begin(open: Session | null, text: string, files: Attached[]): Promise<Session> {
    if (!text.trim() && !files.length) throw new BuildRefused(409, 'Say what you want made first.');
    const api = this.factory.api;
    try {
      const me = await api.get('/api/me');
      const person = String(me.actor ?? (me.account?.id ? `user:${me.account.id}` : ''));
      if (!person) throw new BuildRefused(503, `The Mythwright factory at ${this.factory.where()} did not say who you are there; sign in again (mw login).`);
      const named = firstName(text);
      const project = await this.factory.project(named.id, named.title, ['fleet']);
      const channel = await this.channel(project);
      // An interview opened and never begun (the panel opened, nothing said) is the one begun now.
      const fresh = open && !open.heard && !open.local.some((one) => one.kind !== 'started' && one.kind !== 'steps') ? open : null;
      const session = fresh ?? this.store.create('person');
      this.store.setChannel(session, { project, channel, person, files: {} });
      this.store.write(session, { kind: 'project', from: 'system', project, name: named.title });
      await this.post(session, { body: text }, files);
      await this.read(session);
      this.watch(session);
      return session;
    } catch (error) {
      return refused(error);
    }
  }

  /** The person's answer to a question asked in the channel (or a change of it): by its decide, or in its thread. */
  async answer(session: Session, asked: Extract<Asked, { kind: 'answer' | 'revise' }>): Promise<void> {
    try {
      // Held to the same checks as any answer, against the session as the channel last said it.
      admit(session.state, asked);
      const where = (session.heard ?? []).findLast((one): one is FromChannel & { kind: 'ask' | 'reword' | 'reask' } => (one.kind === 'ask' && one.id === asked.question) || ((one.kind === 'reword' || one.kind === 'reask') && one.question === asked.question));
      if (!where) throw new Refused(`There is no question ${asked.question} in the channel to answer.`);
      const chosen = asked.chosen ?? [];
      const text = (asked.text ?? '').trim();
      const files = asked.files ?? [];
      const multi = session.state.questions.find((one) => one.id === asked.question)?.multi ?? false;
      if (where.by === 'decide') {
        const comment = text || (asked.kind === 'answer' && asked.skipped && !chosen.length ? SKIPPED : undefined);
        const said = await this.factory.api.post(`/api/messages/${at(where.message)}/decide`, {
          block: where.block,
          ...(chosen.length ? { choice: multi ? chosen : chosen[0] } : {}),
          ...(comment ? { comment } : {}),
        });
        const nth = Number((said.block?.history ?? []).at(-1)?.nth ?? 0);
        if (files.length) await this.post(session, { body: 'Attached with my answer.', thread: where.message }, files, `${where.message}#${nth}`);
      } else {
        const words = text || (asked.kind === 'answer' && asked.skipped ? SKIPPED : '');
        const body = chosen.length ? [`Chose: ${chosen.join(' | ')}`, ...(words ? [words] : [])].join('\n') : words;
        await this.post(session, { body: body || SKIPPED, thread: where.message }, files);
      }
      await this.read(session);
    } catch (error) {
      refused(error);
    }
  }

  /** Something the person says to the agent, in the channel. */
  async message(session: Session, text: string, files: Attached[]): Promise<void> {
    try {
      if (!text.trim() && !files.length) throw new Refused('Say something first.');
      await this.post(session, { body: text }, files);
      await this.read(session);
    } catch (error) {
      refused(error);
    }
  }

  /** Follows the open session's channel, where it is held in one: read again each time something is said or
   *  answered there, each time the event stream opens, and where events were missed. */
  watch(session: Session | null): void {
    const where = session && this.store.channelOf(session);
    if (this.closed || (this.following && this.following.session === (where ? session!.id : ''))) return;
    this.following?.stop();
    this.following = null;
    if (!session || !where) return;
    const id = session.id;
    const again = () => {
      const now = this.store.get(id);
      if (now) void this.read(now).catch(() => undefined);
    };
    const stop = this.factory.api.follow('channel.message,channel.decided', {
      heard: (event: Heard) => {
        if (event.data.channel === where.channel) again();
      },
      connected: again,
      behind: again,
    });
    this.following = { session: id, stop };
  }

  stop(): void {
    this.closed = true;
    this.following?.stop();
    this.following = null;
  }

  /** Reads the channel again into the session (once at a time; asked meanwhile, once more after). */
  read(session: Session): Promise<void> {
    const running = this.reading.get(session.id);
    if (running) {
      this.again.add(session.id);
      return running;
    }
    const one = (async () => {
      try {
        do {
          this.again.delete(session.id);
          const where = this.store.channelOf(session);
          if (!where) return;
          const messages = await this.messages(where);
          this.store.hear(session, entriesFromChannel(messages, where.person));
          this.changed();
        } while (this.again.has(session.id));
      } finally {
        this.reading.delete(session.id);
      }
    })();
    this.reading.set(session.id, one);
    return one;
  }

  /** The channel's messages, oldest first, with the threads of the questions answered in them. */
  private async messages(where: Channelled): Promise<ChannelMessage[]> {
    const api = this.factory.api;
    const top: ChannelMessage[] = [];
    let before = '';
    for (;;) {
      const page = ((await api.get(`/api/channels/${at(where.channel)}/messages?limit=${PAGE}${before ? `&before=${at(before)}` : ''}`)).messages ?? []) as ChannelMessage[];
      top.unshift(...page);
      if (page.length < PAGE) break;
      before = page[0]!.id;
    }
    const threads = top.filter((one) => one.author.startsWith('agent:') && Number((one as { replies?: number }).replies ?? 0) > 0 && askedIn(one.body)?.by === 'reply');
    const under = await Promise.all(threads.map(async (one) => (((await api.get(`/api/channels/${at(where.channel)}/messages?thread=${at(one.id)}`)).messages ?? []) as ChannelMessage[]).filter((reply) => reply.id !== one.id)));
    return [...top, ...under.flat()];
  }

  /** A channel for the project, named after it (or after it with a number, where that name is taken). */
  private async channel(project: string): Promise<string> {
    let last: unknown;
    for (const name of [project, `${project}-interview`, `${project}-interview-2`]) {
      try {
        const made = await this.factory.api.post('/api/channels', { name, project, topic: `The interview, as ${brand.name} holds it` });
        return String(made.id);
      } catch (error) {
        last = error;
        if (!(error instanceof MythwrightRefused) || error.status !== 409) break;
      }
    }
    throw last;
  }

  /** Says something in the channel as the person, with the files they attached sent with it; kept by its message
   *  (or by `key`, an answer kept beside a question). */
  private async post(session: Session, said: { body: string; thread?: string }, files: Attached[], key?: string): Promise<string> {
    const where = this.store.channelOf(session)!;
    const api = this.factory.api;
    const attachments: string[] = [];
    for (const file of files) {
      const kept = await api.send(`/api/channels/${at(where.channel)}/attachments?name=${at(file.name)}`, readFileSync(file.path), file.type);
      attachments.push(String(kept.id));
    }
    const message = await api.post(`/api/channels/${at(where.channel)}/messages`, { ...said, ...(attachments.length ? { attachments } : {}) });
    if (files.length) this.store.setChannel(session, { ...where, files: { ...where.files, [key ?? String(message.id)]: files } });
    return String(message.id);
  }
}
