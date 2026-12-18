// Interview sessions as plain files (decision 0014), one folder each under `<data>/sessions/<id>/`:
//
//   transcript.jsonl   every entry in order, one JSON object a line: the session itself, and the only file read back
//   session.json       where it stands (step, phase, title, counts), written again after each entry, for people to read
//   answers.json       each question with its choices and the person's answer
//   brief.md           the notes under their steps: what we know so far
//   steps.toml         the session's objectives, shaped as a table's rows (stepsfile.ts)
//   brief.toml         what the interview came to, for the building agent: objectives, extensions, cards (brieffile.ts)
//   spec.md            the spec as last written; every version is in the transcript
//   prototype.html     the prototype as last written, likewise
//   simulation.json    the latest prototype's simulation, where the agent wrote one (argofab-49)
//   team.toml          the build team as proposed and changed, until the build starts (then Mythwright's)
//   setup.toml         what Mythwright sets up for the application, likewise
//   cursor.json        how far the agent has read what the person said
//   channel.json       an interview held in a Mythwright channel (decision 0030): the project, the channel, the person
//                      as Mythwright knows them, and the files kept here of each message there
//   heard.json         what the channel said, as entries, as last read from it: the channel is the record, this the
//                      copy the panel shows while the factory is out of reach
//
// `<data>/open.json` names the session open now. Everything but the transcript is written from it again, so a folder
// can be read, copied or deleted with nothing else to keep in step. The build plan is not here: its cards are the
// Mythwright project's (decision 0019), and the transcript says only what each change of it did.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import type { Asked, Attached, Entry, Folded, Said } from '../shared/session.ts';
import type { FromChannel } from '../shared/fromchannel.ts';
import { merged } from '../shared/fromchannel.ts';
import { admit, begun, briefOf, fold, Refused, titleOf } from '../shared/session.ts';

/** Where a project stands, in a word or two, as Load project lists it. */
function stageOf(state: Folded): string {
  if (state.building) return 'building';
  if (state.phase === 'approved') return 'spec approved';
  if (state.phase === 'spec') return 'spec to approve';
  if (state.phase === 'changes') return 'changes asked';
  return 'interviewing';
}
import type { Step } from '../shared/steps.ts';
import { writeWhole } from './files.ts';
import type { Parts } from './projected.ts';
import { writeSteps } from './stepsfile.ts';
import { writeBrief } from './brieffile.ts';
import { writeTeam } from '../shared/team.ts';
import { writeSetup } from '../shared/setup.ts';

export interface Session {
  id: string;
  created: string;
  /** Everything said, in order: the transcript's entries, and in a channel's interview what the channel said among
   *  them, numbered again as one. */
  entries: Entry[];
  state: Folded;
  /** The transcript's own entries, as numbered there (what the agent's cursor counts). */
  local: Entry[];
  /** What the channel said, where the interview is held in one; null where it is not. */
  heard: FromChannel[] | null;
}

/** Where a session's interview is held in a Mythwright channel. */
export interface Channelled {
  project: string;
  channel: string;
  /** The person as Mythwright knows them (`user:<id>`): whose messages are theirs. */
  person: string;
  /** The files the person attached, kept in the session's folder, by the message (or `<message>#<nth>`, an answer
   *  kept beside a question) they went with. */
  files: Record<string, Attached[]>;
  /** The agents of the interview (decision 0031): started by the factory, or the person's own invited into the
   *  project; connected or away, and on which model where one is set, as the factory says it. */
  agents: { name: string; how: 'started' | 'invited'; adapter?: string; model?: string; since: string; connected: boolean; joined?: string; left?: string }[];
  /** The project's page that is everything the agent is told, once made. */
  page: string | null;
  /** The person's first message, held until an agent is in the channel to hear it (decision 0031): their own words
   *  give it its turn. Null once said there. */
  held?: { text: string; files: Attached[]; at: string } | null;
  /** The project's spec, prototype, objectives and pins (A4), as last read from it. */
  parts?: Parts;
}

export { writeWhole };

export class Store {
  readonly dir: string;
  private now: () => Date;
  private kept = new Map<string, Session>();

  constructor(dir: string, now: () => Date = () => new Date()) {
    this.dir = dir;
    this.now = now;
    mkdirSync(join(dir, 'sessions'), { recursive: true, mode: 0o700 });
  }

  private folder(id: string): string {
    if (!/^[0-9]{8}-[0-9]{6}-[0-9a-f]{4}$/.test(id)) throw new Refused(`"${id}" is not a session's id.`);
    return join(this.dir, 'sessions', id);
  }

  /** The session open now, or none. */
  open(): Session | null {
    const pointer = join(this.dir, 'open.json');
    if (!existsSync(pointer)) return null;
    const { id } = JSON.parse(readFileSync(pointer, 'utf8')) as { id: string };
    return this.get(id);
  }

  /** A session by its id, or none. */
  get(id: string): Session | null {
    const known = this.kept.get(id);
    if (known) return known;
    const folder = this.folder(id);
    const transcript = join(folder, 'transcript.jsonl');
    if (!existsSync(transcript)) return null;
    const entries = readFileSync(transcript, 'utf8')
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line) as Entry);
    const created = entries[0]?.at ?? this.now().toISOString();
    const cache = join(folder, 'heard.json');
    const heard = existsSync(join(folder, 'channel.json')) ? (existsSync(cache) ? (JSON.parse(readFileSync(cache, 'utf8')) as FromChannel[]) : []) : null;
    const session: Session = { id, created, entries, state: fold(entries), local: entries, heard };
    this.refold(session);
    this.kept.set(id, session);
    return session;
  }

  /** The ids of every session, the newest last. */
  list(): string[] {
    return readdirSync(join(this.dir, 'sessions')).filter((name) => existsSync(join(this.dir, 'sessions', name, 'transcript.jsonl'))).sort();
  }

  /** Begins a new session, with no objectives yet (the agent proposes them after the first answer), and opens it. */
  create(by: 'person' | 'system', steps: readonly Step[] = []): Session {
    const at = this.now();
    const stamp = at.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    let id = `${stamp}-${randomBytes(2).toString('hex')}`;
    while (existsSync(this.folder(id))) id = `${stamp}-${randomBytes(2).toString('hex')}`;
    mkdirSync(this.folder(id), { recursive: true, mode: 0o700 });
    const session: Session = { id, created: at.toISOString(), entries: [], state: fold([]), local: [], heard: null };
    this.kept.set(id, session);
    this.write(session, { kind: 'started', from: by });
    this.write(session, { kind: 'steps', from: 'system', steps: [...steps], change: steps.length ? 'began with the steps given' : 'began with no objectives' });
    writeWhole(join(this.dir, 'open.json'), `${JSON.stringify({ id })}\n`);
    return session;
  }

  /** Opens an earlier session again: it is the one the panel and the agent work in from now on. */
  reopen(id: string): Session {
    const session = this.get(id);
    if (!session) throw new Refused(`There is no session ${id}.`);
    writeWhole(join(this.dir, 'open.json'), `${JSON.stringify({ id })}\n`);
    return session;
  }

  /** Each session, the newest first: what it is called, where it stands and when it began. */
  summaries(): { id: string; title: string; phase: string; stage: string; created: string; touched: string; agent: string; begun: boolean }[] {
    return this.list()
      .reverse()
      .map((id) => this.get(id)!)
      .filter(Boolean)
      .map((one) => ({
        id: one.id,
        title: titleOf(one.state),
        phase: one.state.phase,
        stage: stageOf(one.state),
        created: one.created,
        touched: one.entries.at(-1)?.at ?? one.created,
        agent: one.entries.findLast((entry) => entry.kind === 'connected')?.agent ?? '',
        begun: begun(one.state),
      }));
  }

  /** Adds what was asked to a session, held to its checks; the entry written, or a refusal. `most` is how many choices a
   *  question offers (settings.toml's `most_choices`). */
  add(session: Session, asked: Asked, most?: number): Entry {
    return this.write(session, admit(session.state, asked, most));
  }

  /** Writes an entry already admitted (or one the system says) and everything read from the transcript. */
  write(session: Session, said: Said): Entry {
    const entry = { ...said, seq: (session.local.at(-1)?.seq ?? 0) + 1, at: this.now().toISOString() } as Entry;
    const folder = this.folder(session.id);
    appendFileSync(join(folder, 'transcript.jsonl'), `${JSON.stringify(entry)}\n`, { mode: 0o600 });
    session.local = [...session.local, entry];
    this.refold(session);
    this.render(session);
    return session.heard ? (session.entries.find((one) => one.own === entry.seq) ?? entry) : entry;
  }

  /** The session's entries and state again, from its own and (in a channel's interview) what the channel said. */
  private refold(session: Session): void {
    session.entries = session.heard ? merged(session.local, session.heard, this.channelOf(session)?.files ?? {}) : session.local;
    session.state = fold(session.entries);
  }

  /** Where a session's interview is held in a channel, or none. */
  channelOf(session: Session): Channelled | null {
    const path = join(this.folder(session.id), 'channel.json');
    return existsSync(path) ? { ...({ agents: [], page: null } as Pick<Channelled, 'agents' | 'page'>), ...(JSON.parse(readFileSync(path, 'utf8')) as Partial<Channelled>) } as Channelled : null;
  }

  /** Holds a session's interview in a channel from now on, or says what more is kept of it. */
  setChannel(session: Session, channelled: Channelled): void {
    writeWhole(join(this.folder(session.id), 'channel.json'), `${JSON.stringify(channelled, null, 2)}\n`);
    session.heard ??= [];
    this.refold(session);
    this.render(session);
  }

  /** What the channel says now, read into the session. */
  hear(session: Session, heard: FromChannel[]): void {
    writeWhole(join(this.folder(session.id), 'heard.json'), `${JSON.stringify(heard)}\n`);
    session.heard = heard;
    this.refold(session);
    this.render(session);
  }

  /** How far the agent has read, counted as the panel's entries are: in a channel's interview, the transcript's
   *  cursor where it stands among them, and anything said before the agent's last word there. */
  readOf(session: Session): number {
    const seen = this.cursor(session);
    if (!session.heard) return seen;
    const own = session.entries.findLast((one) => one.own !== undefined && one.own <= seen)?.seq ?? 0;
    const spoke = session.entries.findLast((one) => one.from === 'agent')?.seq ?? 0;
    return Math.max(own, spoke);
  }

  private render(session: Session): void {
    const folder = this.folder(session.id);
    const state = session.state;
    const summary = {
      id: session.id,
      created: session.created,
      title: titleOf(state),
      step: state.step,
      phase: state.phase,
      questions: state.questions.length,
      notes: state.notes.length,
      spec: state.spec?.version ?? null,
      prototype: state.prototype?.version ?? null,
      approved: state.approved,
      approvedPrototype: state.approvedPrototype,
      project: state.project,
      plan: state.plan?.version ?? null,
    };
    writeWhole(join(folder, 'session.json'), `${JSON.stringify(summary, null, 2)}\n`);
    writeWhole(join(folder, 'answers.json'), `${JSON.stringify(state.questions, null, 2)}\n`);
    writeWhole(join(folder, 'brief.md'), briefOf(state));
    writeWhole(join(folder, 'steps.toml'), writeSteps(state.steps));
    writeWhole(join(folder, 'brief.toml'), writeBrief(session.id, state));
    if (state.spec) writeWhole(join(folder, 'spec.md'), state.spec.text.endsWith('\n') ? state.spec.text : `${state.spec.text}\n`);
    if (state.prototype) writeWhole(join(folder, 'prototype.html'), state.prototype.html);
    const simulation = state.prototype && state.simulations[String(state.prototype.version)];
    if (simulation) writeWhole(join(folder, 'simulation.json'), `${JSON.stringify(simulation, null, 2)}\n`);
    if (state.team) writeWhole(join(folder, 'team.toml'), writeTeam(state.team));
    if (state.setup) writeWhole(join(folder, 'setup.toml'), writeSetup(state.setup));
  }

  /** How far the agent has read in a session. */
  cursor(session: Session): number {
    const path = join(this.folder(session.id), 'cursor.json');
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { seen: number }).seen : 0;
  }

  setCursor(session: Session, seen: number): void {
    // When it was handed what it read (argofab-25): the panel says the agent is at work on it from then.
    writeWhole(join(this.folder(session.id), 'cursor.json'), `${JSON.stringify({ seen, at: new Date().toISOString() })}\n`);
  }

  /** When the agent was last handed what the person said, or none. */
  cursorAt(session: Session): string | null {
    const path = join(this.folder(session.id), 'cursor.json');
    if (!existsSync(path)) return null;
    const at = (JSON.parse(readFileSync(path, 'utf8')) as { at?: unknown }).at;
    return typeof at === 'string' ? at : null;
  }

  /** A version of a session's prototype, or none. */
  prototype(session: Session, version: number): string | null {
    const entry = session.entries.find((one) => one.kind === 'prototype' && one.version === version);
    return entry?.kind === 'prototype' ? entry.html : null;
  }

  /** What the person said that the agent has not read yet. */
  unread(session: Session): Entry[] {
    const seen = this.cursor(session);
    return session.local.filter((one) => one.seq > seen && one.from === 'person');
  }
}
