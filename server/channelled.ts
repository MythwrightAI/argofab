// An interview held in a Mythwright project's channel (decision 0030), as the panel's server keeps it: from the
// person's first message the factory has a project for it (with no fleet: its team comes with the plan) and a channel
// in that project, and what the person types or chooses in the panel is said there, as them. The agent asks there,
// with its own sign-in, never through this server; the panel is a view over the channel, read again whenever the
// factory says something was said or answered there (it never polls).
//
// What is said in the channel, as the session's entries, is `shared/fromchannel.ts`; it is kept in the session's
// folder as a copy (`heard.json`), so the panel shows it while the factory is out of reach. The files the person
// attaches are kept in the session's folder too, as in an interview of files, and sent with what they went with.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brand, CLI, ROOT } from '../shared/brand.ts';
import type { Profile } from '../shared/profile.ts';
import type { Look } from '../shared/look.ts';
import { readLook } from '../shared/look.ts';
import { NO_PROFILE, profileSaid, saysAnything } from '../shared/profile.ts';
import type { DevLine } from './devtools.ts';
import type { ChannelMessage, FromChannel } from '../shared/fromchannel.ts';
import { askedIn, entriesFromChannel, SKIPPED } from '../shared/fromchannel.ts';
import type { Asked, Attached } from '../shared/session.ts';
import { admit, Refused } from '../shared/session.ts';
import { BuildRefused } from './building.ts';
import type { Factory } from './factory.ts';
import { FactoryRefused, TAKES } from './factory.ts';
import { MARK_TOPICS, Marks } from './marks.ts';
import type { Heard } from './mythwright.ts';
import { grantSaid, MythwrightRefused } from './mythwright.ts';
import type { Parts } from './projected.ts';
import { NO_PARTS, PART_TOPICS, partOf, PROTOTYPE, PROTOTYPE_TEMPLATE, ProjectParts } from './projected.ts';
import type { Channelled, Session, Store } from './store.ts';

const at = (part: string) => encodeURIComponent(part);
/** Words a project's first name does not end on. */
const SMALL = new Set(['a', 'an', 'the', 'for', 'my', 'our', 'your', 'of', 'to', 'and', 'or', 'with', 'in', 'on', 'that', 'which', 'i', 'we']);
/** The factory's template the interviewing agent is made from (decision 0031). */
export const TEMPLATE = `${brand.id}-interviewer`;
/** The project's own look.toml, which in a channel's interview is laid over the data folder's (shared/look.ts). */
export const LOOK_FILE = `${brand.id}/look.toml`;

/** The title of the project's page that is everything the interviewing agent is told. */
export const PAGE_TITLE = 'Interviewer instructions';
/** What the agent holds: its project's channel, pages (records), board and records, its files (`projects:write`, which
 *  the prototype's file needs; Mythwright has no narrower scope for a project's files, decision 0032), and its own
 *  box. No secrets, no agents. */
export const HOLDS = ['projects:read', 'projects:write', 'channels:read', 'channels:write', 'board:read', 'board:write', 'records:read', 'records:write', 'inbox:read', 'inbox:write'];
/** What the template held as earlier panels wrote it, to be written again as it is now. */
const EARLIER_HOLDS = [HOLDS.filter((one) => one !== 'projects:write')];

/** Whether the interviewer's template is to be saved: there is none, or it is still as an earlier panel wrote it (before
 *  the prototype was the project's file); one the person changed stays as they left it. */
export function templateWanted(kept: string | null): boolean {
  return kept === null || EARLIER_HOLDS.some((holds) => kept === templateText(holds));
}
/** What it is told as a slot: where its instructions are; the page itself is the person's to change. */
const TOLD = `You interview the person about an application they want made, in this project's channel, and build none of it. Everything you are told is the project's page "${PAGE_TITLE}": read it first, and again when it changes.`;

/** The template as Mythwright keeps it: written once, when the factory has none; the person's to change after. */
export function templateText(holds: readonly string[] = HOLDS): string {
  const quoted = (said: string) => JSON.stringify(said);
  return [
    '# An agent template: where a new agent starts (written by the panel once, when Mythwright had none).',
    `title = ${quoted(`${brand.name} interviewer`)}`,
    `says = ${quoted("Interviews the person in its project's channel about an application they want made, and builds none of it.")}`,
    'project = "ask"',
    `holds = [${holds.map(quoted).join(', ')}]`,
    'permission = "edit"',
    `told = ${quoted(TOLD)}`,
    '',
  ].join('\n');
}

/** The instructions page's words: INTERVIEWER.md, its opening comment left out and its blanks filled. */
/**
 * From an app over MCP (a desktop chat app): the person joins the invited agent once from a terminal of their
 * own, gives the app Mythwright's one MCP tool as that agent (`mw mcp`, standard input and output, nothing listening),
 * and says the first words to it. Coding agents run the command line itself and are given the lines instead.
 */
export type AppWay = { join: string; config: string; say: string };

/** What an agent is told first of where it connects (argofab-68), in the lines the person pastes. */
const ENGINE = 'Mythwright is the engine you are connecting to: it runs agents and devops work, and this project lives in it.';

/** A program's path as a word of a shell's line. */
const word = (path: string) => (/^[\w./:\\-]+$/.test(path) ? path : `'${path.replaceAll("'", `'\\''`)}'`);

/**
 * What may go into the lines the person pastes to an agent (argofab-67): plain names alone, each quoted where a shell
 * reads it, so nothing Mythwright answers, or the address it was given, ever becomes a command of the agent's.
 */
const PLAIN = {
  name: /^[a-z0-9][a-z0-9-]{0,63}$/,
  invitation: /^[A-Za-z0-9_.~-]{1,200}$/,
  // As Mythwright writes one: `@-topics-12`, or a project's own without the @ (argofab-126).
  page: /^@?[A-Za-z0-9_.-]{1,100}$/,
  address: /^https?:\/\/(\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9.-]+)(:\d{1,5})?(\/[A-Za-z0-9._~/-]*)?$/,
} as const;
const NEXT = {
  name: 'name the project with small letters, digits and dashes, then make the lines again',
  invitation: 'make a new invitation; if Mythwright gives one like it again, that is its fault to report',
  page: 'make the lines again; if Mythwright gives a page like it again, that is its fault to report',
  address: 'connect a Mythwright at a plain http or https address in Help and settings',
} as const;
function plain(what: keyof typeof PLAIN, value: string): string {
  if (!PLAIN[what].test(value)) throw new Refused(`The ${what} that would go into the lines to paste is not a plain one (${JSON.stringify(value.slice(0, 80))}), so no lines are made: ${NEXT[what]}.`);
  return value;
}

/** The five lines the person pastes to their own agent, invited into the project (decision 0031). */
export function pastedLines(blanks: { name: string; invitation: string; factory: string; page: string; mw: string }): string {
  const name = plain('name', blanks.name);
  const invitation = plain('invitation', blanks.invitation);
  const url = `'${plain('address', blanks.factory)}'`;
  const page = `'${plain('page', blanks.page)}'`;
  const mw = word(blanks.mw);
  return [
    `Interview me about an application I want made, in a Mythwright channel, and do not build any of it. ${ENGINE}`,
    `If you have Mythwright's mw tool over MCP for this project, use it, giving it each command's words after mw; otherwise go on with the commands below.${mw === 'mw' ? '' : ` Wherever what you read says mw, run ${mw}: no other mw reaches this project.`}`,
    `Join the project as the agent ${name} (the invitation works once): printf '%s' '${invitation}' | ${mw} agent join --url ${url} --program "<the program you are>"`,
    `Then read everything you are told: ${mw} --as '${name}' page show ${page} --url ${url}`,
    // In the foreground, again and again (argofab-175, decision 0053): only some programs are woken by a command left
    // running in the background, and the others answered once and went quiet.
    `Between messages run ${mw} --as '${name}' agent connect --wait 110 --url ${url} again and again without ending your turn, so that I am heard; leave it running in the background instead only if your program wakes you when a background command ends.`,
  ].join('\n');
}

export function appWay(name: string, invitation: string, factory: string, page: string, mw = 'mw'): AppWay {
  plain('name', name);
  plain('invitation', invitation);
  plain('address', factory);
  plain('page', page);
  return {
    join: `printf '%s' '${invitation}' | ${word(mw)} agent join --url '${factory}' --program "<the app's name>"`,
    // Written short, one server a line, as apps' settings show it; JSON all the same.
    config: `{\n  "mcpServers": {\n    "mythwright": { "command": ${JSON.stringify(mw)}, "args": ${JSON.stringify(['mcp', '--as', name, '--url', factory]).replace(/","/g, '", "')} }\n  }\n}`,
    say: [
      `Interview me about an application I want made, in a Mythwright channel, through your mw tool, and do not build any of it. ${ENGINE}`,
      `First read everything you are told: the mw tool with ["page", "show", "${page}"].`,
      `Where it names a command, give the tool its words after mw, leaving out --as and --url, which are the tool's own.`,
      // A timed wait opens a stream, so the factory has it connected and the held first message is said to it (0031).
      `For my messages, call it with ["agent", "connect", "--wait", "110"], which gives what waits or the next one; call it again after each reply.`,
    ].join('\n'),
  };
}

export function interviewerPage(blanks: { url: string; factory: string; project: string; channel: string; agents: readonly string[]; profile?: Profile }): string {
  const text = readFileSync(join(ROOT, 'INTERVIEWER.md'), 'utf8').replace(/^<!--[\s\S]*?-->\s*/, '');
  // The person's profile, as they wrote it in the panel for every interview: a section of the page, never their words
  // in the channel.
  const about = blanks.profile && saysAnything(blanks.profile) ? `\n## About the person\n\n${profileSaid(blanks.profile)}\n` : '';
  return `${text.replace(/\n*$/, '\n')}${about}`.replaceAll('{{cli}}', CLI).replaceAll('{{url}}', blanks.url).replaceAll('{{factory}}', blanks.factory).replaceAll('{{project}}', blanks.project).replaceAll('{{channel}}', blanks.channel).replaceAll('{{agents}}', agentsSaid(blanks.agents));
}

/** The agents of an interview as its instructions page names them. */
export const agentsSaid = (agents: readonly string[]) => agents.map((one) => `\`${one}\``).join(', ');
/** The page's line that names them, kept up to date by the panel as more are brought in. */
const AGENTS_LINE = /^(The interview's agents: )(.*?)(\. You are one of them)/m;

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
  /** Work begun by the factory's events and not yet done, waited for as the panel stops (nothing runs after it). */
  private busy = new Set<Promise<unknown>>();
  private known = new Map<string, string>();
  /** The models each agent program offers, as the factory says them; empty while it is asked. */
  private offers = new Map<string, string[]>();
  /** What each agent has its ⏳ on, in the channel and on the pins (argofab-31). */
  private marks = new Marks();
  /** The spec, the prototype, the objectives and the pins, as the project's (A4). */
  readonly parts: ProjectParts;

  /** The project's own look.toml as last read: what it sets, or why it could not be read (the last good kept). */
  projectLook: { project: string; set: Partial<Look>; problem: string } | null = null;
  /** The person's profile as it is now, said on the instructions page as it is first written. */
  private readonly profile: () => Profile;

  constructor(store: Store, factory: Factory, changed: () => void, profile: () => Profile = () => NO_PROFILE) {
    this.profile = profile;
    this.store = store;
    this.factory = factory;
    this.changed = changed;
    this.parts = new ProjectParts(factory.api, this.marks);
  }

  /** What the project's parts came to, as last read. */
  partsOf(session: Session): Parts {
    return this.store.channelOf(session)?.parts ?? NO_PARTS;
  }

  /** One of the project's parts (or all) read again, then the session with it. */
  async refresh(session: Session, part?: keyof Parts['said']): Promise<void> {
    const where = this.store.channelOf(session);
    if (!where) return;
    const was = where.parts ?? NO_PARTS;
    const figures = (version: number) => join(this.store.dir, 'sessions', session.id, 'spec', String(version));
    const now = part ? await this.parts.read(where.project, was, part, figures) : await this.parts.readAll(where.project, was, figures);
    this.store.setChannel(session, { ...this.store.channelOf(session)!, parts: now });
    await this.read(session);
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
      if (!person) throw new BuildRefused(503, `Mythwright at ${this.factory.where()} did not say who you are there; sign in again (mw login).`);
      const named = firstName(text);
      const project = await this.factory.project(named.id, named.title, ['fleet']);
      const channel = await this.channel(project);
      // The objectives and the pins are the project's tables (A4), made with it.
      await this.parts.tables(project);
      // An interview opened and never begun (the panel opened, nothing said) is the one begun now.
      const fresh = open && !open.heard && !open.local.some((one) => one.kind !== 'started' && one.kind !== 'steps') ? open : null;
      const session = fresh ?? this.store.create('person');
      // The brief is held until an agent is in the channel: said then, as the person wrote it, it is what gives the
      // agent its first turn (nothing else is said in their name).
      this.store.setChannel(session, { project, channel, person, files: files.length ? { held: files } : {}, agents: [], page: null, held: { text, files, at: new Date().toISOString() } });
      this.store.write(session, { kind: 'project', from: 'system', project, name: named.title });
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
      if (!multi && chosen.length > 1 && where.by === 'decide') throw new Refused('Mythwright takes one answer to this question: choose one, and say the other in your own words.');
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

  /**
   * A press of the person's in the panel on what is the project's (A4), held to the same checks as ever and said there
   * as them: the objectives changed, a pin put, replied to or resolved, the spec (and the plan with it) approved.
   */
  async press(session: Session, asked: Extract<Asked, { kind: 'steps' | 'pin' | 'pin-reply' | 'pin-resolve' | 'approved' }>): Promise<void> {
    try {
      const where = this.store.channelOf(session);
      if (!where) throw new Refused('This interview is not held in a channel.');
      const entry = admit(session.state, asked);
      // Where what was said with files is, so the panel shows them with it.
      let said: string | null = null;
      if (entry.kind === 'steps') await this.parts.objectives(where.project, entry.steps);
      else if (entry.kind === 'pin') said = await this.parts.pin(where.project, entry);
      else if (entry.kind === 'pin-reply') said = await this.parts.pinSaid(where.project, entry.pin, { text: entry.text, files: entry.files });
      else if (entry.kind === 'pin-resolve') await this.parts.pinSaid(where.project, entry.pin, { resolved: entry.resolved });
      else if (entry.kind === 'approved') await this.parts.approve(this.partsOf(session));
      if (said && 'files' in entry && entry.files) {
        const held = this.store.channelOf(session)!;
        this.store.setChannel(session, { ...held, files: { ...held.files, [said]: entry.files } });
      }
      await this.refresh(session, entry.kind === 'steps' ? 'objectives' : entry.kind === 'approved' ? 'spec' : 'pins');
    } catch (error) {
      refused(error);
    }
  }

  /** A prototype made from an editor template (`prototype from`), written to the project's file as the agent that
   *  made it, with its own credential: never as the person. */
  async prototypeFrom(session: Session, token: string, html: string, template: string): Promise<void> {
    const where = this.store.channelOf(session);
    if (!where) throw new BuildRefused(409, 'This interview is not held in a channel.');
    for (const [path, content] of [[PROTOTYPE_TEMPLATE, template], [PROTOTYPE, html]] as const) {
      const response = await fetch(`${this.factory.where()}/api/projects/${at(where.project)}/file`, { method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ path, content }), signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new BuildRefused(response.status, `Mythwright did not take the prototype from you: ${((await response.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? response.status}.`);
    }
    await this.refresh(session, 'prototype');
  }

  /** The person's first message, said in the channel now that an agent is there to hear it. */
  async release(session: Session): Promise<void> {
    const where = this.store.channelOf(session);
    if (!where?.held) return;
    const { text, files } = where.held;
    this.store.setChannel(session, { ...where, held: null });
    try {
      await this.post(session, { body: text }, files);
    } catch (error) {
      // Not said: held again, to be said when next an agent is there.
      this.store.setChannel(session, { ...this.store.channelOf(session)!, held: where.held });
      throw error;
    }
    await this.read(session);
  }

  /** Something the person says to the agent, in the channel. */
  async message(session: Session, text: string, files: Attached[]): Promise<void> {
    try {
      if (!text.trim() && !files.length) throw new Refused('Say something first.');
      if (this.store.channelOf(session)?.held) throw new Refused('Your first message waits for your agent: connect it first, and it is said the moment your agent is in the channel.');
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
      if (now) this.track(this.read(now));
    };
    const refresh = (part?: keyof Parts['said']) => {
      const now = this.store.get(id);
      if (now) this.track(this.refresh(now, part));
    };
    const stop = this.factory.api.follow(`channel.message,channel.decided,agent.slot.connected,agent.slot.away,${MARK_TOPICS},${PART_TOPICS}`, {
      heard: (event: Heard) => {
        if (event.topic === 'channel.reaction' || event.topic === 'comment.reacted') return this.marks.heard(event) ? this.changed() : undefined;
        if (event.topic.startsWith('agent.slot.')) return this.presence(id, event);
        if (event.topic === 'project.file.changed' && event.data.project === where.project && event.data.path === LOOK_FILE) return this.track(this.readLook(where.project));
        if (event.topic.startsWith('channel.')) return event.data.channel === where.channel ? again() : undefined;
        const now = this.store.get(id);
        const part = now && partOf(event, where.project, this.partsOf(now).spec);
        if (part) refresh(part);
      },
      // The stream opened (the server started, or reached the factory again) or events were missed: what was said
      // meanwhile, and who is in the channel now, asked of the factory.
      connected: () => {
        refresh();
        this.track(this.readLook(where.project));
        this.track(this.present(id));
      },
      behind: () => {
        refresh();
        this.track(this.present(id));
      },
    });
    this.following = { session: id, stop };
  }

  /** The project's look.toml read again: none where the project has none; the last good kept where it cannot be read. */
  private async readLook(project: string): Promise<void> {
    let text: string;
    try {
      text = String((await this.factory.api.get(`/api/projects/${encodeURIComponent(project)}/file?path=${encodeURIComponent(LOOK_FILE)}`)).content ?? '');
    } catch (error) {
      if (!(error instanceof MythwrightRefused && error.status === 404)) return;
      text = '';
    }
    const was = JSON.stringify(this.projectLook);
    const kept = this.projectLook?.project === project ? this.projectLook.set : {};
    try {
      this.projectLook = text.trim() ? { project, set: readLook(text, LOOK_FILE), problem: '' } : null;
    } catch (error) {
      this.projectLook = { project, set: kept, problem: `${(error as Error).message} The last good ${LOOK_FILE} is kept until it is fixed.` };
      console.error(this.projectLook.problem);
    }
    if (JSON.stringify(this.projectLook) !== was) this.changed();
  }

  /** The interview's agents as the factory says they stand now: an external agent connected while a stream of its
   *  own is open, a slot it starts there while it is kept. A held brief is said where one is there to hear it. */
  private async present(id: string): Promise<void> {
    const said = await this.factory.api.get('/api/agents');
    const session = this.store.get(id);
    const where = session && this.store.channelOf(session);
    if (!session || !where || !where.agents.length) return;
    const slots = new Map(((said.agents ?? []) as any[]).map((one) => [String(one.name), one]));
    const agents = where.agents.map((one) => {
      const slot = slots.get(one.name);
      if (!slot) return { ...one, connected: false };
      if (one.how === 'started') return { ...one, connected: slot.active !== false, model: slot.model ? String(slot.model) : undefined };
      const since = slot.external?.connected;
      const last = slot.external?.last_connected;
      return since ? { ...one, connected: true, joined: one.joined ?? new Date(Number(since)).toISOString() } : { ...one, connected: false, ...(one.connected && last ? { left: new Date(Number(last)).toISOString() } : {}) };
    });
    this.store.setChannel(session, { ...where, agents });
    this.changed();
    if (agents.some((one) => one.connected)) await this.release(session);
  }

  /**
   * What the person said that the agent is at work on now, by each entry's number: what it has its ⏳ on in the channel
   * or under a pin (argofab-31). The person's own agent puts one there only where it chooses to (the factory activates
   * nothing for it): with none, null, and the panel says no more than it knows.
   */
  /**
   * What runs the interview in Mythwright, for Developer tools (argofab-36), read only with the panel's key: the
   * channel's last messages, the project's processes and each agent's turns, each with its address in Mythwright.
   */
  async hood(session: Session): Promise<DevLine[]> {
    const where = this.store.channelOf(session);
    if (!where) return [];
    const api = this.factory.api;
    const there = this.factory.where();
    const when = (value: unknown) => (typeof value === 'number' ? new Date(value).toISOString() : String(value ?? ''));
    const short = (text: unknown) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 100);
    const [messages, processes, ...turns] = await Promise.all([
      api.get(`/api/channels/${at(where.channel)}/messages?limit=${PAGE}`).then((said) => (said.messages ?? []) as ChannelMessage[]),
      api.get(`/api/processes?project=${at(where.project)}`).then((said) => (said.instances ?? []) as Record<string, unknown>[]),
      ...where.agents.map((one) => api.get(`/api/agents/${at(one.name)}/turns`).then((said) => ((said.turns ?? []) as Record<string, unknown>[]).map((turn): Record<string, unknown> => ({ ...turn, agent: one.name })))),
    ]);
    return [
      ...messages.map((one) => ({ id: `message-${one.id}`, kind: 'message', at: when(one.created), title: `${one.author_name ?? one.author}: ${short(one.body)}`, data: one, link: `${there}/channels/${at(where.channel)}` })),
      ...processes.map((one) => ({ id: `process-${String(one.id)}`, kind: 'process', at: when(one.updated ?? one.created), title: `${String(one.blueprint ?? one.behaviour ?? 'process')} · ${String(one.state ?? one.status ?? '')}`, data: one, link: `${there}/instance/${at(String(one.id))}` })),
      ...turns.flat().map((one) => ({ id: `turn-${String(one.id)}`, kind: 'turn', at: when(one.finished ?? one.started ?? one.created), title: `${String(one.agent)} · ${String(one.kind ?? 'turn')} · ${String(one.status ?? '')}: ${short(one.prompt)}`, data: one, link: one.channel ? `${there}/channels/${at(String(one.channel))}` : `${there}/channels/${at(where.channel)}` })),
    ];
  }

  atWork(session: Session, agent: Channelled['agents'][number] | undefined): number[] | null {
    if (!agent) return null;
    const on = session.entries.filter((one) => one.from === 'person' && one.message && this.marks.has(one.message, agent.name)).map((one) => one.seq);
    return agent.how === 'started' || on.length ? on : null;
  }

  /**
   * The models an agent the factory started may run on (argofab-27): what its program offers, as the factory says
   * them, which asks the program itself the first time. Asked once and told as it answers; a factory that could not
   * say is asked again after a minute. None for the person's own agent, whose program the factory does not run.
   */
  modelsOf(agent: Channelled['agents'][number]): string[] {
    const adapter = agent.how === 'started' ? agent.adapter : undefined;
    if (!adapter) return [];
    const known = this.offers.get(adapter);
    if (known) return known;
    this.offers.set(adapter, []);
    this.factory.api.get(`/api/providers/${at(adapter)}/models`).then(
      (said) => {
        const models = ((said.models ?? []) as unknown[]).map((one) => (typeof one === 'string' ? one : String((one as { id?: unknown; name?: unknown } | null)?.id ?? (one as { name?: unknown } | null)?.name ?? '')).trim());
        this.offers.set(adapter, [...new Set(models.filter(Boolean))]);
        this.changed();
      },
      () => void setTimeout(() => this.offers.delete(adapter), 60_000).unref(),
    );
    return [];
  }

  /** Asks the factory again which models a started agent's program offers (argofab-42): told as it answers. */
  askModels(name: string, session: Session): void {
    const agent = this.store.channelOf(session)?.agents.find((one) => one.name === name);
    if (agent?.adapter) this.offers.delete(agent.adapter);
    if (agent) this.modelsOf(agent);
  }

  /** The model an agent the factory started runs on from its next turn, set there with the panel's key. */
  async setModel(session: Session, name: string, model: string): Promise<void> {
    try {
      await this.factory.api.post('/api/agents', { name, model });
      await this.present(session.id);
    } catch (error) {
      refused(error);
    }
  }

  /** An agent of the interview connected or away, as the factory says it. */
  private presence(id: string, event: Heard): void {
    const session = this.store.get(id);
    const where = session && this.store.channelOf(session);
    const name = String(event.data.name ?? event.data.slot ?? '');
    if (!session || !where || !where.agents.some((one) => one.name === name)) return;
    const connected = event.topic === 'agent.slot.connected';
    const at = new Date(Number(event.data.left ?? event.data.since ?? Date.now())).toISOString();
    this.store.setChannel(session, { ...where, agents: where.agents.map((one) => (one.name === name ? { ...one, connected, ...(connected ? { joined: one.joined ?? at } : { left: at }) } : one)) });
    this.changed();
    if (connected) this.track(this.release(session));
  }

  /** The agent programs the factory could start for the person: its packages for agents whose program is found on
   *  this machine's path (Mythwright looks; nothing is run). */
  async programs(): Promise<{ name: string; title: string }[]> {
    try {
      const said = await this.factory.api.get('/api/packages');
      return ([...(said.packages ?? []), ...(this.factory.own ? (said.offered ?? []) : [])] as any[]).filter((one) => one.agent && one.available).map((one) => ({ name: String(one.name), title: String(one.title ?? one.name) }));
    } catch (error) {
      return refused(error);
    }
  }

  /** Agent programs found on this machine's path whose package the factory offers but has not added: not started
   *  (adding a package is the person's to do, `mw package add`), only named, so the person knows what one command
   *  would let it run. */
  async addable(): Promise<{ name: string; title: string }[]> {
    // Its own engine's are added as they are picked: none is left to add.
    if (this.factory.own) return [];
    try {
      const said = await this.factory.api.get('/api/packages');
      return ((said.offered ?? []) as any[]).filter((one) => one.agent && one.available).map((one) => ({ name: String(one.name), title: String(one.title ?? one.name) }));
    } catch (error) {
      return refused(error);
    }
  }

  /** The agent's name in the interview's project: the person's own `<project>-interviewer`, one the factory starts
   *  `<project>-<program>-interviewer`, so both may be there (a number after it where that one is too). */
  private nameIn(where: Channelled, adapter?: string): string {
    const base = `${where.project}${adapter ? `-${adapter.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : ''}`.slice(0, 48);
    let name = `${base}-interviewer`;
    for (let nth = 2; adapter && where.agents.some((one) => one.name === name); nth++) name = `${base}-interviewer-${nth}`;
    return name;
  }

  /** The template, written where the factory has none (one the person changed is left as it is). */
  private async template(): Promise<void> {
    const api = this.factory.api;
    let kept: string | null = null;
    try {
      kept = String((await api.get(`/api/agent/templates/${at(TEMPLATE)}`)).template?.text ?? '');
    } catch (error) {
      if (!(error instanceof MythwrightRefused) || error.status !== 404) throw error;
    }
    if (!templateWanted(kept)) return;
    const save = (one: Factory) => one.send('PUT', `/api/agent/templates/${at(TEMPLATE)}`, { text: templateText() });
    try {
      // In the panel's own engine it is saved at the person's press, and the project such files are kept in made first.
      if (this.factory.own) await this.factory.allowed(TAKES.workspace, (one) => one.send('POST', '/api/parts/workspace', { set_up: true })).catch((error) => (error instanceof FactoryRefused && error.status === 409 ? undefined : Promise.reject(error)));
      await this.factory.allowed(TAKES.template, save);
    } catch (error) {
      // Saving a template is the factory's owner's (`admin`), which the panel's key never holds: `grant`, run as the
      // person, saves it with the key.
      if (!this.factory.own && error instanceof FactoryRefused && error.status === 403) throw new BuildRefused(409, `The interviewer's template (${TEMPLATE}) is not in Mythwright as this panel needs it, and saving one is its owner's: grant again, as you (${grantSaid(this.factory.where())}), which saves it.`);
      throw error;
    }
  }

  /** The instructions page of the interview's project, made the first time an agent is brought in. */
  private async page(session: Session, panel: string, agent: string): Promise<string> {
    const where = this.store.channelOf(session)!;
    const agents = [...new Set([...where.agents.map((one) => one.name), agent])];
    if (where.page) {
      // Another agent brought in: named on the page beside the others, the rest of it left as the person has it.
      const now = String((await this.factory.api.get(`/api/pages/${at(where.page)}`)).page?.data?.body ?? '');
      const line = now.match(AGENTS_LINE);
      if (line && line[2] !== agentsSaid(agents)) await this.factory.api.patch(`/api/pages/${at(where.page)}`, { fields: { body: now.replace(AGENTS_LINE, `$1${agentsSaid(agents)}$3`) }, base: { body: now } });
      return where.page;
    }
    const body = interviewerPage({ url: panel, factory: this.factory.where(), project: where.project, channel: where.channel, agents, profile: this.profile() });
    // The first page a Mythwright has is its owner's to make, which sets its pages up.
    const made = (await this.factory.allowed(TAKES.page, (one) => one.send('POST', '/api/pages', { title: PAGE_TITLE, body, project: where.project }))) as { id?: string; page?: { id?: string } };
    const page = String(made.page?.id ?? made.id);
    this.store.setChannel(session, { ...this.store.channelOf(session)!, page });
    return page;
  }

  /**
   * The person's own agent, invited into the project as an agent the factory does not start: its invitation (once),
   * and the lines the person pastes to it.
   */
  async invite(session: Session, panel: string): Promise<{ name: string; invitation: string; lines: string; page: string; app: AppWay }> {
    try {
      const where = this.store.channelOf(session)!;
      const name = this.nameIn(where);
      await this.template();
      const page = await this.page(session, panel, name);
      // What the lines would carry, held to plain names before anyone is invited (argofab-67).
      plain('name', name);
      plain('address', this.factory.where());
      plain('page', page);
      const made = await this.factory.api.post('/api/agent/invite', { name, project: where.project, template: TEMPLATE });
      await this.bringIn(session, name, 'invited');
      const factory = this.factory.where();
      const invitation = String(made.invitation ?? '');
      const lines = pastedLines({ name, invitation, factory, page, mw: this.factory.agentsMw() });
      return { name, invitation, lines, page, app: appWay(name, invitation, factory, page, this.factory.agentsMw()) };
    } catch (error) {
      return refused(error);
    }
  }

  /** The person's agent started by the factory, on a package whose program is found on this machine's path. */
  async start(session: Session, panel: string, adapter: string): Promise<{ name: string }> {
    try {
      const where = this.store.channelOf(session)!;
      const offered = await this.programs();
      if (adapter !== 'builtin' && !offered.some((one) => one.name === adapter)) throw new Refused(`Mythwright has no agent program "${adapter}" it could start here: ${offered.length ? `it could start ${offered.map((one) => one.name).join(', ')}` : 'add a package for one (mw package add), or bring your own agent'}.`);
      const name = this.nameIn(where, adapter);
      await this.factory.package(adapter);
      await this.template();
      const page = await this.page(session, panel, name);
      await this.factory.api.post('/api/agents', { name, project: where.project, adapter, channel: where.channel, template: TEMPLATE, instructions: `${TOLD} Its id: ${page}.` });
      await this.bringIn(session, name, 'started', adapter);
      // The person's own first message, said now: the channel's listening agent takes it as its first turn.
      await this.release(session);
      await this.read(session);
      return { name };
    } catch (error) {
      return refused(error);
    }
  }

  /** An agent brought into the interview's channel, and kept as one of the interview's. */
  private async bringIn(session: Session, name: string, how: 'started' | 'invited', adapter?: string): Promise<void> {
    await this.factory.api.post(`/api/channels/${at(this.store.channelOf(session)!.channel)}/members`, { actor: `agent:${name}` }).catch(() => undefined);
    // Read again after the factory answered: another agent may have been brought in meanwhile (an invitation made as
    // one is started), and its line is kept.
    const where = this.store.channelOf(session)!;
    const kept = where.agents.filter((one) => one.name !== name);
    this.store.setChannel(session, { ...where, agents: [...kept, { name, how, ...(adapter ? { adapter } : {}), since: new Date().toISOString(), connected: how === 'started' }] });
    this.changed();
  }

  /** Who a Mythwright credential is, where it is an agent of the open interview's; null otherwise. Asked of the
   *  factory once a credential (by its hash, kept for the server's life). */
  async agentOf(session: Session, token: string): Promise<string | null> {
    const where = this.store.channelOf(session);
    if (!where || !token) return null;
    const key = createHash('sha256').update(token).digest('hex');
    let actor = this.known.get(key);
    if (actor === undefined) {
      try {
        const response = await fetch(`${this.factory.where()}/api/me`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
        actor = response.ok ? String(((await response.json()) as { actor?: string }).actor ?? '') : '';
      } catch {
        return null;
      }
      if (actor) this.known.set(key, actor);
    }
    const name = actor.replace(/^agent:/, '');
    return actor.startsWith('agent:') && where.agents.some((one) => one.name === name) ? name : null;
  }

  /** Stops following the factory, and settles once what its events began is done. */
  async stop(): Promise<void> {
    this.closed = true;
    this.following?.stop();
    this.following = null;
    while (this.busy.size) await Promise.allSettled([...this.busy]);
  }

  /** Work an event began, its failure kept to itself (the next event reads again), waited for by `stop`. */
  private track(work: Promise<unknown>): void {
    const kept = work.catch(() => undefined).finally(() => this.busy.delete(kept));
    this.busy.add(kept);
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
          const heard = entriesFromChannel(messages, where.person);
          // Held until an agent is there, the brief is shown as the first thing said, waiting.
          if (where.held) heard.unshift({ kind: 'brief', from: 'person', text: where.held.text, at: where.held.at, message: 'held' });
          // The project's spec, prototype, objectives and pins, among what was said, each when it was.
          const parts = Object.values((where.parts ?? NO_PARTS).said).flat();
          if (parts.length) heard.push(...parts), heard.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
          this.store.hear(session, heard);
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
    const asked = Date.now();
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
    const all = [...top, ...under.flat()];
    for (const one of all) this.marks.read(one.id, one.reactions, asked);
    return all;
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
