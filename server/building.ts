// What the server does from the approved spec on (decision 0019): the session's Mythwright project made, the plan the
// agent writes put on its board, the person's changes from the panel written there, and the board as Mythwright says
// it is held in memory for the page, read again whenever the factory's events say it changed. Nothing of it is kept
// on disk here but the transcript's record of each change.

import type { Board, PlanCard } from '../shared/plan.ts';
import { checkPlan, KINDS, planChange, PlanRefused, PRIORITIES, wouldCircle } from '../shared/plan.ts';
import type { Entry } from '../shared/session.ts';
import { planning, Refused, titleOf } from '../shared/session.ts';
import type { Factory } from './factory.ts';
import { FactoryRefused } from './factory.ts';
import type { Session, Store } from './store.ts';

/** What the page is told of the build. */
export interface BuildTold {
  project: string | null;
  /** The factory's address as the wizard asks it. */
  factory: string;
  board: Board | null;
  /** Why the board cannot be read or the project made, as a sentence with what to do; none when all is well. */
  error: string | null;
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

export class Building {
  private store: Store;
  private factory: Factory;
  private changed: () => void;
  private board: Board | null = null;
  private error: string | null = null;
  private following: { project: string; stop: () => void } | null = null;
  private reading: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private making: Promise<string> | null = null;

  constructor(store: Store, factory: Factory, changed: () => void) {
    this.store = store;
    this.factory = factory;
    this.changed = changed;
  }

  told(session: Session | null): BuildTold | null {
    const project = session?.state.project ?? null;
    if (!session || (session.state.phase !== 'approved' && !project)) return null;
    return { project, factory: this.factory.where(), board: project && this.board?.project === project ? this.board : null, error: this.error };
  }

  /** Follows the open session's project, if it has one; reads its board at once. */
  watch(session: Session | null): void {
    const project = session?.state.project ?? null;
    if (this.closed || this.following?.project === project) return;
    this.following?.stop();
    this.following = null;
    this.board = null;
    if (!project) return;
    this.following = { project, stop: this.factory.follow(project, () => this.soon()) };
    void this.read(project);
  }

  stop(): void {
    this.closed = true;
    this.following?.stop();
    this.following = null;
    if (this.reading) clearTimeout(this.reading);
  }

  /** Reads the board again shortly: events come in bursts (a card's after and the other's blocking), read once. */
  private soon(): void {
    if (this.reading) return;
    this.reading = setTimeout(() => {
      this.reading = null;
      if (this.following) void this.read(this.following.project);
    }, 120);
  }

  /** The board as Mythwright says it is now, kept for the page; a sentence kept in its place where it cannot be read. */
  async read(project: string): Promise<Board | null> {
    try {
      this.board = await this.factory.board(project);
      this.error = null;
    } catch (error) {
      this.error = said(error);
    }
    this.changed();
    return this.board;
  }

  /** The session's project, made in the factory where it has none yet (once, however often it is asked meanwhile). */
  project(session: Session): Promise<string> {
    if (session.state.project) return Promise.resolve(session.state.project);
    this.making ??= this.make(session).finally(() => (this.making = null));
    return this.making;
  }

  private async make(session: Session): Promise<string> {
    try {
      planning(session.state);
      await this.factory.answers();
      const name = titleOf(session.state).replace(/…$/, '').trim() || 'A new application';
      const project = await this.factory.project(name);
      this.store.add(session, { kind: 'project', project, name });
      this.error = null;
      this.watch(session);
      return project;
    } catch (error) {
      if (error instanceof Refused) throw new BuildRefused(409, error.message);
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
  async write(session: Session, rows: unknown): Promise<{ entry: Entry; ids: Record<string, string>; board: Board | null }> {
    const board = await this.current(session);
    let plan;
    try {
      plan = checkPlan(Array.isArray(rows) ? rows : [], board.cards);
    } catch (error) {
      if (error instanceof PlanRefused) throw new BuildRefused(409, error.message);
      throw error;
    }
    const change = planChange(plan, board.cards);
    const { ids, touched } = await this.mythwright(() => this.factory.write(board, plan));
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
        this.factory.write(board, [{ id: 'new', there: false, title, kind: (fields.kind ?? 'task') as never, priority: (fields.priority ?? 'normal') as never, labels: fields.labels ?? [], after: fields.after ?? [], milestone: fields.milestone ?? '', done: fields.done ?? '', remove: false }]),
      );
      return this.record(session, `added "${title}"`, touched);
    }
    await this.mythwright(() => this.factory.change(card.id, fields, board.project));
    const names = Object.keys(fields).map((one) => (one === 'after' ? 'what it waits on' : one === 'done' ? 'what it must do to be done' : one));
    return this.record(session, `changed ${names.join(', ')} of "${fields.title ?? card.title}"`, [card.id]);
  }

  /** What the person asked a card to be, checked as the agent's plan is. */
  private fields(body: Record<string, unknown>, board: Board, card: PlanCard | undefined) {
    const out: Partial<Pick<PlanCard, 'title' | 'kind' | 'priority' | 'labels' | 'after' | 'milestone' | 'done'>> = {};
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
      if (!(KINDS as readonly string[]).includes(String(body.kind))) throw new BuildRefused(409, `A card's kind is one of ${KINDS.join(', ')}.`);
      out.kind = String(body.kind);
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

  private record(session: Session, change: string, cards: string[]): Entry {
    const entry = this.store.add(session, { kind: 'plan', by: 'person', change, cards });
    if (this.following) void this.read(this.following.project);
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
