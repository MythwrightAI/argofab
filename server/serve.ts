// The wizard's local server: the panel's page, a small JSON API for the panel and for the agent's command line, and
// what changed pushed to the page as server-sent events (the page never polls). Node's own `http`, nothing else.
//
// It answers on this machine only (127.0.0.1), and only requests that name it as their host (localhost for a prototype that runs by itself alone), so a page elsewhere
// cannot reach it by a name that resolves here. The person's routes take JSON alone, which a page of another origin
// cannot send without asking first, and nothing here answers that asking. They answer only a page signed in here, by
// a link, a cookie and a page key (signin.ts, decision 0036), so no other process of this machine is lent the
// factory's key the panel holds. The agent's routes take its credential.

import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, watch, writeFileSync } from 'node:fs';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { brand, CLI, dataDir, PORT, ROOT } from '../shared/brand.ts';
import { writePlan } from '../shared/plan.ts';
import type { Asked, Entry } from '../shared/session.ts';
import { begun, briefOf, FIGURE_NAME, purposeAsked, Refused, titleOf, VISUAL_NAME } from '../shared/session.ts';
import { Answer, file, json, raw, send } from './answers.ts';
import { Doors } from './auth.ts';
import { prototype, VISUAL_TYPES, withShown } from './framed.ts';
import { buildOf, COMMIT, MOONGLASS, VERSION } from './about.ts';
import { blocksNote } from '../shared/blocks.ts';
import { Hood } from './hood.ts';
import { alone, around, aroundRun, FRAMED_HEADERS, pictured } from './policies.ts';
import { guides, instructions, message } from './instructions.ts';
import { Kept } from './kept.ts';
import { Listening } from './listening.ts';
import { Draft } from './draft.ts';
import { Progress } from './progress.ts';
import { approvalWait, figuresIn, sectionsIn } from '../shared/shaping.ts';
import type { Told } from './told.ts';
import { tasksOf, TasksRefused } from '../shared/waiting.ts';
import { WORK_CHOICES } from '../shared/work.ts';
import { BuildRefused, Building } from './building.ts';
import { ChannelInterview, interviewerPage, LOOK_FILE } from './channelled.ts';
import { Engine } from './engine.ts';
import { Factory } from './factory.ts';
import { connected, connectionTold, either } from './mythwright.ts';
import { Offered } from './offered.ts';
import { cannotSwitch, inUse } from '../shared/offered.ts';
import { isPicture, keep, kept, PICTURES, setBackground, setDuration, settings } from './uploads.ts';
import { Work } from './work.ts';
import type { Session } from './store.ts';
import { Store } from './store.ts';
import { Watched } from './watched.ts';
import { checkedProfile, NO_PROFILE, profileToml, readProfile, saysAnything } from '../shared/profile.ts';
import { writeWhole } from './files.ts';
import { framedSecret, iconOf, opensRun, runPage, runTitle, writeRun } from './run.ts';
import { Commands } from './devtools.ts';
import { withTourScript } from '../../moonglass/src/core/tourbridge.ts';
import { openWindow, WINDOW_WHERE } from '../cli/window.ts';
import type { Carried } from './signin.ts';
import { BY, cookieName, cookieOf, PAGE_KEY, SignIns } from './signin.ts';
import type { Look } from '../shared/look.ts';
import { durationOf, lookSetsNothing, lookToml, readLook } from '../shared/look.ts';

export type { ConnectedTold, Told } from './told.ts';

export interface Options {
  port: number;
  data: string;
  dist?: string;
  now?: () => Date;
  /** Whether it runs a Mythwright of its own (decision 0044), as the command `serve` does: none is started otherwise,
   *  and one the person connected (`factory_url` in the settings) is used in its place. */
  engine?: boolean;
  /** A check's: the Mythwright to build in, as if connected, its key, and its `mw` program. */
  mwUrl?: string;
  mwToken?: string;
  mw?: string;
  /** The grace between one `wait` and the next: how long after a `wait` ends the agent still counts as listening. */
  listenMs?: number;
}

const FIGURE_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const MOST_WAIT_S = 280;
/** In an interview held in a channel, where each of the panel's old verbs is now the project's (A4), for the agent. */
const PROJECTS: Record<'note' | 'spec' | 'prototype' | 'simulation' | 'steps' | 'pin-reply', (project: string) => string> = {
  simulation: (project) => `Here the simulation is the project's file beside the prototype: mw file write ${project} prototype/simulation.json --from <file.json>.`,
  note: (project) => `Here the objectives' notes are the project's: mw record set <objective> notes="…" on the table objectives of ${project} (mw record list ${project} objectives).`,
  steps: (project) => `Here the objectives are the project's table objectives: mw record add|set ${project} objectives … (the instructions page says which columns).`,
  spec: (project) => `Here the spec is the project's page "Spec": mw page make Spec --project ${project} --body "$(cat spec.md)", then mw record set <page> "body=$(cat spec.md)", its Approve block kept at its top.`,
  prototype: (project) => `Here the prototype is the project's file: mw file write ${project} prototype/index.html --from <file.html> (or ${CLI} prototype from <template>).`,
  'pin-reply': (project) => `Here a pin is a row of the project's table pins: answer on it with mw record comment <pin> "<words>" (mw record list ${project} pins).`,
};

export async function serve(options: Options): Promise<{ port: number; server: Server; engine: Engine | null; close: () => Promise<void> }> {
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
  // How often each figure has arrived, by `<session>/<version>/<name>` (argofab-56).
  const arrived = new Map<string, number>();
  // The agent's commands as they came, for Developer tools (argofab-36).
  const commands = new Commands(options.now);
  const figuredOf = (session: string | undefined) => (session ? Object.fromEntries([...arrived].filter(([key]) => key.startsWith(`${session}/`)).map(([key, count]) => [key.slice(session.length + 1), count])) : {});
  // Whether the agent listens, works or has gone quiet: server/listening.ts (argofab-39).
  const agentState = new Listening({ graceMs: options.listenMs ?? 10_000, workingFor: () => settings(store.dir).workingForMs, stopped: (at) => void doors.setLastListening(at.toISOString()), changed: () => changed() });
  if (store.open()) agentState.resumed(store.cursorAt(store.open()!), doors.agent()?.lastListening ?? null);
  const connection = connected(() => options.mwUrl ?? settings(store.dir).factoryUrl, options.mwToken, options.mw);
  const engine = options.engine ? new Engine(store.dir, () => changed()) : null;
  const factory = new Factory(engine ? either(connection, engine) : connection);
  // The person's profile, followed as its file changes: Help and settings writes it, and so may anything else.
  const profile = new Watched(join(store.dir, 'profile.toml'), readProfile, NO_PROFILE, () => changed());
  const profileTold = () => ({ ...profile.value, problem: profile.problem });
  // How the panel looks and feels, followed the same way: written once with every key commented out, so the file says
  // each one, its unit and its default; a line set is taken up by every open panel at once.
  const lookFile = join(store.dir, 'look.toml');
  // One that sets nothing (as it was first written) is written again, so its comments name the keys there are now.
  if (!existsSync(lookFile) || (lookSetsNothing(readFileSync(lookFile, 'utf8')) && readFileSync(lookFile, 'utf8') !== lookToml())) writeWhole(lookFile, lookToml());
  const look = new Watched(lookFile, (text) => readLook(text), {} as Partial<Look>, () => changed());
  const offered = new Offered(factory, () => changed());
  const building = new Building(store, factory, () => changed());
  const channelled = new ChannelInterview(store, factory, () => changed(), () => profile.value);
  const work = new Work({ factory, reached: () => Boolean(connection.where() || engine?.told().running), kept: () => settings(store.dir).background, keep: (choice) => setBackground(store.dir, choice), changed: () => changed(), now: options.now });
  const hood = new Hood({ store, factory, developer: () => profile.value.developer, commands: () => commands.lines(), channelLines: (session) => channelled.hood(session), changed: () => changed() });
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
    if (session && held) return { agent: theirs ? { name: theirs.name, joined: theirs.joined ?? theirs.since, model: theirs.model ?? theirs.adapter ?? '', models: channelled.modelsOf(theirs), program: theirs.adapter ?? null, asked: null, askedList: false, lastListening: theirs.connected ? null : (theirs.left ?? null), tookOver: null, lists: theirs.how === 'started' ? 'mythwright' : null, offered: null, asking: false, cannot: null } : null, build: buildOf(dist), waiting: false, listening: Boolean(theirs?.connected), working: Boolean(channelled.atWork(session, theirs)?.length), nudgeAfterMs: said.nudgeAfterMs, front: { line: said.frontLine, examples: said.frontExamples }, read: store.readOf(session), readAt, progress: makingTold(session), atWork: channelled.atWork(session, theirs), session: { ...slim(session), brief: briefOf(session.state) }, making: building.told(session), engine: engine && !connection.where() ? engine.told() : null, figured: figuredOf(session?.id), interview: said.interview, planBlocks: said.planBlocks, work: work.told(), channel: { project: held.project, channel: held.channel, held: Boolean(held.held) }, profile: profileTold(), look: lookNow };
    const own = doors.agent();
    // Its own list stands; where it named none, what Mythwright lists for its program.
    const listed = own && !own.models.length ? offered.of(own) : null;
    return { agent: own && { ...own, program: null, lists: 'agent', models: listed ? listed.models.map((one) => one.id) : own.models, offered: listed && { by: listed.by, labels: Object.fromEntries(listed.models.map((one) => [one.id, one.label])), using: inUse(own.model, listed.models) }, asking: offered.isAsking(own), cannot: own.asked ? null : cannotSwitch(session?.entries ?? [], own.model) }, build: buildOf(dist), waiting: waiters.size > 0, listening: agentState.listening, working: agentState.working, nudgeAfterMs: said.nudgeAfterMs, front: { line: said.frontLine, examples: said.frontExamples }, read: session ? store.readOf(session) : 0, readAt, progress: makingTold(session), atWork: null, session: session && { ...slim(session), brief: briefOf(session.state) }, making: building.told(session), engine: engine && !connection.where() ? engine.told() : null, figured: figuredOf(session?.id), interview: said.interview, planBlocks: said.planBlocks, work: work.told(), channel: null, profile: profileTold(), look: lookNow };
  };

  const watchWork = () => {
    const open = store.open();
    work.watch(open ? (store.channelOf(open)?.project ?? open.state.project ?? null) : null);
  };
  const changed = () => {
    building.watch(store.open());
    channelled.watch(store.open());
    watchWork();
    const data = `event: state\ndata: ${JSON.stringify(told())}\n\n`;
    for (const stream of streams) stream.write(data);
    for (const wake of [...waiters]) wake();
  };

  /** The agent of the interview as the team has it: what it said it is, and its program where Mythwright started it. */
  const buildsAs = () => {
    const agent = told().agent;
    return agent && { name: agent.name, model: agent.model, program: agent.program ?? null, using: agent.offered?.using ?? null };
  };
  const openSession = (): Session => store.open() ?? store.create('system');

  const add = (asked: Asked): Entry => {
    try {
      const entry = store.add(openSession(), asked, settings(store.dir).mostChoices);
      if (entry.kind === 'spec') draft.done(openSession().id);
      return entry;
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

  /** When the agent last took something the person said, for how long it has been at it; none since the server began. */
  let readAt: string | null = null;
  const progress = new Progress();
  // What each project's prototype keeps (decision 0046).
  const keeping = new Kept((session) => join(store.dir, 'sessions', session));
  // The spec before it is whole (argofab-79), and how long the same wait was in the interviews before this one.
  const draft = new Draft((session) => join(store.dir, 'sessions', session));
  let before: { session: string; waits: number[] } | null = null;
  const makingTold = (session: Session | null) => {
    if (session && before?.session !== session.id) before = { session: session.id, waits: store.list().filter((id) => id !== session.id).flatMap((id) => approvalWait(store.get(id)?.entries ?? []) ?? []) };
    const spec = session?.state.spec;
    return { ...progress.told(), draft: draft.of(session?.id), figures: draft.figures(session?.id), rest: session?.state.phase === 'spec' && spec?.version === 1 && progress.since(spec.seq), before: before?.waits ?? [] };
  };

  /** Holds a `wait` until the person says something the agent has not read, or the time runs out. */
  const wait = (request: IncomingMessage, response: ServerResponse, seconds: number) => {
    const session = openSession();
    progress.waited(session.state.last, session.state.spec !== null);
    const deliver = (entries: Entry[], from: Session, how: { stopping?: true; replaced?: string } = {}) => {
      if (entries.length) {
        store.setCursor(from, entries[entries.length - 1]!.seq);
        readAt = new Date().toISOString();
        progress.took();
      }
      send(response, 200, { session: from.id, entries, state: from.state, ...how });
    };
    const now = store.unread(session);
    if (now.length || seconds <= 0) {
      agentState.answered(now.length > 0);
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
      agentState.ended(entries.length > 0);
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
      agentState.ended(false);
      changed();
    });
    waiters.add(check);
    agentState.waits();
    changed();
  };

  const route = async (request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? '/', 'http://here');
    const host = request.headers.host ?? '';
    // The panel answers as 127.0.0.1 and nothing else, and a prototype that runs by itself as localhost and nothing else:
    // two sites to a browser, so nothing kept for the one is sent to the other (decision 0047).
    const runs = host === `localhost:${port}`;
    if (host !== `127.0.0.1:${port}` && !runs) throw new Answer(421, `This server answers as 127.0.0.1:${port} only.`);
    const origin = request.headers.origin;
    if (origin && origin !== `http://${host}`) throw new Answer(403, 'Requests from other pages are refused.');
    const method = request.method ?? 'GET';
    const path = url.pathname;
    if (runs !== path.startsWith('/run/')) throw new Answer(421, runs ? `The panel is at http://127.0.0.1:${port}, and only there.` : 'A prototype that runs by itself is not shown at this address.');
    // A page that runs, asked for by itself (a tab): ours around it, which lets it go nowhere (policies.ts).
    const byItself = alone(request.headers['sec-fetch-dest']);
    const within = (title: string, src = `${path}${url.search}`) => {
      const page = around(src, title);
      response.writeHead(200, page.headers);
      response.end(page.html);
    };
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
      if (byItself) return within(runTitle(titleOf(session!.state), Number(shown[2])));
      // To be toured (a simulation played, argofab-49), the page's side of moon glass's tour is written in.
      if (url.searchParams.has('tour')) return prototype(response, withTourScript(html, brand.id));
      // The frame the Prototype view shows says `open`, and it alone is given what was kept (decision 0046).
      return prototype(response, html, url.searchParams.has('open') ? { storage: keeping.storage(session!.id) } : { pressed: url.searchParams.has('press') });
    }
    // A prototype run as an application of its own (argofab-44, decision 0043): its window has no sign-in of the panel's,
    // so its address carries a secret that opens that one version alone, held as a prototype is.
    if (method === 'GET' && (path === '/run/run.js' || path === '/run/run.css')) return file(response, dist, path.slice('/run'.length));
    // What it keeps, written by the page around it alone, whose secret goes as a header: a page elsewhere sends none, and
    // the page inside can read neither that secret nor this answer (decision 0046).
    // And a line held open while it is served, whose end tells that page the server has gone (argofab-99).
    const runKept = path.match(/^\/run\/([0-9]{8}-[0-9]{6}-[0-9a-f]{4})\/([0-9]+)\/(kept|alive)$/);
    if (runKept && (method === 'GET' || (method === 'POST' && runKept[3] === 'kept'))) {
      const key = request.headers['x-run-key'];
      const ours = (request.headers['sec-fetch-site'] ?? 'same-origin') === 'same-origin' && (method === 'GET' || origin === `http://${host}`);
      if (!ours || typeof key !== 'string' || !store.get(runKept[1]!) || !opensRun(join(store.dir, 'sessions', runKept[1]!), Number(runKept[2]), key)) throw new Answer(401, 'What a prototype keeps is kept by its own window alone: press Run in the panel again.');
      if (runKept[3] === 'alive') return void response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).flushHeaders();
      return keeping.answer(request, response, runKept[1]!);
    }
    const run = method === 'GET' && path.match(/^\/run\/([0-9]{8}-[0-9]{6}-[0-9a-f]{4})\/([0-9]+)\/([A-Za-z0-9_-]{16,64})(\/page)?$/);
    if (run) {
      const session = store.get(run[1]!);
      const html = session && opensRun(join(store.dir, 'sessions', session.id), Number(run[2]), run[3]!, Boolean(run[4])) && store.prototype(session, Number(run[2]));
      if (!session || !html) throw new Answer(404, 'There is no such run of a prototype: press Run in the panel again.');
      const title = runTitle(titleOf(session.state), Number(run[2]));
      if (!run[4]) {
        const inside = `/run/${run[1]}/${run[2]}/${framedSecret(run[3]!)}/page`;
        // A panel built before there was one shows the prototype all the same, keeping nothing.
        if (!existsSync(join(dist, 'run.js'))) return within(title, inside);
        const page = aroundRun(inside, { title, name: titleOf(session.state), version: Number(run[2]), icon: iconOf(html) });
        response.writeHead(200, page.headers);
        return response.end(page.html);
      }
      if (byItself) throw new Answer(404, 'This page is shown inside its window only.');
      return prototype(response, runPage(html, title), { storage: keeping.storage(session.id), runs: true });
    }
    const visual = method === 'GET' && path.match(/^\/visual\/([0-9]{8}-[0-9]{6}-[0-9a-f]{4})\/([^/]+)$/);
    if (visual) {
      page('frames');
      // What a question shows (decision 0026): held as a prototype is, its own page of no origin, fetching nothing.
      const name = decodeURIComponent(visual[2]!);
      const file = join(store.dir, 'sessions', visual[1]!, 'visuals', name);
      if (!VISUAL_NAME.test(name) || !existsSync(file)) throw new Answer(404, 'There is no such visual.');
      if (byItself) return within(name);
      const nonce = randomBytes(16).toString('base64');
      response.writeHead(200, { ...(extname(name).toLowerCase() === '.svg' ? pictured(nonce) : FRAMED_HEADERS), 'content-type': VISUAL_TYPES[extname(name).toLowerCase()] ?? 'application/octet-stream' });
      // Opened alone (`whole`), it scrolls as a page does; in a question's box it is scaled whole (argofab-41).
      return void response.end(withShown(name, readFileSync(file), url.searchParams.has('whole'), nonce));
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
    if (method === 'GET' && path === '/api/meta') return send(response, 200, { name: brand.name, id: brand.id, cli: CLI, url: `http://127.0.0.1:${port}`, data: store.dir, commit: COMMIT, version: VERSION, moonglass: MOONGLASS, nudgeAfter: told().nudgeAfterMs, workingFor: settings(store.dir).workingForMs });
    if (method === 'GET' && path === '/api/state') return send(response, 200, told());
    const keeps = path.match(/^\/api\/prototype-kept\/([0-9]{8}-[0-9]{6}-[0-9a-f]{4})$/);
    if (keeps && (method === 'GET' || method === 'POST')) {
      if (!store.get(keeps[1]!)?.state.prototype) throw new Answer(404, 'There is no such prototype.');
      return keeping.answer(request, response, keeps[1]!);
    }
    if (await hood.answer(method, path, request, response)) return;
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
    if (method === 'GET' && path === '/api/connectors') return send(response, 200, { mythwright: await connectionTold(connection) });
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
      agentState.joined();
      progress.clear();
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
      commands.add(method, what + url.search);
      if (what !== 'wait' && what !== 'leave') agentState.heard();
      if (what === 'doing') {
        // What it is doing, said whole each time (argofab-73).
        try {
          progress.list(tasksOf((await json(request)).tasks));
        } catch (error) {
          throw error instanceof TasksRefused ? new Answer(409, error.message) : error;
        }
        changed();
        return send(response, 200, { progress: progress.told() });
      }
      if (what === 'spec-draft') {
        // A piece of the spec, shown as a draft while the rest is written (argofab-79); the whole takes its place.
        const session = openSession();
        if (session.state.spec) throw new Answer(409, 'The spec is written already: write it whole again, with spec write.');
        const text = String((await json(request)).text ?? '');
        if (!sectionsIn(text).sections.length) throw new Answer(409, 'A piece of the spec is one or more of its sections, each with its "## " heading.');
        const told = draft.add(session.id, text);
        progress.command(what);
        changed();
        return send(response, 200, { draft: { title: told.title, sections: told.sections.map((one) => one.heading) }, figures: figuresIn(text) });
      }
      // Told once it is done, not as it is asked: a command refused did nothing.
      response.once('finish', () => {
        if (response.statusCode >= 300 || what === 'wait') return;
        progress.command(what);
        changed();
      });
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
        // Of a draft: kept where the first spec's will be, which names it again.
        const ofDraft = !session.state.spec && version === 1 && FIGURE_NAME.test(name) && draft.of(session.id).sections.some((one) => figuresIn(one.text).includes(name));
        if (!ofDraft) {
          if (!spec || spec.kind !== 'spec') throw new Answer(404, `There is no spec version ${version}; write the spec first, naming its figures.`);
          if (!(spec.figures ?? []).includes(name)) throw new Answer(409, `Spec version ${version} names no figure "${name}"; its figures are ${(spec.figures ?? []).join(', ') || 'none'}.`);
        }
        const bytes = await raw(request, settings(store.dir).maxFileMb * 1024 * 1024);
        const folder = join(store.dir, 'sessions', session.id, 'spec', String(version));
        mkdirSync(folder, { recursive: true, mode: 0o700 });
        writeFileSync(join(folder, name), bytes, { mode: 0o600 });
        const key = `${session.id}/${version}/${name}`;
        arrived.set(key, (arrived.get(key) ?? 0) + 1);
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
        return send(response, 200, { ...written, state: openSession().state, note: blocksNote(written.board?.cards ?? [], settings(store.dir).planBlocks) });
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
      const kinds: Record<string, Asked['kind']> = { ask: 'ask', reword: 'reword', reask: 'reask', drop: 'drop', take: 'taken', title: 'title', note: 'note', say: 'say', unsay: 'unsay', step: 'step', spec: 'spec', prototype: 'prototype', simulation: 'simulation', tries: 'tries', objectives: 'steps', extensions: 'extensions', reply: 'pin-reply', plan: 'plan', team: 'team', setup: 'setup' };
      const kind = kinds[what];
      if (!kind) throw new Answer(404, `There is no ${what} for an agent to do.`);
      const held = store.channelOf(openSession());
      if (held && (kind === 'ask' || kind === 'reword' || kind === 'reask' || kind === 'taken' || kind === 'say' || kind === 'unsay')) {
        throw new Answer(409, `This interview is held in the Mythwright channel ${held.channel} of project ${held.project} (decision 0030): ask and say things there, as yourself, with a question's choices in a \`decide\` block (many under \`group:\` headings). ${CLI} instructions says how.`);
      }
      if (held && kind === 'prototype' && typeof body.template === 'string' && typeof body.html === 'string') {
        // From an editor template (prototype from): the project's file, written as the agent with its own credential.
        await built(() => channelled.prototypeFrom(openSession(), String(request.headers.authorization ?? '').replace(/^Mythwright\s+/i, ''), String(body.html), String(body.template)));
        changed();
        return send(response, 200, { entry: null, state: openSession().state });
      }
      if (held && (kind === 'note' || kind === 'spec' || kind === 'prototype' || kind === 'simulation' || kind === 'steps' || kind === 'pin-reply')) {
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
      // Anything the agent says once it has read it answers what the person asked of its model: done, or why it cannot.
      const owed = kind === 'say' && doors.agent();
      if (owed && (owed.asked || owed.askedList) && !store.unread(openSession()).some((one) => one.kind === 'model')) doors.setAsked(null);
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
    if (path === '/api/run') {
      // ▶ Run: the version shown written out as its own folder and started in moon glass's window (argofab-44).
      const session = openSession();
      const version = Number(body.version);
      const html = Number.isInteger(version) ? store.prototype(session, version) : null;
      if (!html) throw new Answer(404, `There is no version ${String(body.version)} of the prototype to run.`);
      const written = writeRun(join(store.dir, 'sessions', session.id), session, version, html);
      const address = `http://localhost:${port}/run/${session.id}/${version}/${written.secret}`;
      const opened = openWindow(address, { id: written.id, title: written.title, icon: written.icon });
      return send(response, 200, { folder: written.folder, ...('ran' in opened ? { ran: true } : { address, missing: `No window to run it in was found (${WINDOW_WHERE}). It is saved in ${written.folder}; it opens here meanwhile.` }) });
    }
    if (path === '/api/models') {
      // What a program of Mythwright's may run on, as the person picks it for somebody on the team (argofab-96).
      const listed = await built(() => offered.forProgram(String(body.program ?? '')).catch((error: Error) => Promise.reject(new BuildRefused(502, error.message))));
      return send(response, 200, { models: listed });
    }
    if (path === '/api/model') {
      // Another of the models the agent offers, chosen on its line: asked of it at wait, said on the line until it
      // answers. The panel cannot change a running program's model (argofab-27). One the factory started is set there.
      const agent = told().agent;
      const model = String(body.model ?? '').trim();
      if (!agent) throw new Answer(409, 'No agent is connected to ask.');
      const held = store.open();
      const inChannel = held && store.channelOf(held);
      if (body.opened === true || body.refresh === true) {
        // The menu opened, or its Refresh pressed: what Mythwright lists for its program (argofab-60).
        const own = inChannel ? null : doors.agent();
        if (own && !own.models.length) await (body.refresh === true ? built(() => offered.again(own).catch((error: Error) => Promise.reject(new BuildRefused(502, error.message)))) : offered.opened(own));
        return send(response, 200, { agent: told().agent });
      }
      if (body.list === true) {
        // Which models it offers, asked of whoever says them (argofab-42); once while the agent has not read it.
        if (!agent.lists) throw new Answer(409, `${agent.name} is your own agent: its model is chosen in its own program.`);
        if (inChannel) channelled.askModels(agent.name, held);
        else if (!store.unread(openSession()).some((one) => one.kind === 'model' && !one.model)) add({ kind: 'model', model: '', was: agent.model });
        if (!inChannel) doors.setAsked(null, true);
        changed();
        return send(response, 200, { agent: told().agent });
      }
      if (!agent.models.includes(model)) throw new Answer(409, agent.models.length ? `${agent.name} offers ${agent.models.join(', ')}; choose one of them.` : `${agent.name} has not said which models it offers.`);
      if (inChannel) {
        if (model !== agent.model) await built(() => channelled.setModel(held, agent.name, model));
        return send(response, 200, { agent: told().agent });
      }
      if (model === (agent.offered ? agent.offered.using : agent.model)) return send(response, 200, { agent: doors.setAsked(null) });
      const entry = add({ kind: 'model', model, was: agent.model, ...(agent.offered ? { listed: agent.offered.labels[model] ?? model } : {}) });
      const now = doors.setAsked(model);
      changed();
      return send(response, 200, { entry, agent: now });
    }
    if (path === '/api/profile') {
      // Help and settings' Profile: <data>/profile.toml written whole, and in use at once.
      try {
        // What is not said is kept: Profile's fields and its Developer tools switch are sent apart.
        const asked = checkedProfile({ ...profile.value, ...body });
        writeWhole(join(store.dir, 'profile.toml'), profileToml(asked));
        profile.load();
        changed();
        return send(response, 200, { profile: profileTold() });
      } catch (error) {
        throw new Answer(409, (error as Error).message);
      }
    }
    // Background work (argofab-69): one of its three choices pressed, and that the person is using the panel.
    if (path === '/api/work') {
      const choice = WORK_CHOICES.find((one) => one === body.choice);
      if (!choice) throw new Answer(400, `Say which: ${WORK_CHOICES.join(', ')}.`);
      await built(() => work.choose(choice));
      return send(response, 200, { work: work.told() });
    }
    // Stop and Start of this interview's build (argofab-101).
    if (path === '/api/build') {
      const to = body.to === 'stop' || body.to === 'start' ? body.to : null;
      if (!to) throw new Answer(400, 'Say which: stop, or start.');
      if (!openSession().state.building) throw new Answer(409, 'The build has not started yet: press Build first.');
      await built(() => work.build(to));
      return send(response, 200, { work: work.told() });
    }
    if (path === '/api/goon') {
      await built(() => building.goOn(openSession(), String(body.gate ?? '')));
      return send(response, 200, { state: openSession().state });
    }
    if (path === '/api/work/using') {
      await work.using();
      return send(response, 200, {});
    }
    if (path === '/api/settings') {
      // The panel's Help and settings: the nudge's wait and how long an agent may work unheard, written to <data>/settings.toml.
      try {
        if (body.nudge_after !== undefined && typeof lookTold().set.nudge_after === 'string') throw new Error(`${lookTold().file} sets nudge_after to ${lookTold().set.nudge_after}, which wins over this: change it there, or take its line out.`);
        if (body.nudge_after !== undefined) setDuration(store.dir, 'nudge_after', String(body.nudge_after));
        if (body.working_for !== undefined) setDuration(store.dir, 'working_for', String(body.working_for));
        changed();
        const { nudgeAfterMs, workingForMs } = settings(store.dir);
        return send(response, 200, { nudgeAfterMs, workingForMs });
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
        const entry = store.add(session, { kind: 'brief', text: String(body.text ?? ''), files, ...(saysAnything(profile.value) ? { profile: { name: profile.value.name, about: profile.value.about } } : {}) });
        if (asked) store.add(session, { kind: 'answer', question: asked.id, text: entry.kind === 'brief' ? entry.text : '', files });
        changed();
        return send(response, 200, { entry, session: session.id });
      } catch (error) {
        if (error instanceof Refused) throw new Answer(409, error.message);
        throw error;
      }
    }
    if (path === '/api/factory') {
      await engine?.retry();
      // Try the factory again: the project made where it was not, the board read.
      const session = openSession();
      await built(async () => (session.state.project ? building.read(session.state.project) : building.project(session)));
      changed();
      return send(response, 200, {});
    }
    if (path === '/api/start') {
      const started = await built(() => building.start(openSession(), buildsAs()));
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
      // One box on a card (argofab-87): said on it in Mythwright, then kept in the session as its thread, which the agent
      // hears and answers there. Its answers are never written to Mythwright, where the panel speaks as the person.
      const session = openSession();
      const id = String(body.id ?? '');
      const text = String(body.body ?? '');
      const files = body.files === undefined ? undefined : filesFor(session, body.files);
      const title = await built(() => building.comment(session, id, text, files));
      const on = session.state.pins.findLast((one) => one.target === 'plan' && one.figure === id);
      const said: Extract<Asked, { kind: 'pin' | 'pin-reply' }> = on ? { kind: 'pin-reply', pin: on.id, text, files, by: 'person' } : { kind: 'pin', target: 'plan', figure: id, version: session.state.plan?.version ?? 1, x: 0, y: 0, spot: { role: 'card', label: id, text: title, path: '' }, text, files };
      const entry = store.channelOf(session) ? await built(() => channelled.press(session, said)).then(() => session.entries.at(-1) ?? null) : add(said);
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
    if (path === '/api/project/use') {
      // A name taken (argofab-55): the person opens the project that has it, or names this one (`called`) and it is made.
      const project = await built(() => (typeof body.called === 'string' && body.called.trim() ? building.project(openSession(), body.called) : building.use(openSession(), String(body.project ?? ''))));
      changed();
      return send(response, 200, { project });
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
    const kinds: Record<string, Asked['kind']> = { answer: 'answer', revise: 'revise', layout: 'layout', palette: 'palette', theme: 'theme', rebrief: 'rebrief', title: 'title', message: 'message', approve: 'approved', changes: 'changes', 'prototype-pressed': 'pressed', steps: 'steps', pin: 'pin', 'pin-reply': 'pin-reply', 'pin-resolve': 'pin-resolve', played: 'played', plan: 'plan', team: 'team', setup: 'setup' };
    const kind = kinds[path.slice('/api/'.length)];
    if (!kind) throw new Answer(404, `There is nothing at ${path}.`);
    const files = body.files === undefined ? undefined : filesFor(openSession(), body.files);
    if (store.channelOf(openSession()) && (kind === 'steps' || kind === 'pin' || kind === 'pin-reply' || kind === 'pin-resolve' || kind === 'approved')) {
      // What is the project's (A4): said there as the person, and read back from it.
      const session = openSession();
      await built(() => channelled.press(session, { ...body, files, kind, by: 'person' } as Extract<Asked, { kind: 'steps' | 'pin' | 'pin-reply' | 'pin-resolve' | 'approved' }>));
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
      // Where they were as they said it is said with it: a channel's message holds nothing beside its words.
      else if (kind === 'message') await built(() => channelled.message(session, `${String(body.text ?? '')}${typeof body.where === 'string' && body.where.trim() ? `\n\n(Looking at ${body.where.trim().slice(0, 200)}.)` : ''}`, files ?? []));
      else await built(() => channelled.answer(session, { ...body, files, kind } as Extract<Asked, { kind: 'answer' | 'revise' }>));
      changed();
      return send(response, 200, { entry: session.entries.at(-1) ?? null });
    }
    if (kind === 'pin' && body.target === 'plan' && !building.told(openSession())?.board?.cards.some((one) => one.id === body.figure)) throw new Answer(409, `The board has no card ${String(body.figure)} to pin a comment to.`);
    const entry = add({ ...body, files, kind } as Asked);
    changed();
    // In a channel's interview the agent hears the channel, not wait: a simulation played is said there as the person.
    if (entry.kind === 'played' && store.channelOf(openSession())) {
      const title = openSession().state.simulations[String(entry.version)]?.steps[entry.step]?.title;
      void channelled.message(openSession(), `I played the simulation of prototype version ${entry.version}${entry.how === 'done' ? ' to its end' : ` and left it at step ${entry.step + 1} of ${entry.of}${title ? ` ("${title}")` : ''}`}.`, []).catch(() => undefined);
    }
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
  watchWork();
  // With the panel, never holding its first page up.
  if (engine && !connection.where()) void engine.start();
  return {
    port,
    server,
    /** The panel's own Mythwright, for a check. */
    engine,
    close: () =>
      new Promise((done) => {
        // What the factory's events began is let finish first: nothing writes in the data folder after this settles.
        const settled = Promise.all([building.stop(), channelled.stop()]).then(() => engine?.stop());
        rebuilt?.close();
        profile.stop();
        look.stop();
        work.stop();
        clearTimeout(settle);
        // Listening as it stops (a wait held, or within the grace): kept as when it last listened, as it stops.
        const listened = agentState.stop();
        for (const early of [...ending]) early({ stopping: true });
        agentState.stop();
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
