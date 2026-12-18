// What the server does from the approved spec on (decision 0019): the session's Mythwright project made, the plan the
// agent writes put on its board, the person's changes from the panel written there, and the board as Mythwright says
// it is held in memory for the page, read again whenever the factory's events say it changed. Nothing of it is kept
// on disk here but the transcript's record of each change.

import type { Board, PlanCard } from '../shared/plan.ts';
import { checkKinds, checkPlan, doneColumn, planChange, PlanRefused, PRIORITIES, wouldCircle } from '../shared/plan.ts';
import { epicsDone, gatesOf, released, toRelease, waiting } from '../shared/gates.ts';
import type { Program } from '../shared/team.ts';
import type { Interviewing } from '../shared/members.ts';
import { connected, lacking } from '../shared/members.ts';
import { agentName, asRows, missingFrom, mythwrightTeam, resolved, routing, teamOf, holdsMilestones } from '../shared/team.ts';
import { argv } from '../shared/setup.ts';
import { brand } from '../shared/brand.ts';
import type { Attached, Entry } from '../shared/session.ts';
import { drafting, planning, Refused, specTitle } from '../shared/session.ts';
import type { Factory } from './factory.ts';
import { FactoryRefused, NEEDS_MORE, ProjectTaken, TAKES } from './factory.ts';
import type { Session, Store } from './store.ts';

/** What the page is told of the build. */
export interface BuildTold {
  project: string | null;
  /** The factory's address as the wizard asks it. */
  factory: string;
  /** The `mw` an agent the person brings runs to reach it. */
  mw: string;
  board: Board | null;
  /** The programs agents may run on, as the factory says; none until read. */
  programs: Program[] | null;
  /** The project is gone from the factory (forgotten, or taken away in Mythwright): the session's board with it. */
  gone: boolean;
  /** Why the board cannot be read or the project made, as a sentence with what to do; none when all is well. */
  error: string | null;
  /** The name the project was to be made under, taken already (argofab-55): the person opens that one or names this one. */
  taken: string | null;
}

/** A refusal for whoever asked, with the HTTP status it is answered with. */
export class BuildRefused extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const said = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Said of a project the panel's own engine never had: an interview from before it had one, or with another Mythwright. */
const elsewhere = (project: string) => `This interview was building ${project} in a Mythwright ${brand.name} does not use now. The interview is kept as it was, and so is that project; start a new interview to build from here.`;

/** Said of a project taken away in Mythwright. */
const gone = (project: string) => `The Mythwright project ${project} is gone: forgotten, or taken away in Mythwright, and its board with it. Start a new interview, or make a new project for this one and write its plan again.`;

export class Building {
  private store: Store;
  private factory: Factory;
  private changed: () => void;
  private board: Board | null = null;
  private error: string | null = null;
  private taken: string | null = null;
  private gone = false;
  private following: { project: string; stop: () => void } | null = null;
  private reading: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  /** Reads begun and not yet done, waited for as the panel stops. */
  private busy = new Set<Promise<unknown>>();
  private making: Promise<string> | null = null;
  private programs: Program[] | null = null;
  /** A settling under way, and whether another was asked for meanwhile. */
  private settling: Promise<void> | null = null;
  private again = false;

  constructor(store: Store, factory: Factory, changed: () => void) {
    this.store = store;
    this.factory = factory;
    this.changed = changed;
  }

  told(session: Session | null): BuildTold | null {
    const project = session?.state.project ?? null;
    // Nothing to show before the spec (an interview held in a channel has its project from the first message).
    if (!session || !session.state.spec) return null;
    return { project, factory: this.factory.where(), mw: this.factory.agentsMw(), board: project && this.board?.project === project ? this.board : null, programs: this.programs, gone: Boolean(project) && this.gone, error: this.error, taken: project ? null : this.taken };
  }

  /** Follows the open session's project, if it has one; reads its board at once. */
  watch(session: Session | null): void {
    const project = session?.state.project ?? null;
    if (this.closed || this.following?.project === project) return;
    this.following?.stop();
    this.following = null;
    this.board = null;
    if (!project) return;
    this.following = {
      project,
      stop: this.factory.follow(project, () => this.soon(), () => {
        this.gone = true;
        this.error = gone(project);
        this.changed();
      }),
    };
    this.track(this.read(project));
    this.track(
      this.factory.programs().then((found) => {
        this.programs = found;
        this.changed();
      }),
    );
  }

  /** Stops following the board, and settles once the reads begun are done: nothing is told after it. */
  async stop(): Promise<void> {
    this.closed = true;
    this.following?.stop();
    this.following = null;
    if (this.reading) clearTimeout(this.reading);
    while (this.busy.size) await Promise.allSettled([...this.busy]);
  }

  /** A read begun by an event or a watch, its failure kept to itself, waited for by `stop`. */
  private track(work: Promise<unknown>): void {
    const kept = work.catch(() => undefined).finally(() => this.busy.delete(kept));
    this.busy.add(kept);
  }

  /** Reads the board again shortly: events come in bursts (a card's after and the other's blocking), read once. */
  private soon(): void {
    if (this.reading) return;
    this.reading = setTimeout(() => {
      this.reading = null;
      if (this.following) this.track(this.read(this.following.project));
    }, 120);
  }

  /** The board as Mythwright says it is now, kept for the page; a sentence kept in its place where it cannot be read. */
  async read(project: string): Promise<Board | null> {
    try {
      this.board = await this.factory.board(project);
      this.error = null;
      this.gone = false;
      // Given another id in Mythwright (by the person, as only its admin may), the old answering as an alias: the open
      // session follows the new one.
      const open = this.store.open();
      if (this.board.project !== project && open?.state.project === project) this.store.add(open, { kind: 'renamed', was: project, project: this.board.project });
      if (open?.state.building && open.state.project === this.board.project) this.track(this.settle(open));
    } catch (error) {
      this.gone = error instanceof FactoryRefused && error.status === 404;
      this.error = this.gone ? (this.factory.own ? elsewhere(project) : gone(project)) : said(error);
    }
    this.changed();
    return this.board;
  }

  /** The session's project, made in the factory where it has none yet (once, however often it is asked meanwhile). */
  project(session: Session, called?: string): Promise<string> {
    if (session.state.project) return Promise.resolve(session.state.project);
    if (!this.making) {
      this.making = this.make(session, called).finally(() => (this.making = null));
      this.track(this.making);
    }
    return this.making;
  }

  private async make(session: Session, called?: string): Promise<string> {
    try {
      drafting(session.state);
      await this.factory.answers();
      // Named after the application: as the person calls it where its name was taken, else as the agent named it with
      // the plan, else by the spec's title, else the brief.
      const title = called?.trim() || session.state.naming?.title || session.state.title?.text || specTitle(session.state) || 'A new application';
      const id = called?.trim() ? slugOf(called) : session.state.naming?.name || slugOf(title);
      const project = await this.factory.project(id, title);
      this.store.add(session, { kind: 'project', project, name: title });
      this.error = null;
      this.taken = null;
      this.watch(session);
      return project;
    } catch (error) {
      if (error instanceof Refused) throw new BuildRefused(409, error.message);
      // Taken already: said as Mythwright says it, for the person to open that one or call this one something else.
      if (error instanceof ProjectTaken) {
        this.taken = error.taken;
        this.error = error.message;
        this.changed();
        throw new BuildRefused(409, error.message);
      }
      this.taken = null;
      this.error = said(error);
      this.changed();
      throw new BuildRefused(503, this.error);
    }
  }

  /** The board, read now. */
  async current(session: Session): Promise<Board> {
    const project = await this.project(session);
    const board = await this.read(project);
    if (!board || this.error) throw new BuildRefused(503, this.error ?? 'The board could not be read.');
    return board;
  }

  /** A plan the agent wrote, put on the project's board: what it did, and each card's id there. */
  async write(session: Session, rows: unknown, kindRows: unknown = [], naming?: unknown): Promise<{ entry: Entry; ids: Record<string, string>; board: Board | null }> {
    // The name the agent gives the application comes first, so a project made now is made under it.
    const named = naming && typeof naming === 'object' ? (naming as { name?: string; title?: string }) : null;
    if (named?.name && (named.name !== session.state.naming?.name || (named.title ?? '') !== (session.state.naming?.title ?? ''))) {
      try {
        this.store.add(session, { kind: 'naming', name: String(named.name), title: String(named.title ?? '') });
      } catch (error) {
        if (error instanceof Refused) throw new BuildRefused(409, error.message);
        throw error;
      }
    }
    const board = await this.current(session);
    let plan;
    let kinds;
    try {
      kinds = checkKinds(Array.isArray(kindRows) ? kindRows : [], board.kinds);
      plan = checkPlan(Array.isArray(rows) ? rows : [], board.cards, kinds.known);
    } catch (error) {
      if (error instanceof PlanRefused) throw new BuildRefused(409, error.message);
      throw error;
    }
    const change = [kinds.added.length ? `added the kind${kinds.added.length === 1 ? '' : 's'} ${kinds.added.map((one) => one.name).join(', ')}` : '', planChange(plan, board.cards)].filter(Boolean).join('; ');
    const { ids, touched } = await this.mythwright(() => this.factory.write(board, plan, kinds.added));
    const entry = this.store.add(session, { kind: 'plan', by: 'agent', change, cards: touched });
    return { entry, ids, board: await this.read(board.project) };
  }

  /** A card changed, added or moved by the person in the panel, written to the board as they are. */
  async edit(session: Session, body: Record<string, unknown>): Promise<Entry> {
    const board = await this.current(session);
    const id = String(body.id ?? '');
    const card = board.cards.find((one) => one.id === id);
    if (id && !card) throw new BuildRefused(404, `The board has no card ${id}; it may have been taken away in Mythwright.`);
    if (body.status !== undefined) {
      const to = String(body.status);
      if (!card) throw new BuildRefused(409, 'Say which card is moved.');
      if (!board.columns.includes(to)) throw new BuildRefused(409, `The board has no column "${to}"; its columns are ${board.columns.join(', ')}.`);
      await this.mythwright(() => this.factory.move(card.id, to));
      return this.record(session, `moved "${card.title}" to ${to}`, [card.id]);
    }
    const fields = this.fields(body, board, card);
    if (!card) {
      const title = fields.title ?? '';
      if (!title.trim()) throw new BuildRefused(409, 'A card has a title.');
      const { touched } = await this.mythwright(() =>
        this.factory.write(board, [{ id: 'new', there: false, title, kind: fields.kind ?? 'task', priority: (fields.priority ?? 'normal') as never, labels: fields.labels ?? [], after: fields.after ?? [], partOf: fields.partOf ?? '', milestone: fields.milestone ?? '', done: fields.done ?? '', remove: false }]),
      );
      return this.record(session, `added "${title}"`, touched);
    }
    await this.mythwright(() => this.factory.change(card.id, fields, board.project));
    const names = Object.keys(fields).map((one) => (one === 'after' ? 'what it waits on' : one === 'done' ? 'what it must do to be done' : one === 'partOf' ? 'what it is part of' : one));
    return this.record(session, `changed ${names.join(', ')} of "${fields.title ?? card.title}"`, [card.id]);
  }

  /** What was said on a card of the board, as Mythwright keeps it. */
  async comments(session: Session, card: string): Promise<{ who: string; body: string; at: number }[]> {
    const board = await this.current(session);
    if (!board.cards.some((one) => one.id === card)) throw new BuildRefused(404, `The board has no card ${card}.`);
    return this.mythwright(() => this.factory.comments(card));
  }

  /** What the person says on a card, put on it in Mythwright, where whoever works it reads it; its title, for what is
   *  kept of it in the session, where the agent hears it and answers (argofab-87). */
  async comment(session: Session, card: string, body: string, files: readonly Attached[] = []): Promise<string> {
    const board = await this.current(session);
    const found = board.cards.find((one) => one.id === card);
    if (!found) throw new BuildRefused(404, `The board has no card ${card}.`);
    const said = body.trim();
    if (!said && !files.length) throw new BuildRefused(409, 'There is nothing to send: write something, or attach a file.');
    if (said.length > 4000) throw new BuildRefused(409, `That is ${said.length} characters long; keep it under 4000.`);
    await this.mythwright(() => this.factory.comment(card, said, files));
    return found.title;
  }

  /** What the person asked a card to be, checked as the agent's plan is. */
  private fields(body: Record<string, unknown>, board: Board, card: PlanCard | undefined) {
    const out: Partial<Pick<PlanCard, 'title' | 'kind' | 'priority' | 'labels' | 'after' | 'milestone' | 'done' | 'partOf'>> = {};
    const text = (value: unknown, most: number, what: string) => {
      const said = String(value ?? '').trim();
      if (said.length > most) throw new BuildRefused(409, `${what} is ${said.length} characters long; keep it under ${most}.`);
      return said;
    };
    if (body.title !== undefined) {
      out.title = text(body.title, 120, 'The title');
      if (!out.title) throw new BuildRefused(409, 'A card has a title.');
    }
    if (body.kind !== undefined) {
      const kind = String(body.kind).toLowerCase();
      if (!board.kinds.some((one) => one.name === kind)) throw new BuildRefused(409, `A card's kind is one of the board's: ${board.kinds.map((one) => one.name).join(', ')}.`);
      out.kind = kind;
    }
    if (body.partOf !== undefined) {
      const partOf = String(body.partOf);
      if (partOf && !board.cards.some((one) => one.id === partOf)) throw new BuildRefused(409, `The board has no card ${partOf} to be part of.`);
      if (partOf && card) {
        for (let at: string | undefined = partOf; at; at = board.cards.find((one) => one.id === at)?.partOf || undefined)
          if (at === card.id) throw new BuildRefused(409, `"${card.title}" cannot be part of "${title(board, partOf)}": that one is part of it already.`);
      }
      out.partOf = partOf;
    }
    if (body.priority !== undefined) {
      if (!(PRIORITIES as readonly string[]).includes(String(body.priority))) throw new BuildRefused(409, `A card's priority is one of ${PRIORITIES.join(', ')}.`);
      out.priority = String(body.priority);
    }
    if (body.labels !== undefined) out.labels = (Array.isArray(body.labels) ? body.labels : String(body.labels).split(',')).map((one) => String(one).trim().toLowerCase()).filter(Boolean).slice(0, 8);
    if (body.milestone !== undefined) out.milestone = text(body.milestone, 60, 'The milestone');
    if (body.done !== undefined) out.done = text(body.done, 2000, 'What it must do to be done');
    if (body.after !== undefined) {
      const after = (Array.isArray(body.after) ? body.after : []).map(String);
      const unknown = after.find((one) => !board.cards.some((other) => other.id === one));
      if (unknown) throw new BuildRefused(409, `The board has no card ${unknown} to wait on.`);
      if (card) {
        for (const one of after.filter((id) => !card.after.includes(id))) {
          const circle = wouldCircle(board.cards, card.id, one);
          if (circle) throw new BuildRefused(409, `"${card.title}" cannot wait on "${title(board, one)}": ${circle.map((at) => `"${title(board, at)}"`).join(' waits on ')}, so none of them could start. Leave one of them out of what it waits on.`);
        }
      }
      out.after = after;
    }
    return out;
  }

  /**
   * Build: the team made in Mythwright (its rows applied as one write, the work stage routing cards by
   * workstream, the review stage's seats), agents the person brings invited, the team checked to be there, and only
   * then the whole plan set going (decision 0052): every card but the epics and what a gate holds moved to where the fleet
   * takes them, where Mythwright holds each until what it waits on is done. The
   * invitations are handed back once, for the person, and kept nowhere.
   */
  async start(session: Session, agent: Interviewing | null): Promise<{ entry: Entry; invitations: { name: string; invitation: string }[]; said: string[] }> {
    const state = session.state;
    try {
      planning(state);
    } catch (error) {
      throw new BuildRefused(409, (error as Error).message);
    }
    if (state.building) throw new BuildRefused(409, 'The build has started already.');
    const programs = await this.mythwright(() => this.factory.programs());
    const as = connected(agent, programs);
    const [short] = lacking(teamOf(state.team), as, programs);
    if (short) throw new BuildRefused(409, short.says);
    // Each of what a member does is a row of its own in Mythwright, the agent of the interview by what it said it is.
    const team = asRows(resolved(teamOf(state.team), as));
    const board = await this.current(session);
    if (!board.cards.length) throw new BuildRefused(409, 'The board has no cards yet: the plan comes first.');
    const project = board.project;
    const said: string[] = [];
    // What Mythwright sets up for the application first, each once: one set up before (a start that stopped) is not
    // set up again. One that fails stops the start, with nothing moved.
    for (const item of (state.setup ?? []).filter((one) => one.keep && !session.state.setUp.includes(one.name))) {
      try {
        await this.factory.allowed(TAKES.environment, (factory) => factory.run(argv(item, project)));
      } catch (error) {
        const why = (error as Error).message.replace(/^Mythwright said: /, '').replace(/\.$/, '');
        // More than the panel's key holds (an environment takes `shell`): the person's to run as themselves, the key
        // kept as narrow as it was granted.
        if (NEEDS_MORE.test(why)) throw new BuildRefused(409, `Setting up "${item.name}" takes more than the panel's key holds (${why}). Run it yourself in a terminal, as you: mw ${argv(item, project).join(' ')}; then leave it out in the Setup and start again. No card was moved.`);
        throw new BuildRefused(409, `Setting up "${item.name}" (mw ${argv(item, project).join(' ')}) did not work: ${why}. No card was moved; change it or leave it out in the Setup, then start again.`);
      }
      this.store.add(session, { kind: 'set-up', name: item.name });
    }
    // Starting the team is the person's pick of the programs its members run on.
    for (const program of new Set(team.members.filter((one) => !one.brought).map((one) => one.program))) if (program) await this.mythwright(() => this.factory.package(program));
    await this.mythwright(() => this.factory.applyTeam(project, (version) => mythwrightTeam(team, project, version)));
    const stages = await this.mythwright(() => this.factory.stages(project));
    const work = stages.find((one) => one.does === 'work');
    if (!work) throw new BuildRefused(409, `The board of ${project} has no stage that gives out work (does = work): add one in its Board settings, then start again.`);
    const route = routing(team, project);
    await this.mythwright(() => this.factory.set(work.id, route.givesTo.length ? { gives: 'labels', gives_to: route.givesTo, role: route.role } : { gives: 'role', gives_to: [], role: route.role }));
    const review = stages.find((one) => one.does === 'review');
    if (review) await this.mythwright(() => this.factory.set(review.id, { seats: team.seats, needed: team.needed }));
    const invitations: { name: string; invitation: string }[] = [];
    const there = await this.mythwright(() => this.factory.agents(project));
    for (const one of team.members.filter((member) => member.brought)) {
      const name = agentName(project, one);
      if (there.some((agent) => agent.name === name)) continue;
      invitations.push({ name, invitation: await this.mythwright(() => this.factory.invite(name, project)) });
      await this.factory.join(project, name).catch((error: Error) => said.push(`${name} could not be added to the channel ${project}: ${error.message}`));
    }
    // The team is checked to be there before any card moves: a card in Ready is taken at once.
    const now = await this.mythwright(() => this.factory.agents(project));
    const missing = missingFrom(team, project, now);
    if (missing.length) throw new BuildRefused(409, `The team is not in place in Mythwright: ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not there. No card was moved; look at the project's Team settings, then start again.`);
    // The whole plan set going (argofab-130, decision 0052): Mythwright holds each card in that column until what it waits
    // on is done; the epics, and what a checkpoint or the end of a milestone holds, stay in Backlog.
    const cards = toRelease(board, { passed: state.passed, milestones: holdsMilestones(state.team), released: [] });
    for (const id of cards) await this.mythwright(() => this.factory.move(id, work.column));
    const waits = gatesOf(board, [], holdsMilestones(state.team)).map((one) => (one.kind === 'milestone' ? `the end of ${one.name}` : `the checkpoint ${one.name}`));
    const entry = this.store.add(session, { kind: 'building', agents: now.map((agent) => agent.name), cards, waits });
    if (this.following) this.track(this.read(this.following.project));
    return { entry, invitations, said };
  }

  /**
   * A build under way brought up to the board as it is now: an epic whose parts are done moved to Done, which Mythwright
   * does not do yet (mythwright-1661), and each card no gate holds and the panel never moved before sent to where the team
   * takes cards. Once at a time; one asked for meanwhile follows it. Holds only while the panel is open.
   */
  private settle(session: Session): Promise<void> {
    if (this.settling) {
      this.again = true;
      return this.settling;
    }
    this.settling = (async () => {
      do {
        this.again = false;
        const board = this.board;
        if (!board || this.closed) return;
        const done = epicsDone(board);
        const cards = toRelease(board, { passed: session.state.passed, milestones: holdsMilestones(session.state.team), released: released(session.entries) });
        if (!done.length && !cards.length) continue;
        for (const id of done) await this.factory.move(id, doneColumn(board));
        if (cards.length) {
          const work = (await this.factory.stages(board.project)).find((one) => one.does === 'work');
          if (!work) return;
          for (const id of cards) await this.factory.move(id, work.column);
        }
        this.store.add(session, { kind: 'released', cards, done });
      } while (this.again);
    })().finally(() => (this.settling = null));
    return this.settling;
  }

  /** The person goes on from a gate that is done: what it held is set going. */
  async goOn(session: Session, gate: string): Promise<Entry> {
    const board = await this.current(session);
    const found = waiting(board, session.state.passed, holdsMilestones(session.state.team)).find((one) => one.id === gate);
    if (!found) throw new BuildRefused(409, 'Nothing waits for you there now: it is not done yet, or you went on from it already.');
    let entry: Entry;
    try {
      entry = this.store.add(session, { kind: 'went-on', gate, name: found.name });
    } catch (error) {
      if (error instanceof Refused) throw new BuildRefused(409, error.message);
      throw error;
    }
    await this.mythwright(() => this.settle(session));
    return entry;
  }

  /** The project given the id the agent named the application by; the session follows the new id. */
  async rename(session: Session): Promise<Entry> {
    const state = session.state;
    if (!state.project) throw new BuildRefused(409, 'There is no project to rename.');
    if (!state.naming || state.naming.name === state.project) throw new BuildRefused(409, `The project is ${state.project} already, as the plan names it.`);
    const was = state.project;
    let project: string;
    try {
      project = await this.mythwright(() => this.factory.allowed(TAKES.rename, (factory) => factory.rename(was, state.naming!.title, state.naming!.name)));
    } catch (error) {
      // Another id is the factory's admin's to give (it starts again to carry it), which the panel's key never holds:
      // the person gives it as themselves, and the old id goes on answering for the project.
      if (/needs `admin`/.test((error as Error).message)) throw new BuildRefused(409, `Giving the project the id ${state.naming.name} takes admin in Mythwright, which the panel's key does not hold. Give it yourself, as you: mw project rename ${was} "${state.naming.title}" --id ${state.naming.name}. The old id, ${was}, goes on answering for it here.`);
      throw error;
    }
    this.error = null;
    // The factory starts again to carry the new id; the board is read again when its event stream is open again.
    return this.store.add(session, { kind: 'renamed', was, project });
  }

  /** A new project for a session whose project is gone: the old one let go of here, a new one made as for a draft. */
  async anew(session: Session): Promise<string> {
    if (!session.state.project) return this.project(session);
    if (!this.gone) throw new BuildRefused(409, `The project ${session.state.project} is still there.`);
    if (session.state.building) throw new BuildRefused(409, `The build had started in ${session.state.project}; start a new interview to build again.`);
    this.store.add(session, { kind: 'forgotten' });
    this.gone = false;
    this.error = null;
    this.board = null;
    return this.project(session);
  }

  /**
   * Opens the project whose name was taken for this session (argofab-55), at the person's word: the plan is written to
   * its board. Only the one Mythwright named as taken, and only while the session has none.
   */
  async use(session: Session, project: string): Promise<string> {
    if (session.state.project) throw new BuildRefused(409, `This interview builds in ${session.state.project} already.`);
    if (!this.taken || this.taken !== project) throw new BuildRefused(409, `${project} is not the project whose name was taken; make the project again to choose.`);
    const there = await this.mythwright(() => this.factory.exists(project));
    if (!there) throw new BuildRefused(404, `There is no project ${project} in Mythwright now; make the project again.`);
    this.store.add(session, { kind: 'project', project, name: there });
    this.taken = null;
    this.error = null;
    this.watch(session);
    this.changed();
    return project;
  }

  /** The draft project taken out of the factory, into its Trash, with what runs for it stopped; the plan goes with it. */
  async forget(session: Session): Promise<Entry> {
    const state = session.state;
    if (!state.project) throw new BuildRefused(409, 'There is no project to forget.');
    if (state.building) throw new BuildRefused(409, `The build has started in ${state.project}: it is no draft, and is forgotten in Mythwright itself if at all.`);
    try {
      await this.mythwright(() => this.factory.allowed(TAKES.forget, (factory) => factory.forget(state.project!)));
    } catch (error) {
      // Stopping what runs for a project and forgetting one with agents are the factory's admin's (`blueprints:run`,
      // `admin`), which the panel's key never holds: the person does it as themselves, and the panel lets it go then.
      if (/needs `(admin|blueprints:run)`/.test((error as Error).message)) throw new BuildRefused(409, `Forgetting ${state.project} stops what runs for it, which takes more than the panel's key holds (${(error as Error).message.replace(/^Mythwright said: /, '').replace(/\.$/, '')}). Forget it yourself, as you: stop what runs for it (mw processes lists it, mw stop <id> stops each), then mw project forget ${state.project}. The panel lets it go as it is gone.`);
      throw error;
    }
    this.board = null;
    return this.store.add(session, { kind: 'forgotten' });
  }

  private record(session: Session, change: string, cards: string[]): Entry {
    const entry = this.store.add(session, { kind: 'plan', by: 'person', change, cards });
    if (this.following) this.track(this.read(this.following.project));
    return entry;
  }

  /** Something done in the factory; its refusal said as Mythwright said it. */
  private async mythwright<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof FactoryRefused) throw new BuildRefused(409, error.message);
      throw error;
    }
  }
}

const title = (board: Board, card: string) => board.cards.find((one) => one.id === card)?.title ?? card;

/** A project's id from a title: small letters, digits and dashes. */
const slugOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'application';
