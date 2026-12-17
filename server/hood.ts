// What the person may look under (argofab-116, decision 0049). For everyone: how a card is built, the fourth layer of the
// plan, in words, folded under its details. Behind Developer tools alone (Profile's switch, `developer_tools`): what runs
// the interview (argofab-36's lines), and the project's channels, read and written as the person, its pages, its tables
// and what runs there, as Mythwright has them; and under a card's build, its ids and its whole answers. Every route here
// but the card's build refuses while the switch is off. Everything is asked of Mythwright with the panel's own key, and
// what it refuses is said in its own sentence.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { Answer, json, send } from './answers.ts';
import type { DevLine } from './devtools.ts';
import { entryLines, fileLines, newestFirst } from './devtools.ts';
import type { Factory } from './factory.ts';
import type { Session, Store } from './store.ts';

const at = (part: string) => encodeURIComponent(part);
const MESSAGES = 50;
const ROWS = 200;

export interface HoodNeeds {
  store: Store;
  factory: Factory;
  /** Whether Developer tools is on, as the person's profile says now. */
  developer: () => boolean;
  /** The agent's commands as they came to the panel's door. */
  commands: () => DevLine[];
  /** In a channel's interview, Mythwright's own lines of it (ChannelInterview.hood). */
  channelLines: (session: Session) => Promise<DevLine[]>;
  changed: () => void;
}

/** What a card's build says, each part as Mythwright has it or a sentence why it could not be read. */
export interface Built {
  card: string;
  branch: { name: string; commits: { subject: string; at: number; author: string }[]; stat: string } | null;
  /** Why there is no branch to show, in Mythwright's words, where there is none. */
  noBranch: string;
  review: { stage: string; says: string; person: boolean; reviewers: number } | null;
  rounds: { n: number; turns: { agent: string; does: string; status: string }[] }[];
  spent: { turns: number; tookMs: number; costUsd: number | null } | null;
  history: { at: string; who: string; said: string }[];
  /** A part that could not be read, and why. */
  unread: string[];
  /** Behind Developer tools: the card's id, its address in Mythwright, and each answer whole. */
  raw?: { id: string; address: string; answers: Record<string, unknown> };
}

const text = (value: unknown) => (typeof value === 'string' ? value : value === undefined || value === null ? '' : String(value));

/** A card's build from Mythwright's answers about it: its branch, its review, its rounds and their cost, its history. */
export function builtOf(card: string, answers: { diff?: any; review?: any; cost?: any; history?: any }, unread: string[]): Built {
  const worked = answers.diff?.worked;
  const branch = worked && typeof worked === 'object' ? { name: text(worked.branch), commits: (Array.isArray(worked.commits) ? worked.commits : []).slice(0, 20).map((one: any) => ({ subject: text(one.subject), at: Number(one.at) || 0, author: text(one.author) })), stat: text(worked.stat).slice(0, 4000) } : null;
  const review = answers.review && typeof answers.review === 'object' ? { stage: text(answers.review.stage), says: text(answers.review.says), person: answers.review.person === true, reviewers: Number(answers.review.reviewers) || 0 } : null;
  const rounds = (Array.isArray(answers.cost?.rounds) ? answers.cost.rounds : []).map((round: any) => ({ n: Number(round.n) || 0, turns: (Array.isArray(round.turns) ? round.turns : []).map((turn: any) => ({ agent: text(turn.agent), does: text(turn.does), status: text(turn.status) })) }));
  const all = answers.cost?.spent;
  const spent = all && typeof all === 'object' ? { turns: Number(all.turns) || 0, tookMs: Number(all.took_ms) || 0, costUsd: typeof all.cost_usd === 'number' ? all.cost_usd : null } : null;
  const history = (Array.isArray(answers.history?.history) ? answers.history.history : []).slice(-40).map((line: any) => ({ at: typeof line.ts === 'number' ? new Date(line.ts).toISOString() : text(line.ts), who: text(line.who), said: text(line.said) || text(line.topic) }));
  return { card, branch, noBranch: branch ? '' : text(answers.diff?.said), review, rounds, spent, history, unread };
}

export class Hood {
  private readonly needs: HoodNeeds;
  constructor(needs: HoodNeeds) {
    this.needs = needs;
  }

  private projectOf(session: Session | null): string {
    if (!session) throw new Answer(404, 'There is no interview open.');
    const project = session.state.project ?? this.needs.store.channelOf(session)?.project;
    if (!project) throw new Answer(404, 'This interview has no Mythwright project yet: it is made with the plan.');
    return project;
  }

  private ask = async (path: string): Promise<any> => this.needs.factory.api.get(path);

  /** A card's build, for everyone; its ids and answers whole only with Developer tools on. */
  async built(card: string): Promise<Built> {
    const unread: string[] = [];
    const read = async (what: string, path: string) => {
      try {
        return await this.ask(path);
      } catch (error) {
        unread.push(`${what}: ${(error as Error).message}`);
        return undefined;
      }
    };
    const [diff, review, cost, history] = await Promise.all([read('its branch', `/api/board/items/${at(card)}/diff`), read('its review', `/api/board/items/${at(card)}/review`), read('its rounds', `/api/board/items/${at(card)}/cost`), read('its history', `/api/records/${at(card)}/history`)]);
    const built = builtOf(card, { diff, review, cost, history }, unread);
    if (this.needs.developer()) built.raw = { id: card, address: `${this.needs.factory.where()}/card/${at(card)}`, answers: { diff, review, cost, history } };
    return built;
  }

  /** Answers a route of its own, or says it has none. */
  async answer(method: string, path: string, request: IncomingMessage, response: ServerResponse): Promise<boolean> {
    const card = path.match(/^\/api\/card\/([^/]+)\/built$/);
    if (method === 'GET' && card) {
      const id = decodeURIComponent(card[1]!);
      // A card of this interview's board alone: Mythwright's ids are the project's, a dash and a number.
      if (!id.startsWith(`${this.projectOf(this.needs.store.open())}-`)) throw new Answer(404, 'That card is not on this plan.');
      return send(response, 200, await this.built(id)), true;
    }
    if (path !== '/api/devtools' && !path.startsWith('/api/devtools/')) return false;
    if (!this.needs.developer()) throw new Answer(403, 'Developer tools is off: turn it on in Help and settings, Profile.');
    const { store } = this.needs;
    const session = store.open();
    if (method === 'GET' && path === '/api/devtools') {
      // What runs the interview, read only, the newest first; in a channel, Mythwright's too (argofab-36).
      if (!session) return send(response, 200, { lines: [] }), true;
      const own = [...entryLines(session), ...this.needs.commands(), ...fileLines(join(store.dir, 'sessions', session.id))];
      const theirs = store.channelOf(session) ? await this.needs.channelLines(session).catch((error: Error) => [{ id: 'hood-unread', kind: 'problem', at: new Date().toISOString(), title: `Mythwright was not read: ${error.message}`, data: {} }]) : [];
      return send(response, 200, { lines: newestFirst([...own, ...theirs]) }), true;
    }
    const project = this.projectOf(session);
    const there = this.needs.factory.where();
    if (method === 'GET' && path === '/api/devtools/project') {
      const [channels, pages, tables, processes, agents] = await Promise.all([
        this.ask('/api/channels').then((said) => ((said.channels ?? []) as any[]).filter((one) => one.project === project)),
        this.ask('/api/pages').then((said) => ((said.pages ?? []) as any[]).filter((one) => (one.project ?? one.data?.project) === project)),
        this.ask(`/api/collections?project=${at(project)}`).then((said) => (said.collections ?? []) as any[]),
        this.ask(`/api/processes?project=${at(project)}`).then((said) => (said.instances ?? []) as any[]),
        this.ask('/api/agents').then((said) => ((said.agents ?? []) as any[]).filter((one) => one.project === project)),
      ]);
      return (
        send(response, 200, {
          project,
          address: `${there}/project/${at(project)}`,
          channels: channels.map((one) => ({ id: text(one.id), name: text(one.name), title: text(one.title ?? one.topic) })),
          pages: pages.map((one) => ({ id: text(one.id), title: text(one.title ?? one.data?.title) })),
          tables: tables.map((one) => ({ name: text(one.name), title: text(one.title ?? one.name) })),
          processes: processes.map((one) => ({ id: text(one.id), blueprint: text(one.blueprint ?? one.behaviour), state: text(one.state ?? one.status), data: one })),
          agents: agents.map((one) => ({ name: text(one.name), program: text(one.adapter ?? one.program), state: text(one.state ?? (one.active === false ? 'stopped' : 'active')) })),
        }),
        true
      );
    }
    const channel = path.match(/^\/api\/devtools\/channel\/([^/]+)$/);
    if (channel) {
      const id = decodeURIComponent(channel[1]!);
      await this.ownChannel(project, id);
      if (method === 'POST') {
        const body = String((await json(request)).text ?? '').trim();
        if (!body) throw new Answer(400, 'Say something to post.');
        // As the person: the panel's key is theirs in the engine, as a channel's interview says their answers.
        await this.needs.factory.api.post(`/api/channels/${at(id)}/messages`, { body });
        this.needs.changed();
      }
      const said = await this.ask(`/api/channels/${at(id)}/messages?limit=${MESSAGES}`);
      return send(response, 200, { messages: ((said.messages ?? []) as any[]).map((one) => ({ id: text(one.id), who: text(one.author_name ?? one.author), body: text(one.body), at: typeof one.created === 'number' ? new Date(one.created).toISOString() : text(one.created) })), address: `${there}/channels/${at(id)}` }), true;
    }
    const page = method === 'GET' && path.match(/^\/api\/devtools\/page\/([^/]+)$/);
    if (page) {
      const said = await this.ask(`/api/pages/${at(decodeURIComponent(page[1]!))}`);
      const found = said.page ?? {};
      if ((found.project ?? found.data?.project) !== project) throw new Answer(404, 'That page is not this project’s.');
      return send(response, 200, { id: text(found.id), title: text(found.title ?? found.data?.title), body: text(found.body ?? found.data?.body), address: `${there}/pages/${at(text(found.id))}` }), true;
    }
    const table = method === 'GET' && path.match(/^\/api\/devtools\/table\/([^/]+)$/);
    if (table) {
      const name = decodeURIComponent(table[1]!);
      const said = await this.ask(`/api/collections/${at(project)}/${at(name)}/records`);
      const rows = ((said.records ?? []) as any[]).slice(0, ROWS).map((one) => ({ id: text(one.id), ...(one.data && typeof one.data === 'object' ? one.data : {}) }));
      return send(response, 200, { name, rows, more: Math.max(0, (said.records ?? []).length - ROWS), address: `${there}/project/${at(project)}/table/${at(name)}` }), true;
    }
    const turns = method === 'GET' && path.match(/^\/api\/devtools\/agent\/([^/]+)\/turns$/);
    if (turns) {
      const said = await this.ask(`/api/agents/${at(decodeURIComponent(turns[1]!))}/turns`);
      return send(response, 200, { turns: ((said.turns ?? []) as any[]).slice(0, 50) }), true;
    }
    throw new Answer(404, 'Developer tools has no such thing.');
  }

  /** A channel of this project's, or a refusal: Developer tools reaches no other. */
  private async ownChannel(project: string, id: string): Promise<void> {
    const channels = ((await this.ask('/api/channels')).channels ?? []) as any[];
    if (!channels.some((one) => one.id === id && one.project === project)) throw new Answer(404, 'That channel is not this project’s.');
  }
}
