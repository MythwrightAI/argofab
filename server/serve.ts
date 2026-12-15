// The wizard's local server: the panel's page, a small JSON API for the panel and for the agent's command line, and
// what changed pushed to the page as server-sent events (the page never polls). Node's own `http`, nothing else.
//
// It answers on this machine only (127.0.0.1), and only requests that name it as their host, so a page elsewhere
// cannot reach it by a name that resolves here. The person's routes take JSON alone, which a page of another origin
// cannot send without asking first, and nothing here answers that asking. They answer only a page signed in here, by
// a link, a cookie and a page key (signin.ts, decision 0036), so no other process of this machine is lent the
// factory's key the panel holds. The agent's routes take its credential.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, watch, writeFileSync } from 'node:fs';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { extname, join, resolve, sep } from 'node:path';
import { brand, CLI, dataDir, env, keepWaiting, PORT, ROOT } from '../shared/brand.ts';
import { writePlan } from '../shared/plan.ts';
import type { Asked, Entry } from '../shared/session.ts';
import { fromTemplate } from '../shared/palette.ts';
import { KIT_PALETTE, withPalette, withPaletteScript } from '../../moonglass/src/core/framepalette.ts';
import { begun, briefOf, FIGURE_NAME, purposeAsked, Refused, VISUAL_NAME } from '../shared/session.ts';
import { Doors } from './auth.ts';
import type { BuildTold } from './building.ts';
import { BuildRefused, Building } from './building.ts';
import { ChannelInterview, interviewerPage, LOOK_FILE } from './channelled.ts';
import { Factory } from './factory.ts';
import { isPicture, keep, kept, PICTURES, setNudgeAfter, settings } from './uploads.ts';
import { spawnSync } from 'node:child_process';
import type { Session } from './store.ts';
import { Store } from './store.ts';
import { Watched } from './watched.ts';
import type { Profile } from '../shared/profile.ts';
import { checkedProfile, NO_PROFILE, profileToml, readProfile, saysAnything } from '../shared/profile.ts';
import { writeWhole } from './files.ts';
import type { Carried } from './signin.ts';
import { BY, cookieName, cookieOf, PAGE_KEY, SignIns } from './signin.ts';
import type { Look } from '../shared/look.ts';
import { durationOf, lookSetsNothing, lookToml, readLook } from '../shared/look.ts';

export interface Options {
  port: number;
  data: string;
  dist?: string;
  now?: () => Date;
  /** The `mw` program the build is made with (decision 0019): `ARGOFAB_MW`, else `mw`. */
  mw?: string;
  /** The factory it asks: `ARGOFAB_MW_URL`, else `factory_url` in the settings, else the one mw finds. */
  mwUrl?: string;
  /** The grace between one `wait` and the next: how long after a `wait` ends the agent still counts as listening. */
  listenMs?: number;
}

/** What the page is told, whole, each time anything changes. */
export interface Told {
  agent: { name: string; joined: string; model: string; models: string[]; asked: string | null; lastListening: string | null; tookOver: string | null } | null;
  /** Which build of the page the server serves: a page built before reloads itself when it sees another. */
  build: string;
  /** The agent is waiting on the person (a `wait` is held open). */
  waiting: boolean;
  /** The agent is listening: a `wait` is held open under its credential, or one ended within the grace (its next is
   *  on the way). Inactive otherwise: what the person sends sits unread until the agent runs `wait` again. */
  listening: boolean;
  /** How long what the person sent may sit unread before the panel offers a nudge (`nudge_after` in the settings). */
  nudgeAfterMs: number;
  /** The front screen's line and the examples its field types (`front_line`, `front_examples` in the settings). */
  front: { line: string; examples: string[] };
  /** How far the agent has read what the person said: the number of the last entry `wait` handed it. */
  read: number;
  /** When `wait` last handed it what the person said (argofab-25: the panel says it is at work from then), or none. */
  readAt: string | null;
  /** In a channel, what the person said that the agent has its ⏳ on (argofab-31); null where its wait tells. */
  atWork: number[] | null;
  session: (Session & { brief: string }) | null;
  /** How many figures have arrived since the server started: a figure's address changes with it, so one asked for
   *  before it arrived (and missed) is asked again. */
  figured: number;
  /** From the approved spec on: the Mythwright project and its board as Mythwright says it is. */
  making: BuildTold | null;
  /** Where a new interview is held (`interview` in the settings, decision 0030), and where the open one is: the
   *  Mythwright project and channel of one held in a channel, or none. */
  interview: 'files' | 'channel';
  /** `held`: the person's first message waits for an agent to be in the channel (decision 0031). */
  channel: { project: string; channel: string; held: boolean } | null;
  /** The person's profile (`<data>/profile.toml`, followed as it changes), and why the file is not what is in use. */
  profile: Profile & { problem: string };
  /** How the panel looks and feels: what look.toml sets (the rest are the defaults, shared/look.ts), which file that is
   *  (the data folder's, or in a channel's interview the project's own), and why it is not what is in use. */
  look: { set: Partial<Look>; file: string; problem: string };
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.map': 'application/json', '.svg': 'image/svg+xml' };
const MOST_BODY = 1 << 20;
const FIGURE_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const MOST_WAIT_S = 280;
/** In an interview held in a channel, where each of the panel's old verbs is now the project's (A4), for the agent. */
const PROJECTS: Record<'note' | 'spec' | 'prototype' | 'steps' | 'pin-reply', (project: string) => string> = {
  note: (project) => `Here the objectives' notes are the project's: mw record set <objective> notes="…" on the table objectives of ${project} (mw record list ${project} objectives).`,
  steps: (project) => `Here the objectives are the project's table objectives: mw record add|set ${project} objectives … (the instructions page says which columns).`,
  spec: (project) => `Here the spec is the project's page "Spec": mw page make Spec --project ${project} --body "$(cat spec.md)", then mw record set <page> "body=$(cat spec.md)", its Approve block kept at its top.`,
  prototype: (project) => `Here the prototype is the project's file: mw file write ${project} prototype/index.html --from <file.html> (or ${CLI} prototype from <template>).`,
  'pin-reply': (project) => `Here a pin is a row of the project's table pins: answer on it with mw record comment <pin> "<words>" (mw record list ${project} pins).`,
};

class Answer extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Everything the agent is told (decision 0022): AGENT-INSTRUCTIONS.md with its opening comment left out and its blanks
 * filled, its version (the first eight of its text's SHA-256) said at the top. `connect` prints it, `instructions`
 * prints it again, and the panel shows the same text.
 */
export function instructions(url: string): { version: string; text: string } {
  const body = readFileSync(join(ROOT, 'AGENT-INSTRUCTIONS.md'), 'utf8').replace(/^<!--[\s\S]*?-->\s*/, '').replaceAll('{{cli}}', CLI).replaceAll('{{url}}', url);
  const version = createHash('sha256').update(body).digest('hex').slice(0, 8);
  return { version, text: `${brand.name}'s instructions, version ${version} (${CLI} instructions prints them again).\n\n${body}` };
}

/** What the person pastes to their agent: a few lines, the rest reaching the agent through the command line. */
export function message(url: string, code: string, version: string): string {
  return [
    `Interview me through ${brand.name} about an application I want made, and do not build any of it.`,
    `If you have an MCP connection to this panel or to Mythwright, use it; otherwise go on with the commands below.`,
    `Connect with the command below (its invitation works once, within an hour); it prints your full instructions, version ${version}, and \`${CLI} instructions\` prints them again.`,
    `printf '%s' '${code}' | ${CLI} connect --url ${url} --name "<your name>" --model "<the model you run on, as you name it>"`,
    keepWaiting(CLI),
  ].join('\n');
}

export async function serve(options: Options): Promise<{ port: number; server: Server; close: () => Promise<void> }> {
  const store = new Store(options.data, options.now);
  // A session from before objectives began with the seven steps; where they were never touched and no question has
  // been answered yet, they are dropped, so objectives come after the first answer there too.
  for (const id of store.list()) {
    const session = store.get(id);
    if (session && !session.entries.some((one) => one.kind === 'steps' || one.kind === 'answer' || one.kind === 'brief')) {
      store.write(session, { kind: 'steps', from: 'system', steps: [], change: 'dropped the seven steps it began with: objectives come after the first answer' });
    }
  }
  const doors = new Doors(options.data, options.now);
  const signIns = new SignIns(options.data, options.now);
  const dist = options.dist ?? join(ROOT, 'dist');
  const streams = new Set<ServerResponse>();
  const waiters = new Set<() => void>();
  let port = options.port;
  let figured = 0;
  // Listening is Mythwright's "connected or away" for an external agent, by the connection's lifetime: the agent
  // listens while a `wait` is held open under its credential. A `wait` is a long poll, answered and asked again, so
  // one short grace (ten seconds) lies between one and the next; only when it runs out with none held is the agent
  // inactive, and the moment its last `wait` ended kept as when it last listened.
  const listenMs = options.listenMs ?? 10_000;
  let lastWaited = -Infinity;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const waitEnded = () => {
    lastWaited = Date.now();
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      // A wait held again, or a new agent joined since (nothing of the one before is kept as its own): nothing to keep.
      if (waiters.size > 0 || !Number.isFinite(lastWaited)) return changed();
      doors.setLastListening(new Date(lastWaited).toISOString());
      changed();
    }, listenMs + 20);
    quiet.unref?.();
  };
  const factory = new Factory({
    program: options.mw ?? env('MW') ?? 'mw',
    url: () => options.mwUrl ?? env('MW_URL') ?? settings(store.dir).factoryUrl,
    settingsFile: join(store.dir, 'settings.toml'),
  });
  // The person's profile, followed as its file changes: Help and settings writes it, and so may anything else.
  const profile = new Watched(join(store.dir, 'profile.toml'), readProfile, NO_PROFILE, () => changed());
  const profileTold = () => ({ ...profile.value, problem: profile.problem });
  // How the panel looks and feels, followed the same way: written once with every key commented out, so the file says
  // each one, its unit and its default; a line set is taken up by every open panel at once.
  const lookFile = join(store.dir, 'look.toml');
  // One that sets nothing (as it was first written) is written again, so its comments name the keys there are now.
  if (!existsSync(lookFile) || (lookSetsNothing(readFileSync(lookFile, 'utf8')) && readFileSync(lookFile, 'utf8') !== lookToml())) writeWhole(lookFile, lookToml());
  const look = new Watched(lookFile, (text) => readLook(text), {} as Partial<Look>, () => changed());
  const building = new Building(store, factory, () => changed());
  const channelled = new ChannelInterview(store, factory, () => changed(), () => profile.value);
  // The page is told when the panel is built again with the server running (a change to the page alone): it reloads
  // itself at once rather than at the next thing that happens. The system says so; nothing looks.
  let served = buildOf(dist);
  let settle: ReturnType<typeof setTimeout> | undefined;
  let rebuilt: ReturnType<typeof watch> | null = null;
  try {
    rebuilt = watch(dist, (_, name) => {
      if (name !== 'main.js') return;
      clearTimeout(settle);
      settle = setTimeout(() => {
        const now = buildOf(dist);
        if (now !== served) {
          served = now;
          changed();
        }
      }, 300);
    });
    rebuilt.on('error', () => undefined);
  } catch {
    // No dist yet (served with --no-build before a build): the page finds the build at the next change.
  }

  /** The look in use: the data folder's file, and over it, in a channel's interview, the project's own. */
  const lookTold = (): Told['look'] => {
    const open = store.open();
    const held = open && store.channelOf(open);
    const theirs = held && channelled.projectLook?.project === held.project ? channelled.projectLook : null;
    return { set: { ...look.value, ...(theirs?.set ?? {}) }, file: theirs ? `${held!.project}: ${LOOK_FILE}` : 'look.toml', problem: theirs?.problem || look.problem };
  };

  const told = (): Told => {
    const session = store.open();
    const lookNow = lookTold();
    const set = lookNow.set;
    // The front screen's line and examples and the nudge's wait: look.toml's where it sets them, else settings.toml's.
    const said = { ...settings(store.dir), ...(typeof set.front_line === 'string' ? { frontLine: set.front_line } : {}), ...(Array.isArray(set.front_examples) ? { frontExamples: set.front_examples } : {}), ...(typeof set.nudge_after === 'string' ? { nudgeAfterMs: durationOf(set.nudge_after) ?? 45_000 } : {}) };
    const held = session && store.channelOf(session);
    // In an interview held in a channel the agent is the factory's (decision 0031): started by it, or the person's own,
    // connected or away as the factory says.
    const theirs = held?.agents.find((one) => one.how === 'started' || one.joined);
    if (session && held) return { agent: theirs ? { name: theirs.name, joined: theirs.joined ?? theirs.since, model: theirs.model ?? theirs.adapter ?? '', models: channelled.modelsOf(theirs), asked: null, lastListening: theirs.connected ? null : (theirs.left ?? null), tookOver: null } : null, build: buildOf(dist), waiting: false, listening: Boolean(theirs?.connected), nudgeAfterMs: said.nudgeAfterMs, front: { line: said.frontLine, examples: said.frontExamples }, read: store.readOf(session), readAt: null, atWork: channelled.atWork(session, theirs), session: { ...slim(session), brief: briefOf(session.state) }, making: building.told(session), figured, interview: said.interview, channel: { project: held.project, channel: held.channel, held: Boolean(held.held) }, profile: profileTold(), look: lookNow };
    return { agent: doors.agent(), build: buildOf(dist), waiting: waiters.size > 0, listening: waiters.size > 0 || Date.now() - lastWaited < listenMs, nudgeAfterMs: said.nudgeAfterMs, front: { line: said.frontLine, examples: said.frontExamples }, read: session ? store.readOf(session) : 0, readAt: session ? store.cursorAt(session) : null, atWork: null, session: session && { ...slim(session), brief: briefOf(session.state) }, making: building.told(session), figured, interview: said.interview, channel: null, profile: profileTold(), look: lookNow };
  };

  const changed = () => {
    building.watch(store.open());
    channelled.watch(store.open());
    const data = `event: state\ndata: ${JSON.stringify(told())}\n\n`;
    for (const stream of streams) stream.write(data);
    for (const wake of [...waiters]) wake();
  };

  const openSession = (): Session => store.open() ?? store.create('system');

  const add = (asked: Asked): Entry => {
    try {
      return store.add(openSession(), asked);
    } catch (error) {
      if (error instanceof Refused) throw new Answer(409, error.message);
      throw error;
    }
  };

  const credentialOf = (request: IncomingMessage) => (request.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  /** The agent asking: the panel's own credential, or (an interview held in a channel) its Mythwright one. */
  const asAgent = async (request: IncomingMessage) => {
    const said = request.headers.authorization ?? '';
    if (/^Mythwright\s+/i.test(said)) {
      const name = await channelled.agentOf(openSession(), said.replace(/^Mythwright\s+/i, ''));
      if (!name) throw new Answer(401, 'Mythwright does not know this credential as an agent of this interview: the person brings you in from the panel (an invitation, or Mythwright starting you).');
      return;
    }
    if (!doors.holds(credentialOf(request))) throw new Answer(401, 'This credential lets nobody in: the person disconnected you, or another agent joined since. Ask them for a new invitation from the panel and run connect again.');
  };

  /** The held waits' ways to end early, as the server stops. */
  const ending = new Set<(how: { stopping?: true; replaced?: string }) => void>();

  /** Holds a `wait` until the person says something the agent has not read, or the time runs out. */
  const wait = (request: IncomingMessage, response: ServerResponse, seconds: number) => {
    const session = openSession();
    const deliver = (entries: Entry[], from: Session, how: { stopping?: true; replaced?: string } = {}) => {
      if (entries.length) store.setCursor(from, entries[entries.length - 1]!.seq);
      send(response, 200, { session: from.id, entries, state: from.state, ...how });
    };
    const now = store.unread(session);
    if (now.length || seconds <= 0) {
      waitEnded();
      deliver(now, session);
      return changed();
    }
    let done = false;
    const finish = (entries: Entry[], from: Session, how: { stopping?: true; replaced?: string } = {}) => {
      if (done) return;
      done = true;
      ending.delete(early);
      clearTimeout(timer);
      waiters.delete(check);
      waitEnded();
      deliver(entries, from, how);
      changed();
    };
    const check = () => {
      const open = openSession();
      const unread = store.unread(open);
      if (unread.length) finish(unread, open);
    };
    const timer = setTimeout(() => finish([], openSession()), seconds * 1000);
    // As the server stops, a held `wait` is answered as nothing yet and marked `stopping`, rather than cut: the
    // command line asks again once the server is back, so the agent's `wait` goes on through a restart. As another
    // agent takes over, it is answered `replaced`, with the new one's name: the agent stops there.
    const early = (how: { stopping?: true; replaced?: string }) => finish([], openSession(), how);
    ending.add(early);
    request.on('close', () => {
      if (done || response.writableEnded) return;
      done = true;
      clearTimeout(timer);
      waiters.delete(check);
      waitEnded();
      changed();
    });
    waiters.add(check);
    changed();
  };

  const route = async (request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? '/', 'http://here');
    const host = request.headers.host ?? '';
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) throw new Answer(421, `This server answers as 127.0.0.1:${port} only.`);
    const origin = request.headers.origin;
    if (origin && origin !== `http://${host}`) throw new Answer(403, 'Requests from other pages are refused.');
    const method = request.method ?? 'GET';
    const path = url.pathname;
    // Who asks: a page signed in here, by its cookie and its key (or, for what the browser fetches by itself, the value
    // its address says beside the cookie). Anything else is refused before it is read, with the command that signs a
    // browser in.
    const cookie = cookieOf(request.headers.cookie, cookieName(brand.id, port));
    const key = request.headers[PAGE_KEY];
    const signedIn = (by?: Exclude<Carried, 'key'>) => signIns.holds(cookie, typeof key === 'string' ? key : undefined, 'key') || (by !== undefined && signIns.holds(cookie, url.searchParams.get(BY) ?? undefined, by));
    const page = (by?: Exclude<Carried, 'key'>) => {
      if (!signedIn(by)) throw new Answer(401, notSignedIn());
    };

    const shown = method === 'GET' && path.match(/^\/prototype\/([0-9]{8}-[0-9]{6}-[0-9a-f]{4})\/([0-9]+)$/);
    if (shown) {
      page('frames');
      const session = store.get(shown[1]!);
      const html = session && store.prototype(session, Number(shown[2]));
      if (!html) throw new Answer(404, 'There is no such prototype.');
      return prototype(response, html);
    }
    const visual = method === 'GET' && path.match(/^\/visual\/([0-9]{8}-[0-9]{6}-[0-9a-f]{4})\/([^/]+)$/);
    if (visual) {
      page('frames');
      // What a question shows (decision 0026): held as a prototype is, its own page of no origin, fetching nothing.
      const name = decodeURIComponent(visual[2]!);
      const file = join(store.dir, 'sessions', visual[1]!, 'visuals', name);
      if (!VISUAL_NAME.test(name) || !existsSync(file)) throw new Answer(404, 'There is no such visual.');
      response.writeHead(200, {
        'content-type': VISUAL_TYPES[extname(name).toLowerCase()] ?? 'application/octet-stream',
        'cache-control': 'no-store',
        'content-security-policy': PROTOTYPE_POLICY,
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      });
      return void response.end(withShown(name, readFileSync(file)));
    }
    const attached = method === 'GET' && path.match(/^\/api\/files\/([0-9]{8}-[0-9]{6}-[0-9a-f]{4})\/(f[0-9]+)$/);
    if (attached) {
      page('shows');
      // A file the person attached: a picture is shown, anything else is a download, and neither runs in the page.
      const [file] = (() => {
        try {
          return kept(join(store.dir, 'sessions', attached[1]!), [attached[2]]);
        } catch {
          throw new Answer(404, 'There is no such file.');
        }
      })();
      const picture = PICTURES[extname(file!.name).toLowerCase()];
      response.writeHead(200, {
        'content-type': picture ?? 'application/octet-stream',
        'content-disposition': `${picture ? 'inline' : 'attachment'}; filename="${file!.name.replace(/[^\w.\- ]/g, '_')}"`,
        'content-security-policy': "default-src 'none'; sandbox",
        'x-content-type-options': 'nosniff',
        'cache-control': 'no-store',
      });
      return response.end(readFileSync(file!.path));
    }
    const figure = method === 'GET' && path.match(/^\/api\/figures\/([0-9]{8}-[0-9]{6}-[0-9a-f]{4})\/([0-9]+)\/([^/]+)$/);
    if (figure) {
      page('shows');
      // A figure of a spec version, for the panel's spec alone: a picture, never run, never anyone's but the panel's.
      const name = decodeURIComponent(figure[3]!);
      const kind = FIGURE_TYPES[extname(name).toLowerCase()];
      const where = join(store.dir, 'sessions', figure[1]!, 'spec', figure[2]!, name);
      if (!FIGURE_NAME.test(name) || !kind || !existsSync(where)) throw new Answer(404, 'There is no such figure.');
      response.writeHead(200, { 'content-type': kind, 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' });
      return response.end(readFileSync(where));
    }
    if (method === 'GET' && !path.startsWith('/api/')) return file(response, dist, path);
    if (method === 'POST' && path === '/api/open') {
      // A link's code traded for the page's credential, once (signin.ts).
      const signed = signIns.open(String((await json(request)).code ?? ''));
      if (!signed) throw new Answer(401, `That link signs nobody in: it was used already, is mistyped or is more than two minutes old. Run \`${openCommand()}\` in a terminal for a new one.`);
      response.setHeader('set-cookie', `${cookieName(brand.id, port)}=${signed.cookie}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SignIns.lasts()}`);
      return send(response, 200, { key: signed.key, shows: signed.shows, frames: signed.frames });
    }
    if (method === 'GET' && path === '/api/events') page('shows');
    else if (!path.startsWith('/api/agent/')) page();
    if (method === 'POST' && path === '/api/signout') {
      signIns.out(cookie);
      response.setHeader('set-cookie', `${cookieName(brand.id, port)}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
      return send(response, 200, {});
    }
    if (method === 'GET' && path === '/api/meta') return send(response, 200, { name: brand.name, id: brand.id, cli: CLI, url: `http://127.0.0.1:${port}`, data: store.dir, commit: COMMIT, moonglass: MOONGLASS, nudgeAfter: told().nudgeAfterMs });
    if (method === 'GET' && path === '/api/state') return send(response, 200, told());
    if (method === 'GET' && path === '/api/instructions') {
      // Held in a channel: what the agent is told is the project's page, as it was first written here.
      const held = store.open() && store.channelOf(store.open()!);
      if (held) return send(response, 200, { version: held.page ? `page ${held.page}` : 'not yet written', text: interviewerPage({ url: `http://127.0.0.1:${port}`, factory: factory.where(), project: held.project, channel: held.channel, agents: held.agents.length ? held.agents.map((one) => one.name) : [`${held.project}-interviewer`], profile: profile.value }) });
      return send(response, 200, instructions(`http://127.0.0.1:${port}`));
    }
    if (method === 'GET' && path === '/api/account') {
      // Held in a channel, the Mythwright account the panel acts as, for Help and settings' Profile: read only.
      if (settings(store.dir).interview !== 'channel' && !(store.open() && store.channelOf(store.open()!))) return send(response, 200, { account: null });
      const name = await factory.answers().catch((error: Error) => { throw new Answer(502, error.message); });
      return send(response, 200, { account: { name, factory: factory.where() } });
    }
    if (method === 'GET' && path === '/api/guides') return send(response, 200, { guides: guides() });
    if (method === 'GET' && path === '/api/sessions') return send(response, 200, { sessions: store.summaries(), open: store.open()?.id ?? null });
    const commented = method === 'GET' && path.match(/^\/api\/comments\/([A-Za-z0-9][A-Za-z0-9_-]{0,79})$/);
    if (commented) {
      // What was said on a card of the plan, as Mythwright keeps it, for the card's details.
      const comments = await built(() => building.comments(openSession(), commented[1]!));
      return send(response, 200, { comments });
    }
    if (method === 'GET' && path === '/api/events') {
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      response.write(`event: state\ndata: ${JSON.stringify(told())}\n\n`);
      streams.add(response);
      request.on('close', () => streams.delete(response));
      return;
    }

    if (method !== 'POST' && !(method === 'GET' && path.startsWith('/api/agent/'))) throw new Answer(405, `${method} ${path} is not something this server does.`);

    // The agent's door.
    if (path === '/api/agent/join') {
      const body = await json(request);
      const was = doors.agent();
      const credential = doors.join(String(body.invitation ?? ''), String(body.name ?? ''), String(body.model ?? ''), Array.isArray(body.models) ? body.models : []);
      if (!credential) throw new Answer(401, 'That invitation lets nobody in: it is mistyped, used already or more than an hour old. Ask the person for a new one from the panel.');
      lastWaited = -Infinity;
      // Another agent taking over (Switch agent): the one before stays until now, its credential withdrawn by the
      // join; a wait it holds is answered that it was replaced, so it stops there.
      if (was) for (const early of [...ending]) early({ replaced: doors.agent()!.name });
      const session = openSession();
      // An agent joining has nothing to hear of the interview having been started: what the person wrote first, and
      // anything after, it reads as usual.
      const started = session.local.findLast((one) => one.kind === 'started');
      if (started && store.cursor(session) < started.seq) store.setCursor(session, started.seq);
      store.write(session, { kind: 'connected', from: 'system', agent: doors.agent()!.name });
      changed();
      return send(response, 200, { credential, session: session.id });
    }
    if (path.startsWith('/api/agent/')) {
      await asAgent(request);
      const what = path.slice('/api/agent/'.length);
      if (what === 'instructions') return send(response, 200, instructions(`http://127.0.0.1:${port}`));
      if (what === 'session') {
        const held = store.channelOf(openSession());
        return send(response, 200, { agent: doors.agent(), session: openSession(), unread: store.unread(openSession()).length, channel: held && { project: held.project, channel: held.channel } });
      }
      if (what === 'wait') {
        const seconds = Math.max(0, Math.min(MOST_WAIT_S, Number(url.searchParams.get('timeout') ?? 110) || 0));
        return wait(request, response, seconds);
      }
      if (what === 'visual') {
        // A visual a question or one of its choices shows, sent as it is before the question that names it.
        if (!(request.headers['content-type'] ?? '').startsWith('application/octet-stream')) throw new Answer(415, 'Send the visual as application/octet-stream.');
        const name = url.searchParams.get('name') ?? '';
        if (!VISUAL_NAME.test(name)) throw new Answer(409, `"${name}" is not a visual's name: an .html page, an .svg or a picture (.png, .jpg, .webp, .gif), a plain file name.`);
        const bytes = await raw(request, settings(store.dir).maxFileMb * 1024 * 1024);
        const folder = join(store.dir, 'sessions', openSession().id, 'visuals');
        mkdirSync(folder, { recursive: true, mode: 0o700 });
        writeFileSync(join(folder, name), bytes, { mode: 0o600 });
        return send(response, 200, { visual: { name, size: bytes.length } });
      }
      if (what === 'figure') {
        // A picture of the spec's, sent as it is after the spec that names it; kept with that version.
        if (!(request.headers['content-type'] ?? '').startsWith('application/octet-stream')) throw new Answer(415, 'Send the figure as application/octet-stream.');
        const session = openSession();
        const version = Number(url.searchParams.get('version'));
        const name = url.searchParams.get('name') ?? '';
        const spec = session.entries.find((one) => one.kind === 'spec' && one.version === version);
        if (!spec || spec.kind !== 'spec') throw new Answer(404, `There is no spec version ${version}; write the spec first, naming its figures.`);
        if (!(spec.figures ?? []).includes(name)) throw new Answer(409, `Spec version ${version} names no figure "${name}"; its figures are ${(spec.figures ?? []).join(', ') || 'none'}.`);
        const bytes = await raw(request, settings(store.dir).maxFileMb * 1024 * 1024);
        const folder = join(store.dir, 'sessions', session.id, 'spec', String(version));
        mkdirSync(folder, { recursive: true, mode: 0o700 });
        writeFileSync(join(folder, name), bytes, { mode: 0o600 });
        figured += 1;
        changed();
        return send(response, 200, { figure: { version, name, size: bytes.length } });
      }
      if (what === 'plan' && method === 'GET') {
        const board = await built(() => building.current(openSession()));
        return send(response, 200, { project: board.project, factory: factory.where(), board, toml: writePlan(board) });
      }
      if (what === 'plan') {
        const body = await json(request);
        const written = await built(() => building.write(openSession(), body.cards, body.kinds, body.project));
        changed();
        return send(response, 200, { ...written, state: openSession().state });
      }
      if (what === 'programs') {
        const programs = await built(async () => {
          try {
            return await factory.programs();
          } catch (error) {
            throw new BuildRefused(503, (error as Error).message);
          }
        });
        return send(response, 200, { programs, external: (await factory.agents(openSession().state.project ?? '').catch(() => [])).filter((one) => one.adapter === 'external') });
      }
      if (what === 'offers') {
        // What Mythwright offers, as its own help says it today: nothing of it is written here.
        const said = await built(async () => {
          try {
            return await factory.help();
          } catch (error) {
            throw new BuildRefused(503, (error as Error).message);
          }
        });
        return send(response, 200, { help: said });
      }
      if (what === 'model') {
        // The model it runs on, as the agent says it: the panel shows it beside its name; and the models it offers,
        // where it says them, the person's to choose from. Saying it answers what the person asked (argofab-27).
        const body = await json(request);
        const agent = doors.setModel(String(body.model ?? ''), Array.isArray(body.models) ? body.models : undefined);
        changed();
        return send(response, 200, { agent });
      }
      if (what === 'leave') {
        doors.leave();
        changed();
        return send(response, 200, { left: true });
      }
      const body = await json(request);
      const kinds: Record<string, Asked['kind']> = { ask: 'ask', reword: 'reword', reask: 'reask', drop: 'drop', take: 'taken', title: 'title', note: 'note', say: 'say', unsay: 'unsay', step: 'step', spec: 'spec', prototype: 'prototype', objectives: 'steps', extensions: 'extensions', reply: 'pin-reply', plan: 'plan', team: 'team', setup: 'setup' };
      const kind = kinds[what];
      if (!kind) throw new Answer(404, `There is no ${what} for an agent to do.`);
      const held = store.channelOf(openSession());
      if (held && (kind === 'ask' || kind === 'reword' || kind === 'reask' || kind === 'taken' || kind === 'say' || kind === 'unsay')) {
        throw new Answer(409, `This interview is held in the Mythwright channel ${held.channel} of project ${held.project} (decision 0030): ask and say things there, as yourself, with a question's choices in a \`decide\` block (two to sixteen of them). ${CLI} instructions says how.`);
      }
      if (held && kind === 'prototype' && typeof body.template === 'string' && typeof body.html === 'string') {
        // From an editor template (prototype from): the project's file, written as the agent with its own credential.
        await built(() => channelled.prototypeFrom(openSession(), String(request.headers.authorization ?? '').replace(/^Mythwright\s+/i, ''), String(body.html), String(body.template)));
        changed();
        return send(response, 200, { entry: null, state: openSession().state });
      }
      if (held && (kind === 'note' || kind === 'spec' || kind === 'prototype' || kind === 'steps' || kind === 'pin-reply')) {
        throw new Answer(409, PROJECTS[kind](held.project));
      }
      if (kind === 'ask' || kind === 'reword' || kind === 'reask') {
        // A question shows only what was sent before it: each visual it names is there.
        const folder = join(store.dir, 'sessions', openSession().id, 'visuals');
        for (const said of [body.show, ...(Array.isArray(body.shows) ? body.shows : [])]) {
          const name = typeof said === 'string' ? said.match(/^visual:(.+)$/)?.[1] : undefined;
          if (name && !existsSync(join(folder, name))) throw new Answer(409, `No visual "${name}" was sent; send it first (the command line does, from the file --show names).`);
        }
        if ([body.show, ...(Array.isArray(body.shows) ? body.shows : [])].some((one) => typeof one === 'string' && one.startsWith('prototype')) && !openSession().state.prototype) {
          throw new Answer(409, `There is no prototype to show yet; write one first (${CLI} prototype write <file.html>).`);
        }
      }
      // Anything the agent says answers a model the person asked for: it switched, or said why it could not.
      if (kind === 'say' && doors.agent()?.asked) doors.setAsked(null);
      const entry = add({ ...body, kind, ...(kind === 'steps' || kind === 'pin-reply' || kind === 'plan' || kind === 'team' || kind === 'setup' || kind === 'title' ? { by: 'agent' } : {}) } as Asked);
      changed();
      return send(response, 200, { entry, state: openSession().state });
    }

    // A file the person attaches, sent as it is (a type a page of another origin cannot send without asking first).
    if (path === '/api/files') {
      if (!(request.headers['content-type'] ?? '').startsWith('application/octet-stream')) throw new Answer(415, 'Send the file as application/octet-stream.');
      const most = settings(store.dir).maxFileMb * 1024 * 1024;
      const bytes = await raw(request, most);
      const session = openSession();
      const file = keep(join(store.dir, 'sessions', session.id), url.searchParams.get('name') ?? 'file', url.searchParams.get('type') ?? '', bytes);
      return send(response, 200, { file: { ...file, url: `/api/files/${session.id}/${file.id}`, picture: isPicture(file.name) } });
    }

    // The person's door: JSON alone.
    if (!(request.headers['content-type'] ?? '').startsWith('application/json')) throw new Answer(415, 'Send JSON.');
    const body = await json(request);
    if (path === '/api/model') {
      // Another of the models the agent offers, chosen on its line: asked of it at wait, said on the line until it
      // answers. The panel cannot change a running program's model (argofab-27). One the factory started is set there.
      const agent = told().agent;
      const model = String(body.model ?? '').trim();
      if (!agent) throw new Answer(409, 'No agent is connected to ask.');
      if (!agent.models.includes(model)) throw new Answer(409, agent.models.length ? `${agent.name} offers ${agent.models.join(', ')}; choose one of them.` : `${agent.name} has not said which models it offers.`);
      const held = store.open();
      if (held && store.channelOf(held)) {
        if (model !== agent.model) await built(() => channelled.setModel(held, agent.name, model));
        return send(response, 200, { agent: told().agent });
      }
      if (model === agent.model) return send(response, 200, { agent: doors.setAsked(null) });
      const entry = add({ kind: 'model', model, was: agent.model });
      const now = doors.setAsked(model);
      changed();
      return send(response, 200, { entry, agent: now });
    }
    if (path === '/api/profile') {
      // Help and settings' Profile: <data>/profile.toml written whole, and in use at once.
      try {
        const asked = checkedProfile(body);
        writeWhole(join(store.dir, 'profile.toml'), profileToml(asked));
        profile.load();
        changed();
        return send(response, 200, { profile: profileTold() });
      } catch (error) {
        throw new Answer(409, (error as Error).message);
      }
    }
    if (path === '/api/settings') {
      // The panel's Help and settings: the nudge's wait, written to <data>/settings.toml.
      try {
        if (body.nudge_after !== undefined && typeof lookTold().set.nudge_after === 'string') throw new Error(`${lookTold().file} sets nudge_after to ${lookTold().set.nudge_after}, which wins over this: change it there, or take its line out.`);
        const ms = body.nudge_after === undefined ? settings(store.dir).nudgeAfterMs : setNudgeAfter(store.dir, String(body.nudge_after));
        changed();
        return send(response, 200, { nudgeAfterMs: ms });
      } catch (error) {
        throw new Answer(409, (error as Error).message);
      }
    }
    if (path === '/api/invitation' && store.open() && store.channelOf(store.open()!)) {
      // Held in a channel: the person's own agent invited into the project, and what the factory could start instead.
      const session = store.open()!;
      const [made, start] = await built(() => Promise.all([channelled.invite(session, `http://127.0.0.1:${port}`), channelled.programs()]));
      changed();
      return send(response, 200, { code: made.invitation, instructions: made.lines, version: `page ${made.page}`, agent: made.name, start, app: made.app });
    }
    if (path === '/api/programs') {
      // Run one for me: the agent programs the factory could start, where the interview is held in a channel (decision
      // 0031); with files there is no factory at the interview, and nothing to start.
      if (settings(store.dir).interview !== 'channel') return send(response, 200, { interview: 'files', programs: [], addable: [] });
      const [programs, addable] = await built(() => Promise.all([channelled.programs(), channelled.addable()]));
      return send(response, 200, { interview: 'channel', programs, addable });
    }
    if (path === '/api/agent-start') {
      const session = store.open();
      if (!session || !store.channelOf(session)) throw new Answer(409, 'Only an interview held in a channel has its agent started by Mythwright; this one is not.');
      const started = await built(() => channelled.start(session, `http://127.0.0.1:${port}`, String(body.adapter ?? '')));
      changed();
      return send(response, 200, started);
    }
    if (path === '/api/invitation') {
      const code = doors.invite();
      const full = instructions(`http://127.0.0.1:${port}`);
      return send(response, 200, { code, instructions: message(`http://127.0.0.1:${port}`, code, full.version), version: full.version });
    }
    if (path === '/api/disconnect') {
      doors.leave();
      changed();
      return send(response, 200, {});
    }
    if (path === '/api/begin' && settings(store.dir).interview === 'channel') {
      // Held in a channel (decision 0030): the factory's project and channel made, the brief said there as the person.
      const open = store.open();
      const files = open && body.files !== undefined ? filesFor(open, body.files) : [];
      const session = await built(() => channelled.begin(open, String(body.text ?? ''), files));
      // A program chosen first (Run one for me) is started in the same request, so the panel goes straight to it.
      if (body.start) await built(() => channelled.start(session, `http://127.0.0.1:${port}`, String(body.start)));
      changed();
      return send(response, 200, { entry: session.entries.find((one) => one.kind === 'brief') ?? null, session: session.id });
    }
    if (path === '/api/begin') {
      // What the person wants to build, from the front screen: the first thing in a fresh interview, or in a new one.
      const open = store.open();
      // The purpose may be being asked already (an agent connected first and asked it): it is answered here too.
      const session = open && (!begun(open.state) || purposeAsked(open.state)) ? open : store.create('person');
      try {
        const files = filesFor(session, body.files);
        const asked = purposeAsked(session.state) ? session.state.open : null;
        const entry = store.add(session, { kind: 'brief', text: String(body.text ?? ''), files, ...(saysAnything(profile.value) ? { profile: profile.value } : {}) });
        if (asked) store.add(session, { kind: 'answer', question: asked.id, text: entry.kind === 'brief' ? entry.text : '', files });
        changed();
        return send(response, 200, { entry, session: session.id });
      } catch (error) {
        if (error instanceof Refused) throw new Answer(409, error.message);
        throw error;
      }
    }
    if (path === '/api/factory') {
      // Try the factory again: the project made where it was not, the board read.
      const session = openSession();
      await built(async () => (session.state.project ? building.read(session.state.project) : building.project(session)));
      changed();
      return send(response, 200, {});
    }
    if (path === '/api/start') {
      const started = await built(() => building.start(openSession()));
      changed();
      return send(response, 200, started);
    }
    if (path === '/api/project/rename') {
      const entry = await built(() => building.rename(openSession()));
      changed();
      return send(response, 200, { entry });
    }
    if (path === '/api/project/forget') {
      const entry = await built(() => building.forget(openSession()));
      changed();
      return send(response, 200, { entry });
    }
    if (path === '/api/comment') {
      const entry = await built(() => building.comment(openSession(), String(body.id ?? ''), String(body.body ?? '')));
      changed();
      return send(response, 200, { entry });
    }
    if (path === '/api/plan') {
      const entry = await built(() => building.edit(openSession(), body));
      changed();
      return send(response, 200, { entry });
    }
    if (path === '/api/sessions/open') {
      try {
        const session = store.reopen(String(body.id ?? ''));
        changed();
        return send(response, 200, { session: session.id });
      } catch (error) {
        if (error instanceof Refused) throw new Answer(404, error.message);
        throw error;
      }
    }
    if (path === '/api/project/anew') {
      const project = await built(() => building.anew(openSession()));
      changed();
      return send(response, 200, { project });
    }
    if (path === '/api/sessions') {
      const session = store.create('person');
      changed();
      return send(response, 200, { session: session.id });
    }
    const kinds: Record<string, Asked['kind']> = { answer: 'answer', revise: 'revise', layout: 'layout', palette: 'palette', theme: 'theme', rebrief: 'rebrief', title: 'title', message: 'message', approve: 'approved', changes: 'changes', steps: 'steps', pin: 'pin', 'pin-reply': 'pin-reply', 'pin-resolve': 'pin-resolve', plan: 'plan', team: 'team', setup: 'setup' };
    const kind = kinds[path.slice('/api/'.length)];
    if (!kind) throw new Answer(404, `There is nothing at ${path}.`);
    const files = body.files === undefined ? undefined : filesFor(openSession(), body.files);
    if (store.channelOf(openSession()) && (kind === 'steps' || kind === 'pin' || kind === 'pin-reply' || kind === 'pin-resolve' || kind === 'approved')) {
      // What is the project's (A4): said there as the person, and read back from it.
      const session = openSession();
      await built(() => channelled.press(session, { ...body, kind, by: 'person' } as Extract<Asked, { kind: 'steps' | 'pin' | 'pin-reply' | 'pin-resolve' | 'approved' }>));
      changed();
      if (kind === 'approved') void building.project(session).catch(() => undefined);
      return send(response, 200, { entry: session.entries.at(-1) ?? null });
    }
    if (store.channelOf(openSession()) && (kind === 'answer' || kind === 'revise' || kind === 'message')) {
      // Held in a channel: said there as the person, and read back from it.
      const session = openSession();
      // Words under an open question go there as its answer in words, as before, until the channel's step judges
      // them itself (mythwright-1487).
      const during = kind === 'message' && typeof body.during === 'string' && session.state.open?.id === body.during ? body.during : null;
      if (during) await built(() => channelled.answer(session, { kind: 'answer', question: during, chosen: [], text: String(body.text ?? ''), files }));
      else if (kind === 'message') await built(() => channelled.message(session, String(body.text ?? ''), files ?? []));
      else await built(() => channelled.answer(session, { ...body, files, kind } as Extract<Asked, { kind: 'answer' | 'revise' }>));
      changed();
      return send(response, 200, { entry: session.entries.at(-1) ?? null });
    }
    if (kind === 'pin' && body.target === 'plan' && !building.told(openSession())?.board?.cards.some((one) => one.id === body.figure)) throw new Answer(409, `The board has no card ${String(body.figure)} to pin a comment to.`);
    const entry = add({ ...body, files, kind } as Asked);
    changed();
    // The spec approved: its Mythwright project is made at once, so the plan has a board to go on. A factory that
    // does not answer leaves the approval as it is, and the panel says how to reach one.
    if (kind === 'approved') void building.project(openSession()).catch(() => undefined);
    return send(response, 200, { entry });
  };

  /** Something of the build; a refusal answered with its status and sentence. */
  const built = async <T>(work: () => Promise<T>): Promise<T> => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof BuildRefused) throw new Answer(error.status, error.message);
      throw error;
    }
  };

  /** The files a person's send names, by their ids, as kept in the session's folder. */
  const filesFor = (session: Session, ids: unknown) => {
    try {
      return kept(join(store.dir, 'sessions', session.id), ids);
    } catch (error) {
      throw new Answer(409, error instanceof Error ? error.message : String(error));
    }
  };

  /** The command that makes a link to this panel, as the person would type it. */
  const openCommand = () => [CLI, 'open', ...(port !== PORT ? ['--port', String(port)] : []), ...(resolve(store.dir) !== resolve(dataDir()) ? ['--data', store.dir] : [])].join(' ');
  const notSignedIn = () => `This browser is not signed in to the panel. Run \`${openCommand()}\` in a terminal on this machine: it prints a link that signs a browser in, once, within two minutes.`;

  const server = createServer((request, response) => {
    route(request, response).catch((error: unknown) => {
      if (response.headersSent) return response.end();
      if (error instanceof Answer) return send(response, error.status, { error: error.message });
      console.error(error);
      send(response, 500, { error: `Something went wrong in the server: ${error instanceof Error ? error.message : String(error)}` });
    });
  });
  await new Promise<void>((done, failed) => {
    server.once('error', failed);
    server.listen(options.port, '127.0.0.1', () => done());
  });
  const address = server.address();
  port = typeof address === 'object' && address ? address.port : options.port;
  building.watch(store.open());
  return {
    port,
    server,
    close: () =>
      new Promise((done) => {
        // What the factory's events began is let finish first: nothing writes in the data folder after this settles.
        const settled = Promise.all([building.stop(), channelled.stop()]);
        rebuilt?.close();
        profile.stop();
        look.stop();
        clearTimeout(settle);
        // Listening as it stops (a wait held, or within the grace): kept as when it last listened, as it stops.
        const listened = waiters.size > 0 || Date.now() - lastWaited < listenMs;
        for (const early of [...ending]) early({ stopping: true });
        clearTimeout(quiet);
        if (listened) doors.setLastListening(new Date().toISOString());
        for (const stream of streams) stream.end();
        // What the waits were answered has a moment to go out before the connections are let go.
        setTimeout(() => {
          server.closeAllConnections();
          server.close(() => void settled.then(() => done()));
        }, 0);
      }),
  };
}

/**
 * What the page is sent of a session: everything but the long texts of earlier versions (the spec's text is in its
 * state; a prototype is fetched by the frame that shows it), so the whole state can go out on every change.
 */
function slim(session: Session): Session {
  const entries = session.entries.map((one) => (one.kind === 'prototype' ? { ...one, html: '' } : one.kind === 'spec' ? { ...one, text: '' } : one));
  const state = { ...session.state, prototype: session.state.prototype && { ...session.state.prototype, html: '' } };
  // The transcript's own and what the channel said are in the entries already: not sent twice.
  return { ...session, entries, state, local: [], heard: session.heard && [] };
}

/**
 * A prototype, served so that it is a page of no origin of its own, as it is in the panel's frame: sandboxed to run
 * its scripts and nothing more, and held to what it carries itself. It cannot fetch anything, reach the panel or its
 * API, or be framed by another page; opened alone in a tab, it is held the same.
 */
/** The short guides Help and settings shows: each Markdown page of docs/guides, in order, its first heading its title. */
function guides(): { id: string; title: string; text: string }[] {
  const folder = join(ROOT, 'docs', 'guides');
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((one) => one.endsWith('.md'))
    .sort()
    .map((one) => {
      const text = readFileSync(join(folder, one), 'utf8');
      const title = text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? one;
      return { id: one.replace(/^\d+-|\.md$/g, ''), title, text: text.replace(/^#\s+.+\n+/, '') };
    });
}

/** The commit the server runs, for Help and settings' About; empty where this is no git checkout. */
const COMMIT = (() => {
  const said = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
  return said.status === 0 ? said.stdout.trim() : '';
})();
/** The moon glass everything here was last checked with (checked-with.toml). */
const MOONGLASS = (() => {
  try {
    return readFileSync(join(ROOT, 'checked-with.toml'), 'utf8').match(/^moonglass\s*=\s*"([^"]+)"/m)?.[1] ?? '';
  } catch {
    return '';
  }
})();

/** What a visual is served as. */
const VISUAL_TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

const PROTOTYPE_POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  'media-src data: blob:',
  "frame-ancestors 'self'",
  "form-action 'none'",
  "base-uri 'none'",
  'sandbox allow-scripts',
].join('; ');

/**
 * What the panel adds to a prototype it serves: a few lines that answer the panel's "what is at x, y" (a postMessage)
 * with the element there (its role, label and text, and a short path) and the view the prototype says it shows
 * (body data-view, the address's hash, or its title); and, in a template's prototype, opens and marks the panel the hash
 * names (`prototype#inspector` beside a question). Nothing else: no network, nothing kept.
 */
const HELPER = `<script>(()=>{const roles={BUTTON:'button',A:'link',INPUT:'input',SELECT:'select',TEXTAREA:'textbox',IMG:'image',H1:'heading',H2:'heading',H3:'heading',LI:'item',CANVAS:'canvas'};const say=(e)=>{if(!e)return null;const label=e.getAttribute('aria-label')||e.getAttribute('alt')||e.getAttribute('title')||'';const text=(e.innerText||e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,80);const path=[];for(let n=e;n&&n!==document.body&&path.length<4;n=n.parentElement)path.unshift(n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(n.classList.length?'.'+[...n.classList].slice(0,2).join('.'):''));return{role:e.getAttribute('role')||roles[e.tagName]||e.tagName.toLowerCase(),label:label.slice(0,80),text,path:path.join(' > ')}};addEventListener('message',(m)=>{const q=m.data;if(!q||q.type!=='argofab:at')return;parent.postMessage({type:'argofab:at',id:q.id,spot:say(document.elementFromPoint(q.x*innerWidth,q.y*innerHeight)),view:(document.body&&document.body.dataset.view)||location.hash.slice(1)||document.title||''},'*')});addEventListener('load',()=>{const h=decodeURIComponent(location.hash.slice(1)),t=window.moonglassTemplate;if(!h||!t||!t.app||!t.app.views.get(h))return;t.app.openView(h);requestAnimationFrame(()=>{const v=document.querySelector('[data-view="'+CSS.escape(h)+'"]'),g=v&&v.closest('.mg-group');if(g){g.style.outline='2px solid var(--mg-accent,#e8a33d)';g.style.outlineOffset='-2px';g.dataset.shown='1'}})})})();</script>`;

/**
 * A prototype with the helper added at its end, and moon glass's page's side of the palette, in the brand's word, where
 * it says one (decision 0040; one made from a moon glass template before its line was written is given it here).
 */
export function withHelper(html: string): string {
  const said = withPaletteScript(fromTemplate(html) ? withPalette(html, KIT_PALETTE) : html, brand.id);
  const at = said.toLowerCase().lastIndexOf('</body>');
  return at < 0 ? said + HELPER + SHOWN : said.slice(0, at) + HELPER + SHOWN + said.slice(at);
}

/**
 * The line a page drawn in the panel's frame says once it has loaded (card argofab-18): a frame of no origin cannot be
 * read from the panel, so a frame that loads and never says it holds the browser's own error page (a connection reset
 * between the window and the server, as through WSL's forwarding), and the panel says so and tries again. It carries
 * its kind and whether the page is a whole editor from a moon glass template (argofab-23: the panel then draws it at a
 * screen's size, scaled whole into its box, whatever the agent named the file), and nothing else.
 */
const SHOWN = `<script>addEventListener('load',()=>parent.postMessage({type:'argofab:shown',screen:!!window.moonglassTemplate},'*'))</script>`;

/** A visual as it is served: an HTML page or an SVG (both drawn in a frame) with the line that says it loaded. */
export function withShown(name: string, bytes: Buffer): Buffer {
  const kind = extname(name).toLowerCase();
  if (kind === '.svg') {
    const text = bytes.toString('utf8');
    const at = text.toLowerCase().lastIndexOf('</svg>');
    // In an SVG the script is its own element, its words those of the HTML line (nothing in them to escape).
    const line = `<script>addEventListener('load',()=>parent.postMessage({type:'argofab:shown'},'*'))</script>`;
    return at < 0 ? bytes : Buffer.from(text.slice(0, at) + line + text.slice(at));
  }
  if (kind !== '.html' && kind !== '.htm') return bytes;
  // A page that says its palette is given moon glass's page's side of it, as a prototype is (decision 0040).
  const text = withPaletteScript(bytes.toString('utf8'), brand.id);
  const at = text.toLowerCase().lastIndexOf('</body>');
  return Buffer.from(at < 0 ? text + SHOWN : text.slice(0, at) + SHOWN + text.slice(at));
}

function prototype(response: ServerResponse, html: string): void {
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'content-security-policy': PROTOTYPE_POLICY,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  });
  response.end(withHelper(html));
}

/** The build of the page in `dist`: when its script was written and how long it is. */
function buildOf(dist: string): string {
  try {
    const made = statSync(join(dist, 'main.js'));
    return `${made.mtimeMs.toFixed(0)}-${made.size}`;
  } catch {
    return 'none';
  }
}

function send(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(text);
}

/** A body as it was sent, up to `most` bytes; a sentence saying the limit beyond it. */
async function raw(request: IncomingMessage, most: number): Promise<Buffer> {
  let size = 0;
  const parts: Buffer[] = [];
  for await (const part of request) {
    size += (part as Buffer).length;
    if (size > most) throw new Answer(413, `That file is more than ${Math.round(most / 1024 / 1024)} MB, the most one may be (max_file_mb in the data folder's settings.toml).`);
    parts.push(part as Buffer);
  }
  return Buffer.concat(parts);
}

async function json(request: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const parts: Buffer[] = [];
  for await (const part of request) {
    size += (part as Buffer).length;
    if (size > MOST_BODY) throw new Answer(413, 'That is more than a megabyte; send less.');
    parts.push(part as Buffer);
  }
  if (!size) return {};
  try {
    const value = JSON.parse(Buffer.concat(parts).toString('utf8')) as unknown;
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    // said below
  }
  throw new Answer(400, 'The body is not a JSON object.');
}

function file(response: ServerResponse, dist: string, path: string): void {
  const name = path === '/' ? 'index.html' : decodeURIComponent(path.slice(1));
  const full = resolve(dist, name);
  if (!full.startsWith(resolve(dist) + sep) || !existsSync(full)) {
    if (!existsSync(join(dist, 'index.html'))) throw new Answer(404, `The panel is not built: run ./build, or start the server without --no-build.`);
    throw new Answer(404, `There is nothing at ${path}.`);
  }
  response.writeHead(200, { 'content-type': TYPES[extname(full)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  response.end(readFileSync(full));
}
