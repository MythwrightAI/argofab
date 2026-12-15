// The panel's own Mythwright (argofab-64, decision 0044): a Mythwright started with the panel and stopped with it, its
// data, settings and sign-in in one folder under the panel's data folder, on a loopback port picked once and kept. The
// person is never asked for a key to it, and no other Mythwright on the machine is looked for, read or asked.
//
// The program is this the panel's own copy beside it, else, from a checkout, the file an installed Mythwright keeps: the
// program alone, never its running instance, its data or its settings. It is started with none of the person's MW_*
// variables, and with XDG_CONFIG_HOME set to the engine's own settings folder until Mythwright has a flag for it.
//
// Two credentials, both made by the engine's owner, which whoever can read its data folder may sign in as (`mw login
// --here`): the kept key, with the named scopes the panel needs every day (KEY_SCOPES), in a file the person alone may
// read; and for an act that takes more, a key with just that act's scopes, made as the person presses it, held in memory
// for that act and revoked after it, failed or not. The owner's sign-in is let go as soon as it has made one.
//
// A panel that was killed leaves its engine running. The next one finds it because the program refuses a second
// engine on a folder that is being served and says where; it has that one stopped, as its owner, and starts its own. So
// the engine in use is always a child of this process, and the kept key goes to its port only while that child has
// said it listens there: anything else may take a port once it is let go.

import type { ChildProcess } from 'node:child_process';
import { execFile, spawn } from 'node:child_process';
import { chmodSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { brand, env, ROOT } from '../shared/brand.ts';
import type { Reached, Way } from './mythwright.ts';
import { KEY_SCOPES, MythwrightRefused } from './mythwright.ts';

const EXE = process.platform === 'win32' ? '.exe' : '';

/** The engine's program: the one named for a check, the panel's own copy beside it, else an installed Mythwright's file. */
export function engineProgram(): string | null {
  const named = env('ENGINE');
  if (named) return named;
  const installed = process.platform === 'win32' ? join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'Programs', 'mythwright') : join(homedir(), '.local', 'lib', 'mythwright');
  return [join(ROOT, 'engine', `factory${EXE}`), join(installed, `factory${EXE}`)].find(existsSync) ?? null;
}

/** What the engine and its command line are started with: this process's environment, with nothing in it that points
 *  at, or signs in to, another Mythwright, and its settings in the engine's own folder. */
export function engineEnv(settings: string, from: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const kept = Object.entries(from).filter(([name]) => !/^(MW|FACTORY|MYTHWRIGHT)_/i.test(name));
  return { ...Object.fromEntries(kept), XDG_CONFIG_HOME: settings };
}

/** A port of this machine's own that nothing has now. */
const freePort = () =>
  new Promise<number>((done, failed) => {
    const probe = createServer();
    probe.once('error', failed);
    probe.listen(0, '127.0.0.1', () => {
      const at = probe.address();
      probe.close(() => done(typeof at === 'object' && at ? at.port : 0));
    });
  });

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
};

/** How long it may take to say it listens, how long a stop may take, and how many quick ends in a row are a fault. */
const STARTS_MS = 30_000;
const STOPS_MS = 10_000;
const QUICK = 5;

export interface EngineTold {
  /** The Mythwright it is, as it says its version; empty until it answers. */
  version: string;
  /** Why it cannot run, as one sentence with what to do; none while it runs or is starting. */
  trouble: string | null;
}

export class Engine implements Way {
  readonly own = true;
  readonly folder: string;
  private program: string | null;
  private changed: () => void;
  private child: ChildProcess | null = null;
  private token = '';
  private port = 0;
  private starting: Promise<void> | null = null;
  private stopping = false;
  private quick = 0;
  private raising: Promise<unknown> = Promise.resolve();
  private said: EngineTold = { version: '', trouble: null };

  constructor(data: string, changed: () => void = () => undefined, program: string | null = engineProgram()) {
    this.folder = join(data, 'engine');
    this.program = program;
    this.changed = changed;
    this.port = Number(this.read('port')) || 0;
  }

  private at = (name: string) => join(this.folder, name);
  private read = (name: string) => (existsSync(this.at(name)) ? readFileSync(this.at(name), 'utf8').trim() : '');
  private keep = (name: string, text: string) => writeFileSync(this.at(name), `${text}\n`, { mode: 0o600 });
  private env = () => engineEnv(this.at('settings'));

  told = (): EngineTold => this.said;
  where = (): string => `http://127.0.0.1:${this.port}`;

  /** The command line of the engine's own program, for what the HTTP API has no door for. */
  command(): { program: string; env: NodeJS.ProcessEnv } {
    if (!this.program) throw this.refusal(this.missing());
    return { program: this.program, env: this.env() };
  }

  /** A launcher of its program for an agent the person brings: an `mw` that goes to this engine and keeps its sign-in
   *  in the engine's settings, whatever else is on the machine. It holds no credential. */
  mw = (): string => this.at(process.platform === 'win32' ? 'mw.cmd' : 'mw');

  private launcher(): void {
    const quoted = (said: string) => `'${said.replaceAll("'", `'\\''`)}'`;
    const text =
      process.platform === 'win32'
        ? `@echo off\r\nset MW_TOKEN=\r\nset MW_TOKEN_FILE=\r\nset MW_PROFILE=\r\nset "XDG_CONFIG_HOME=${this.at('settings')}"\r\nset "MW_URL=${this.where()}"\r\n"${this.program}" %*\r\n`
        : `#!/bin/sh\nunset MW_TOKEN MW_TOKEN_FILE MW_PROFILE\nexport XDG_CONFIG_HOME=${quoted(this.at('settings'))} MW_URL=${quoted(this.where())}\nexec ${quoted(this.program!)} "$@"\n`;
    writeFileSync(this.mw(), text, { mode: 0o700 });
  }

  /** Where it answers and the kept key, once it runs. Started where it is not; a sentence where it cannot be. */
  async reach(): Promise<Reached> {
    await this.start();
    if (this.said.trouble) throw this.refusal(this.said.trouble);
    return { url: this.where(), token: this.token };
  }

  private refusal = (said: string) => new MythwrightRefused(said, 503, 'unavailable');
  private missing = () => `The part of ${brand.name} that runs your builds is missing from it: install ${brand.name} again, or, from a checkout, install Mythwright beside it. Your interviews are unchanged.`;

  /** Starts it, once however often it is asked; settled when it answers, or when it is known that it cannot. */
  start(): Promise<void> {
    if (this.stopping) return Promise.resolve();
    this.starting ??= this.run().catch((error: Error) => this.trouble(`${brand.name} could not start the part of it that runs your builds (${error.message}): close ${brand.name} and open it again. ${this.logSaid()}`));
    return this.starting;
  }

  /** Try again, at the person's word, after it could not run. */
  retry(): Promise<void> {
    if (this.said.trouble) {
      this.said = { ...this.said, trouble: null };
      this.quick = 0;
      this.starting = null;
    }
    return this.start();
  }

  private logSaid = () => `What it said is in ${this.at('engine.log')}.`;

  private trouble(said: string): void {
    this.said = { ...this.said, trouble: said };
    this.changed();
  }

  private async run(): Promise<void> {
    if (!this.program || !existsSync(this.program)) return this.trouble(this.missing());
    for (const each of [this.folder, this.at('data'), this.at('settings')]) {
      mkdirSync(each, { recursive: true, mode: 0o700 });
      if (process.platform !== 'win32') chmodSync(each, 0o700);
    }
    for (let tried = 0; ; tried += 1) {
      if (!this.port) this.keep('port', String((this.port = await freePort())));
      const ended = await this.spawned();
      if (this.stopping || ended === null) break;
      // Served already: the program says so itself, having found the folder held, and where.
      const there = ended.said.match(/already running, at http:\/\/127\.0\.0\.1:(\d+)/)?.[1];
      if (there && tried < 5) {
        const keeper = Number(this.read('keeper'));
        if (keeper && keeper !== process.pid && alive(keeper)) return this.trouble(`Another ${brand.name} is running on the same data folder (process ${keeper}): use that one, or close it and open this again.`);
        await this.leftover(Number(there));
        continue;
      }
      // Its port is something else's now: another, kept from here on.
      if (/address|port/i.test(ended.said) && ended.code === 3 && tried < 5) {
        this.port = 0;
        continue;
      }
      throw new Error(ended.said.trim().split('\n').at(-1)?.replace(/^error:\s*/, '') || `it ended with ${ended.code}`);
    }
    if (this.stopping) return;
    this.launcher();
    this.keep('keeper', String(process.pid));
    await this.keyed();
    const meta = (await (await fetch(`${this.where()}/api/meta`, { signal: AbortSignal.timeout(10_000) })).json()) as { version?: unknown };
    this.said = { version: String(meta.version ?? ''), trouble: null };
    this.changed();
  }

  /** One left running by a panel that was killed, ended as its owner; its agents' work is asked for again by the
   *  next start, as after any stop. */
  private async leftover(port: number): Promise<void> {
    const was = this.port;
    this.port = port;
    // The folder is proved by its secret as its owner signs in; and what answers there must say it is this very folder.
    const asked = (await (await fetch(`${this.where()}/api/auth/once/asked`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(10_000) })).json()) as { data?: string };
    if (!asked.data || realpathSync(asked.data) !== realpathSync(this.at('data'))) throw new Error(`what answers at ${this.where()} is not the one of ${this.at('data')}`);
    await this.asOwner((owner) => this.ask(owner, 'POST', '/api/system/stop', {}), false);
    for (const until = Date.now() + STOPS_MS; Date.now() < until && existsSync(this.at('data/serving')); ) await pause(50);
    this.port = was || port;
    // It has the folder a moment longer, putting its files away.
    await pause(200);
  }

  /** One start of the program: null once it says it listens, else how it ended and what it said. What it says goes to
   *  a file and not to a pipe, which would break under it were this process killed; the file is read until it is up. */
  private spawned(): Promise<{ code: number | null; said: string } | null> {
    return new Promise((done, failed) => {
      const began = Date.now();
      const log = openSync(this.at('engine.log'), 'w', 0o600);
      // In a group of its own, so Ctrl+C in the terminal the panel runs in reaches the panel, which ends it in turn.
      const child = spawn(this.program!, ['serve', '--kept', '--data', this.at('data'), '--listen', `127.0.0.1:${this.port}`, '--workspace', 'off'], { cwd: this.folder, env: this.env(), stdio: ['ignore', log, log], detached: process.platform !== 'win32', windowsHide: true });
      closeSync(log);
      this.child = child;
      let up = false;
      const looks = setInterval(() => {
        if (Date.now() - began > STARTS_MS) child.kill('SIGKILL');
        if (!this.read('engine.log').split('\n').some((line) => line.endsWith(` is running at ${this.where()}`))) return;
        up = true;
        clearInterval(looks);
        done(null);
      }, 20);
      const over = () => {
        clearInterval(looks);
        if (this.child === child) this.child = null;
      };
      child.once('error', (error) => (over(), failed(error)));
      child.once('close', (code) => {
        over();
        if (!up) done({ code, said: this.read('engine.log') });
        else if (!this.stopping) this.ended(code, Date.now() - began);
      });
    });
  }

  /** It ended unasked: started again, at once where it asked to be (a project's new id), else after a growing wait. */
  private ended(code: number | null, ran: number): void {
    this.quick = code === AGAIN || ran > 60_000 ? 0 : this.quick + 1;
    if (this.quick >= QUICK) {
      this.trouble(`The part of ${brand.name} that runs your builds stopped ${QUICK} times as it started: close ${brand.name} and open it again. ${this.logSaid()}`);
      return;
    }
    const wait = this.quick ? 250 * 2 ** this.quick : 0;
    this.starting = pause(wait).then(() => {
      this.starting = null;
      return this.start();
    });
  }

  /** The kept key: the one there is while the engine takes it, else a new one. */
  private async keyed(): Promise<void> {
    const kept = this.read('key');
    if (kept && (await this.takes(kept))) this.token = kept;
    else {
      await this.asOwner(async (owner) => {
        const made = await this.ask(owner, 'POST', '/api/credentials', { name: brand.id, scopes: [...KEY_SCOPES] });
        this.token = String(made.token);
        this.keep('key', this.token);
      });
    }
    // The sign-in the program keeps for its first owner as it starts is not left there.
    rmSync(this.session(), { force: true });
    // Keys a panel that was killed could not revoke.
    const left = this.read('unrevoked').split('\n').filter(Boolean);
    if (left.length) await this.asOwner((owner) => this.revoke(owner, left));
  }

  /** Whether the engine takes a key: refused by it only where it says so. No answer says nothing of the key (a request
   *  sent down a connection to the one before it, on the same port, fails once), and is asked again. */
  private async takes(key: string): Promise<boolean> {
    for (let tried = 0; ; tried += 1) {
      try {
        const answer = await fetch(`${this.where()}/api/me`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10_000) });
        if (answer.ok) return true;
        if (answer.status === 401 || answer.status === 403) return false;
      } catch (error) {
        if (tried >= 50) throw error;
      }
      if (tried >= 50) throw new Error('it does not say whether it takes the key it gave');
      await pause(100);
    }
  }

  private session = () => join(this.at('settings'), 'mythwright', 'session.json');

  /** Signed in as the engine's owner, by reading its data folder, for as long as `work` takes and no longer. */
  private async asOwner<T>(work: (owner: string) => Promise<T>, out = true): Promise<T> {
    const { program, env: own } = this.command();
    await new Promise<void>((done, failed) => {
      execFile(program, ['login', '--here', '--data', this.at('data'), '--url', this.where()], { env: own, timeout: 30_000, windowsHide: true }, (error, _, said) => (error ? failed(new Error(String(said || error.message).trim().replace(/^error:\s*/, ''))) : done()));
    });
    const owner = String((JSON.parse(readFileSync(this.session(), 'utf8')) as { token?: string }).token ?? '');
    rmSync(this.session(), { force: true });
    try {
      return await work(owner);
    } finally {
      if (out) await this.ask(owner, 'POST', '/api/auth/logout', {}).catch(() => undefined);
    }
  }

  /** One request as the owner, tried again while the engine is starting again (a project's new id has it do so). */
  private async ask(owner: string, method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
    for (let tried = 0; ; tried += 1) {
      let answer: Response;
      try {
        answer = await fetch(`${this.where()}${path}`, { method, headers: { authorization: `Bearer ${owner}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
      } catch (error) {
        if (tried >= 100) throw error;
        await pause(100);
        continue;
      }
      const said = (await answer.json().catch(() => ({}))) as { error?: { message?: string } } & Record<string, unknown>;
      if (!answer.ok && answer.status !== 404) throw this.refusal(`Mythwright said: ${said.error?.message ?? answer.status}`);
      return said;
    }
  }

  /** Keys taken away, what they started left running; one that could not be is written down (its id, never the key). */
  private async revoke(owner: string, ids: readonly string[]): Promise<void> {
    for (const id of ids) {
      await this.ask(owner, 'DELETE', `/api/credentials/${encodeURIComponent(id)}?leave=true`);
      const left = this.read('unrevoked').split('\n').filter((one) => one && one !== id);
      if (left.length) this.keep('unrevoked', left.join('\n'));
      else rmSync(this.at('unrevoked'), { force: true });
    }
  }

  /**
   * One act of the person's that takes more than the kept key holds, done with a key of just `scopes`: made now, given
   * to `work` alone, revoked as it ends however it ends. One at a time. Only what answers a press in the panel calls
   * this, never a route of the agent's.
   */
  raised<T>(scopes: readonly string[], work: (way: Way) => Promise<T>): Promise<T> {
    const act = this.raising.then(async () => {
      await this.reach();
      return this.asOwner(async (owner) => {
        const made = await this.ask(owner, 'POST', '/api/credentials', { name: `${brand.id}-once`, scopes: [...scopes] });
        const id = String(made.id);
        this.keep('unrevoked', [...this.read('unrevoked').split('\n').filter(Boolean), id].join('\n'));
        try {
          return await work({ own: true, where: this.where, reach: async () => ({ url: this.where(), token: String(made.token) }), command: () => this.command(), mw: this.mw });
        } finally {
          await this.revoke(owner, [id]).catch(() => undefined);
        }
      });
    });
    this.raising = act.catch(() => undefined);
    return act;
  }

  /** Ends it, and waits for its end. */
  async stop(): Promise<void> {
    this.stopping = true;
    await this.raising;
    const child = this.child;
    if (!child) return;
    const over = new Promise<void>((done) => child.once('close', () => done()));
    child.kill('SIGTERM');
    const late = setTimeout(() => child.kill('SIGKILL'), STOPS_MS);
    await over;
    clearTimeout(late);
    rmSync(this.at('keeper'), { force: true });
  }
}

/** How the program ends where a step of its own asked it to come back (its `--kept`). */
const AGAIN = 4;
