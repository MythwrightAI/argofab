// The Mythwright factory the spec is built in (decisions 0019, 0020), reached through its HTTP API as the person who
// runs this server (`mythwright.ts`): the project made for the session, the plan's cards written to its board, the
// board read back as Mythwright says it is, the team and its routing, and its event stream followed so the panel is
// told when the board changes, whoever changed it. Nothing of the board is kept here: Mythwright holds the cards.
//
// Two things still go through Mythwright's command line, the engine's own program (or `mw` for one connected), since its HTTP API
// has no door for them: `mw help`, what Mythwright offers, which the command line keeps itself; and those of the
// commands a setup item says (`mw` lines the person reads and keeps) whose request is not known here exactly
// (`request` in shared/setup.ts), as a blueprint applied and waited for. A check gives a stand-in factory (and a stand-in
// `mw`), or a factory of its own on a port of its own: never the person's.

import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { Board, CardKind, PlanCard, Written } from '../shared/plan.ts';
import { differs } from '../shared/plan.ts';
import { request } from '../shared/setup.ts';
import type { Program } from '../shared/team.ts';
import type { Heard, Way } from './mythwright.ts';
import type { Attached } from '../shared/session.ts';
import { Api, KEY_SCOPES, MythwrightRefused } from './mythwright.ts';
import { naming } from './projected.ts';

/** A sentence saying what went wrong in the factory, and what to do. */
export class FactoryRefused extends Error {
  /** The HTTP status Mythwright answered with, where it answered: 404 for a project or card that is not there. */
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

/** How Mythwright says that who asked holds too little for it. */
export const NEEDS_MORE = /is not allowed to do this|needs \x60|may not save an agent template|whoever manages it makes the first/;

/** What each act that takes more than the panel's key takes, found by asking a real one (argofab-64). */
export const TAKES = {
  environment: ['projects', 'shell', 'secrets:use'],
  rename: ['projects', 'admin'],
  forget: ['projects', 'admin', 'blueprints:read', 'blueprints:run'],
  package: ['admin'],
  workspace: ['projects', 'admin'],
  page: ['projects', 'records', 'blueprints:run', 'admin'],
  template: [...KEY_SCOPES, 'admin'],
} as const;

/** A project's name or id taken already (argofab-55): Mythwright's sentence, whose it is, and the id asked. */
export class ProjectTaken extends FactoryRefused {
  readonly taken: string;
  constructor(message: string, taken: string) {
    super(message, 409);
    this.taken = taken;
  }
}

/** A kind as the board titles it: Feature, Epic. */
const kindName = (kind: string) => kind.charAt(0).toUpperCase() + kind.slice(1);
const at = (part: string) => encodeURIComponent(part);

export class Factory {
  private way: Way;
  readonly api: Api;

  constructor(way: Way) {
    this.way = way;
    this.api = new Api(way);
  }

  /** Whether it is the engine the panel runs itself (decision 0044), and not a Mythwright the person connected. */
  get own(): boolean {
    return this.way.own;
  }

  /** The `mw` an agent of the person's own runs to reach it. */
  agentsMw(): string {
    return this.way.mw();
  }

  /**
   * Something the panel's key is refused, done all the same at the person's press where the engine is the panel's own:
   * first with the key as it is; refused, with a key of just `scopes`, made for this and revoked after it. Called only
   * for what answers a press in the panel, never for a route of the agent's. In a Mythwright the person connected the
   * refusal stands.
   */
  async allowed<T>(scopes: readonly string[], work: (factory: Factory) => Promise<T>): Promise<T> {
    try {
      return await work(this);
    } catch (error) {
      if (!this.way.raised || !(error instanceof FactoryRefused) || !NEEDS_MORE.test(error.message)) throw error;
      return this.ask(() => this.way.raised!(scopes, (way) => work(new Factory(way))));
    }
  }

  /** The factory's address as it is asked. */
  where(): string {
    return this.api.where();
  }

  /** Something asked of the API, its refusal said as a sentence for whoever asked. */
  private async ask<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof MythwrightRefused) throw new FactoryRefused(error.message, error.status);
      throw error;
    }
  }

  /** One `mw` command (what the API has no door for), with the panel's key, at the factory asked; its JSON answer. The
   *  key goes to it in its environment (`MW_TOKEN`), never on its command line, and it reads no sign-in of its own. */
  private async mw(args: string[], json = true): Promise<any> {
    const { url, token } = await this.ask(() => this.way.reach());
    const { program, env: own } = this.way.command();
    const env: NodeJS.ProcessEnv = { ...own, MW_TOKEN: token };
    return new Promise((done, failed) => {
      execFile(program, [...args, ...(json ? ['--json'] : []), '--url', url], { timeout: 60_000, maxBuffer: 64 << 20, env }, (error, stdout, stderr) => {
        if (error && (error as NodeJS.ErrnoException).code === 'ENOENT') return failed(new FactoryRefused(`There is no \`${program}\` here to run that with: install Mythwright.`));
        if (error) return failed(new FactoryRefused(`Mythwright said: ${String(stderr || error.message).trim().replace(/^error:\s*/i, '').split('\n')[0]}`));
        if (!json) return done(stdout);
        try {
          done(stdout.trim() ? JSON.parse(stdout) : {});
        } catch {
          done({ text: stdout });
        }
      });
    });
  }

  /** `mw help` as it prints it: every command and topic of the Mythwright here, read when asked (no HTTP door). */
  async help(): Promise<string> {
    const { program, env } = await this.ask(async () => this.way.command());
    return new Promise((done, failed) => {
      execFile(program, ['help'], { timeout: 30_000, maxBuffer: 8 << 20, env }, (error, stdout, stderr) => {
        if (error && (error as NodeJS.ErrnoException).code === 'ENOENT') return failed(new FactoryRefused(`There is no \`${program}\` here: install Mythwright.`));
        if (error) return failed(new FactoryRefused(`mw help said: ${String(stderr || error.message).trim()}`));
        done(stdout);
      });
    });
  }

  /** One command a setup says (an `mw` line the person kept), as the person; what it answered. Sent as the one request
   *  of the API that does it where `request` knows its shape (no `mw` started for it), else run by `mw`; refused, it is
   *  said in Mythwright's words either way. */
  run(args: string[]): Promise<unknown> {
    const asked = request(args);
    if (!asked) return this.mw(args);
    return this.ask(() => this.api.call(asked.method, asked.path, asked.body));
  }

  /** One request of the API, refused in Mythwright's words. */
  send(method: 'POST' | 'PUT', path: string, body: unknown): Promise<unknown> {
    return this.ask(() => this.api.call(method, path, body));
  }

  /** Whether a factory answers, as whom; a sentence saying how to reach one where none does. */
  /** A project's name where Mythwright has it under that id (or an alias of it); none where it has not. */
  async exists(project: string): Promise<string | null> {
    const there = await this.ask(() => this.api.get(`/api/projects/${at(project)}`).catch((error) => (error instanceof MythwrightRefused && error.status === 404 ? null : Promise.reject(error))));
    return there ? String(there.name ?? there.id ?? project) : null;
  }

  async answers(): Promise<string> {
    const me = await this.ask(() => this.api.get('/api/me'));
    return String(me.account?.name ?? me.name ?? 'someone');
  }

  /**
   * A new project for the build (or, in a channel's interview, for the interview from its first message): made under
   * the id asked, then given its title; its id. A name taken already is refused by Mythwright with a sentence saying
   * whose it is, and that is said to the person as `ProjectTaken`, who chooses: open that project, or call this one
   * something else (argofab-55). It is never made again as id-2. A create that fails once the project is there (its
   * setting up stopped, or its answer lost) is repaired in place.
   */
  async project(id: string, title: string, leave: readonly string[] = []): Promise<string> {
    // Set up as `mw project create` sets one up: with what the factory starts a project with (its board, fleet and
    // library, as its meta says which are on), but what is left out (an interview's project has no fleet until its
    // team is made, decision 0030).
    const starts = await this.ask(() => this.api.get('/api/meta'));
    const setUp: string[] = (starts.project_starts ?? []).filter((one: any) => one.on === true && !leave.includes(String(one.name))).map((one: any) => String(one.name));
    const named = async (made: string) => {
      if (title && title !== made) await this.api.patch(`/api/projects/${at(made)}`, { name: title });
      return made;
    };
    try {
      return await named(String((await this.api.post('/api/projects', { name: id, set_up: setUp })).id));
    } catch (error) {
      if (!(error instanceof MythwrightRefused)) throw error;
      if (error.status === 409 || error.kind === 'conflict') {
        // The project that has it, as Mythwright names it (by its name, it may be under another id); else the id asked.
        const said = error.message.replace(/^Mythwright said: /, '');
        throw new ProjectTaken(said, said.match(/there is already a project .*?\(\x60([^\x60]+)\x60/)?.[1] ?? id);
      }
      // Refused otherwise, or not answered: the project may be there all the same, made by this create (it was not
      // there before it), and is set up again where it is.
      const there = error.status === 401 ? null : await this.api.get(`/api/projects/${at(id)}`).catch(() => null);
      if (there) {
        try {
          return await named(await this.repair(String(there.id ?? id), setUp));
        } catch (again) {
          throw again instanceof MythwrightRefused ? new FactoryRefused(again.message, again.status) : again;
        }
      }
      throw new FactoryRefused(error.message, error.status);
    }
  }

  /**
   * A project whose create failed set up again in place: its setting up (`std/project`) applied again as it was
   * started, where it was; else each of what it starts with applied as `mw project create` applies it (`std/board`,
   * `std/fleet`, `std/docs`), so what was left out stays out. Its id.
   */
  private async repair(project: string, setUp: readonly string[]): Promise<string> {
    const running = await this.api.get(`/api/processes?project=${at(project)}&roots=true`);
    const setting = (running.instances ?? []).find((one: any) => one.project === project && !one.parent && String(one.blueprint ?? '').split('@')[0] === 'std/project');
    if (setting) await this.api.post(`/api/processes/${at(String(setting.id))}/apply`, { wait: true });
    else for (const one of setUp) await this.api.post('/api/apply', { blueprint: `std/${one}`, project });
    return project;
  }

  /** The board's kinds and releases, read beside it. */
  private async named(project: string): Promise<{ kinds: any[]; releases: any[] }> {
    const [kinds, releases] = await Promise.all([this.api.get(`/api/board/${at(project)}/kinds`), this.api.get(`/api/collections/${at(project)}/releases/records`)]);
    return { kinds: kinds.kinds ?? [], releases: releases.records ?? [] };
  }

  /** The project's board as Mythwright says it is, with each card's kind and release by name. */
  async board(project: string): Promise<Board> {
    return this.ask(async () => {
      const [board, { kinds, releases }] = await Promise.all([this.api.get(`/api/board/${at(project)}`), this.named(project)]);
      const title = (rows: any[]) => new Map<string, string>(rows.map((one: any) => [String(one.id), String(one.data?.title ?? '')]));
      const kindOf = title(kinds);
      const releaseOf = title(releases);
      const cards: PlanCard[] = (board.items ?? []).map((item: any) => {
        const more = item.more ?? {};
        return {
          id: String(item.id),
          title: String(item.title ?? ''),
          kind: (kindOf.get(String(more.kind ?? '')) ?? '').toLowerCase(),
          priority: String(more.priority ?? 'normal'),
          labels: (item.labels ?? []).map(String),
          after: (more.after ?? []).map(String),
          milestone: releaseOf.get(String(more.release ?? '')) ?? '',
          done: String(item.body ?? ''),
          status: String(item.status ?? ''),
          partOf: String(more.part_of ?? ''),
        };
      });
      // What a card waits on is what is on the board: Mythwright goes on naming a card in the Trash (so a restore puts
      // it back as it was), which the plan takes as nothing.
      const there = new Set(cards.map((one) => one.id));
      for (const card of cards) {
        card.after = card.after.filter((one) => there.has(one));
        if (!there.has(card.partOf)) card.partOf = '';
      }
      const kindList: CardKind[] = kinds.map((one: any) => ({ name: String(one.data?.title ?? '').toLowerCase(), description: String(one.data?.description ?? ''), colour: String(one.data?.colour ?? 'grey') }));
      return { project: String(board.project ?? project), columns: (board.columns ?? []).map(String), kinds: kindList, cards };
    });
  }

  /** The ids of a board's kinds and releases by name, each milestone made a release where there is none of its name. */
  private async ids(project: string, milestones: string[]): Promise<{ kind: (name: string) => string; release: (name: string) => string }> {
    const { kinds, releases } = await this.named(project);
    const release = new Map<string, string>(releases.map((one: any) => [String(one.data?.title ?? ''), String(one.id)]));
    for (const name of new Set(milestones.filter(Boolean))) {
      if (release.has(name)) continue;
      const made = await this.api.post(`/api/collections/${at(project)}/releases/records`, { fields: { title: name } });
      release.set(name, String(made.id));
    }
    const kind = new Map<string, string>(kinds.map((one: any) => [String(one.data?.title ?? '').toLowerCase(), String(one.id)]));
    return {
      kind: (name) => {
        const id = kind.get(name.toLowerCase());
        if (!id) throw new FactoryRefused(`The board of ${project} has no kind "${name}"; add it with a [[kind]] in the plan.`);
        return id;
      },
      release: (name) => (name ? release.get(name)! : ''),
    };
  }

  /**
   * A plan written to the board: the kinds it adds, releases for its milestones, its new cards added to the first
   * column, every card's Waits on and what it is part of set once all are there (so a new card may wait on another new
   * one), the cards it changes changed and those it takes away put in Mythwright's Trash. The ids each card has on the
   * board, and the cards touched.
   */
  async write(board: Board, plan: readonly Written[], kinds: readonly CardKind[] = []): Promise<{ ids: Record<string, string>; touched: string[] }> {
    return this.ask(async () => {
      const project = board.project;
      for (const kind of kinds) await this.api.post(`/api/board/${at(project)}/kinds`, { add: kindName(kind.name), colour: kind.colour, description: kind.description || null });
      const named = await this.ids(project, plan.filter((one) => !one.remove).map((one) => one.milestone));
      const ids: Record<string, string> = {};
      const touched: string[] = [];
      for (const card of plan) if (card.there) ids[card.id] = card.id;
      for (const card of plan.filter((one) => !one.there && !one.remove)) {
        const fields: Record<string, unknown> = { kind: named.kind(card.kind), priority: card.priority };
        if (card.milestone) fields.release = named.release(card.milestone);
        const added = await this.api.post(`/api/board/${at(project)}/items`, { title: card.title, body: card.done || null, status: board.columns[0] ?? 'backlog', labels: card.labels, fields });
        ids[card.id] = String(added.id);
        touched.push(String(added.id));
      }
      const real = (id: string) => ids[id] ?? id;
      for (const card of plan.filter((one) => !one.remove)) {
        const after = card.after.map(real);
        const was = board.cards.find((one) => one.id === card.id);
        const partOf = card.partOf ? real(card.partOf) : '';
        if (!card.there) {
          const later: Record<string, unknown> = {};
          if (after.length) later.after = after;
          if (partOf) later.part_of = partOf;
          if (Object.keys(later).length) await this.api.patch(`/api/board/items/${at(real(card.id))}`, { fields: later });
          continue;
        }
        if (!was || !differs({ ...card, after, partOf }, was)) continue;
        await this.api.patch(`/api/board/items/${at(card.id)}`, {
          title: card.title,
          body: card.done,
          labels: card.labels,
          fields: { kind: named.kind(card.kind), priority: card.priority, release: named.release(card.milestone) || null, after, part_of: partOf || null },
        });
        touched.push(card.id);
      }
      for (const card of plan.filter((one) => one.there && one.remove)) {
        await this.api.delete(`/api/board/items/${at(card.id)}`);
        touched.push(card.id);
      }
      return { ids, touched };
    });
  }

  /** One card changed as the person asked in the panel; only the fields given. */
  async change(card: string, fields: Partial<Pick<PlanCard, 'title' | 'kind' | 'priority' | 'labels' | 'after' | 'milestone' | 'done' | 'partOf'>>, project: string): Promise<void> {
    return this.ask(async () => {
      const named = await this.ids(project, fields.milestone ? [fields.milestone] : []);
      const own: Record<string, unknown> = {};
      const more: Record<string, unknown> = {};
      if (fields.title !== undefined) own.title = fields.title;
      if (fields.done !== undefined) own.body = fields.done;
      if (fields.labels !== undefined) own.labels = fields.labels;
      if (fields.kind !== undefined) more.kind = named.kind(fields.kind);
      if (fields.priority !== undefined) more.priority = fields.priority;
      if (fields.after !== undefined) more.after = fields.after;
      if (fields.partOf !== undefined) more.part_of = fields.partOf || null;
      if (fields.milestone !== undefined) more.release = named.release(fields.milestone) || null;
      if (Object.keys(own).length || Object.keys(more).length) await this.api.patch(`/api/board/items/${at(card)}`, { ...own, ...(Object.keys(more).length ? { fields: more } : {}) });
    });
  }

  /** What was said on a card, oldest first: Mythwright's own comments on it, as its history says them. */
  async comments(card: string): Promise<{ who: string; body: string; at: number }[]> {
    const history = await this.ask(() => this.api.get(`/api/records/${at(card)}/history`));
    return (history.history ?? []).filter((one: any) => one.topic === 'record.commented').map((one: any) => ({ who: String(one.who ?? one.actor ?? ''), body: String(one.data?.body ?? ''), at: Number(one.ts ?? 0) }));
  }

  /** A comment on a card, as the person, its files attached to the card: one of Mythwright's own, which whoever works
   *  the card reads. */
  async comment(card: string, body: string, files: readonly Attached[] = []): Promise<void> {
    await this.ask(async () => {
      for (const file of files) await this.api.send(`/api/records/${at(card)}/attachments?name=${at(file.name)}`, readFileSync(file.path), file.type);
      await this.api.post(`/api/records/${at(card)}/comments`, { body: naming(body, files) });
    });
  }

  /** A card moved to another column of its board. */
  async move(card: string, column: string): Promise<void> {
    await this.ask(() => this.api.patch(`/api/board/items/${at(card)}`, { status: column }));
  }

  /** A project given another id (and title); the old id answers as an alias. The factory starts again to carry it. */
  async rename(project: string, title: string, id: string): Promise<string> {
    const done = await this.ask(() => this.api.patch(`/api/projects/${at(project)}`, { name: title, id }));
    return String(done.id_change?.to ?? id);
  }

  /**
   * A draft project taken out of the factory: what runs for it stopped first (its board, fleet and the rest, each
   * from its root), then the project forgotten into the Trash, its files left where they are.
   */
  async forget(project: string): Promise<void> {
    await this.ask(async () => {
      const running = await this.api.get(`/api/processes?project=${at(project)}&roots=true`);
      for (const one of (running.instances ?? []).filter((each: any) => each.project === project && !each.parent)) await this.api.post(`/api/processes/${at(String(one.id))}/stop`, {});
      await this.api.delete(`/api/projects/${at(project)}`);
    });
  }

  /**
   * The package of an agent's program, added to the panel's own engine as the person picks it ("Run one for me", a member
   * of the team they start), never before: adding one starts nothing. In a connected Mythwright it is theirs to add.
   */
  async package(name: string): Promise<void> {
    if (!this.own || name === 'builtin') return;
    const { packages, offered } = await this.ask(() => this.api.get('/api/packages'));
    if ((packages ?? []).some((one: any) => one.name === name) || !(offered ?? []).some((one: any) => one.name === name && one.agent)) return;
    await this.allowed(TAKES.package, (factory) => factory.ask(() => factory.api.post('/api/packages', { name })));
  }

  /** The programs agents may run on: the factory's adapters, and its packages with whether each program is here (in
   *  the panel's own engine, one it ships is as good as added: picking it adds it). */
  async programs(): Promise<Program[]> {
    return this.ask(async () => {
      const [packages, agents] = await Promise.all([this.api.get('/api/packages'), this.api.get('/api/agents')]);
      const found: Program[] = (agents.adapters ?? []).map((name: string) => ({ name: String(name), title: String(name), available: true }));
      // `packages` are installed (available: their program is on this machine); `offered` are not installed yet.
      for (const [one, installed] of [...(packages.packages ?? []).map((one: any) => [one, true]), ...(packages.offered ?? []).map((one: any) => [one, false])] as [any, boolean][]) {
        if (one.agent === false) continue;
        const known = found.find((other) => other.name === one.name);
        const program = { name: String(one.name), title: String(one.title ?? one.name), available: (installed || this.own) && Boolean(one.available) };
        if (known) Object.assign(known, program);
        else found.push(program);
      }
      return found;
    });
  }

  /** The agents of a project that are there and active, by name, with their adapter and role. */
  async agents(project: string): Promise<{ name: string; adapter: string; role: string }[]> {
    const listed = await this.ask(() => this.api.get('/api/agents'));
    return (listed.agents ?? []).filter((one: any) => one.project === project && one.active !== false).map((one: any) => ({ name: String(one.name), adapter: String(one.adapter ?? ''), role: String(one.role ?? '') }));
  }

  /** A team written as Mythwright's settings file, applied as one write; the version its rows are at, read first. */
  async applyTeam(project: string, team: (version: number) => string): Promise<void> {
    await this.ask(async () => {
      const file = await this.api.get(`/api/projects/${at(project)}/settings/team`);
      const version = Number(file.version ?? String(file.text ?? '').match(/^version\s*=\s*(\d+)/m)?.[1] ?? 1);
      await this.api.post(`/api/projects/${at(project)}/settings/team/apply`, { text: team(version) });
    });
  }

  /** The project's board stages, each with its record's id. */
  async stages(project: string): Promise<{ id: string; does: string; title: string; column: string }[]> {
    const listed = await this.ask(() => this.api.get(`/api/collections/${at(project)}/stages/records`));
    return (listed.records ?? []).map((one: any) => ({ id: String(one.id), does: String(one.data?.does ?? ''), title: String(one.data?.title ?? ''), column: String(one.data?.column ?? one.data?.title ?? '') }));
  }

  /** A record's fields set. */
  async set(record: string, fields: Record<string, unknown>): Promise<void> {
    await this.ask(() => this.api.patch(`/api/records/${at(record)}`, { fields }));
  }

  /** An agent the person brings, invited into the project: the invitation, a password shown to them once. */
  async invite(name: string, project: string): Promise<string> {
    const made = await this.ask(() => this.api.post('/api/agent/invite', { name, project, template: 'helper' }));
    return String(made.invitation ?? '');
  }

  /** An agent added to the channel of that name. */
  async join(channel: string, agent: string): Promise<void> {
    await this.ask(async () => {
      const channels = await this.api.get('/api/channels');
      const found = (channels.channels ?? []).find((one: any) => one.name === channel);
      if (!found) throw new FactoryRefused(`There is no channel ${channel}.`);
      await this.api.post(`/api/channels/${at(String(found.id))}/members`, { actor: `agent:${agent}` });
    });
  }

  /**
   * Follows the factory's board and record events, calling `changed` for each about `project`, each time the stream
   * opens (the first time, and again once the factory is back after it stopped or started again), and where events
   * were missed. Returns what stops it.
   */
  follow(project: string, changed: () => void, removed: () => void = () => undefined): () => void {
    // A project taken away (`project.removed`, as the person forgets it) is heard too: its tables outlive it, so its
    // board would still be read, and only this says it is gone.
    return this.api.follow('board.**,record.**,project.removed', {
      heard: (event: Heard) => {
        if (event.topic === 'project.removed' && event.data.project === project) return removed();
        if (event.data.project === project) changed();
      },
      connected: changed,
      behind: changed,
    });
  }
}
