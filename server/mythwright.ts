// A small client for Mythwright's HTTP API and its event stream, with the panel's own key (Mythwright is the only
// authority, its decision 0043; the owner, 2026-12-13). The factory is the address said for the wizard
// (`ARGOFAB_MW_URL`, or `factory_url` in the data folder's settings), else `MW_URL`, else 127.0.0.1:7700. The
// credential is `MW_TOKEN_FILE`'s file, else `MW_TOKEN`, else the key granted once for that address
// (`<its own settings>/mythwright/<address>.key`, which `grant` asks Mythwright for, with only the scopes in
// `KEY_SCOPES`). The person's own Mythwright session is never read: what the panel does in the factory is done with its
// key, named in Mythwright's record as the key, and revoked there. A credential is read when a request is sent, never
// printed or copied.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { brand, CLI, configDir } from '../shared/brand.ts';

/** What Mythwright refused, or why it could not be reached, as a sentence. */
export class MythwrightRefused extends Error {
  readonly status: number;
  readonly kind: string;
  constructor(message: string, status = 0, kind = '') {
    super(message);
    this.status = status;
    this.kind = kind;
  }
}

/** Mythwright's own settings folder for this user: where `mw agent join` keeps an agent's credential (the agent's,
 *  read by the agent's command line; never the person's session). */
export function mythwrightConfig(): string {
  const base = process.env.XDG_CONFIG_HOME || process.env.APPDATA || join(process.env.HOME || process.env.USERPROFILE || homedir(), '.config');
  return join(base, 'mythwright');
}

export const DEFAULT_URL = 'http://127.0.0.1:7700';
export const trim = (url: string) => url.replace(/\/+$/, '');

/**
 * What the panel's key may do, and nothing more (no `admin`, `shell`, secrets, devices, settings or `blueprints:run`).
 * Found by asking a real factory until nothing was refused (2026-12-13): a project made with its board, docs and fleet,
 * the interview's channel, pages and tables, the plan's cards, the interviewer's template and slot. A fleet's agents
 * hold `projects`, `channels`, `board`, `records` and `search`, and nobody gives what they do not hold, so the key holds
 * those areas whole; and each blueprint a project's setup applies is named (`run:<name>`), never every blueprint.
 */
export const KEY_SCOPES = [
  'projects',
  'channels',
  'board',
  'records',
  'search',
  'inbox',
  'columns',
  'agents:read',
  'agents:write',
  'blueprints:read',
  'fleet:read',
  'emit:fleet.arranged',
  ...['project', 'agent', 'board', 'docs', 'fleet', 'cards', 'told', 'chain', 'arrangement', 'role', 'agent-reactions', 'pool', 'working', 'reviewing', 'table'].map((name) => `run:std/${name}`),
] as const;

/** Where the panel's key for a factory is kept: its own settings folder, one file an address. */
export function keyFile(url: string): string {
  return join(configDir(), 'mythwright', `${trim(url).toLowerCase().replace('://', '-').replace(/[^a-z0-9.]/g, '-')}.key`);
}

/** How the person grants the key, as a command to paste. */
export function grantSaid(url: string): string {
  return `${CLI} grant${trim(url) === DEFAULT_URL ? '' : ` --url ${trim(url)}`}`;
}

/** Said where no key is held for the factory: how to grant one. */
export function noKey(url: string): MythwrightRefused {
  return new MythwrightRefused(`${brand.name} holds no key for the Mythwright factory at ${url}: grant it one, once, in a terminal (${grantSaid(url)}). Mythwright keeps it as the key ${brand.id}, holding only what ${brand.name} needs; mw keys lists it, and mw key revoke takes it away.`, 401, 'unauthenticated');
}

/** Where Mythwright is, and with what; the credential is read each time, so a key granted again holds at once. */
export interface Reached {
  url: string;
  token: string | null;
  /** Where the credential came from, for a sentence (never the credential). */
  from: string;
}

export function reach(said: string): Reached {
  const url = trim(said || process.env.MW_URL || DEFAULT_URL);
  const named = process.env.MW_TOKEN_FILE;
  if (named) {
    try {
      return { url, token: readFileSync(named, 'utf8').trim(), from: 'the file MW_TOKEN_FILE names' };
    } catch {
      throw new MythwrightRefused(`The credential MW_TOKEN_FILE names cannot be read; nothing else is used in its place.`);
    }
  }
  if (process.env.MW_TOKEN) return { url, token: process.env.MW_TOKEN, from: 'MW_TOKEN' };
  const file = keyFile(url);
  if (!existsSync(file)) return { url, token: null, from: '' };
  // A key others on this machine may read is anybody's: refused until it is the person's alone (not held on Windows,
  // where a file's mode says nothing of who reads it).
  if (process.platform !== 'win32' && (statSync(file).mode & 0o077) !== 0) throw new MythwrightRefused(`${brand.name}'s key for ${url}, ${file}, may be read by others on this machine: make it yours alone (chmod 600 ${file}), or grant a new one (${grantSaid(url)}).`, 401, 'unauthenticated');
  return { url, token: readFileSync(file, 'utf8').trim(), from: `${brand.name}'s key` };
}

export interface ApiOptions {
  /** The address said for the wizard, or empty. */
  url: () => string;
  /** Where that is set, for the sentence that says how to point at another factory. */
  settingsFile: string;
}

/** A frame of the event stream: an event, or that events were missed (`behind`). */
export interface Heard {
  topic: string;
  data: Record<string, unknown>;
}

export class Api {
  private options: ApiOptions;

  constructor(options: ApiOptions) {
    this.options = options;
  }

  /** The factory's address as it is asked. */
  where(): string {
    return reach(this.options.url()).url;
  }

  private unreachable(url: string, why: string): MythwrightRefused {
    return new MythwrightRefused(`No Mythwright factory answers at ${url} (${why}). From the plan on, the build is made with Mythwright: start it (mw up), or point at the one to use with factory_url in ${this.options.settingsFile}.`);
  }

  /** One request of the API; what it answered, or a sentence saying why not. */
  async call(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, body?: unknown, bytes?: { data: Buffer; type: string }): Promise<any> {
    const { url, token } = reach(this.options.url());
    if (!token) throw noKey(url);
    let response: Response;
    try {
      response = await fetch(url + path, {
        method,
        headers: { authorization: `Bearer ${token}`, ...(bytes ? { 'content-type': bytes.type } : body === undefined ? {} : { 'content-type': 'application/json' }) },
        body: bytes ? new Uint8Array(bytes.data) : body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      throw this.unreachable(url, (error as Error).cause instanceof Error ? ((error as Error).cause as Error).message : (error as Error).message);
    }
    const text = await response.text();
    let said: any = {};
    try {
      said = text ? JSON.parse(text) : {};
    } catch {
      said = { text };
    }
    if (!response.ok) {
      const error = said?.error ?? {};
      if (response.status === 401) throw new MythwrightRefused(`The Mythwright factory at ${url} no longer takes ${brand.name}'s key (${error.message ?? 'unauthenticated'}): it was revoked, or this is another factory. Grant it a new one (${grantSaid(url)}).`, 401, 'unauthenticated');
      throw new MythwrightRefused(`Mythwright said: ${error.message ?? `${response.status} ${response.statusText}`}`, response.status, String(error.kind ?? ''));
    }
    return said;
  }

  get = (path: string) => this.call('GET', path);
  post = (path: string, body: unknown = {}) => this.call('POST', path, body);
  patch = (path: string, body: unknown) => this.call('PATCH', path, body);
  put = (path: string, body: unknown) => this.call('PUT', path, body);
  delete = (path: string) => this.call('DELETE', path);
  /** A file read back as it is (an attachment's bytes). */
  async bytes(path: string): Promise<Buffer> {
    const { url, token } = reach(this.options.url());
    const response = await fetch(url + path, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(60_000) }).catch((error: Error) => {
      throw this.unreachable(url, error.message);
    });
    if (!response.ok) throw new MythwrightRefused(`Mythwright said: ${response.status} ${response.statusText} for ${path}`, response.status);
    return Buffer.from(await response.arrayBuffer());
  }
  /** A file sent as it is (an attachment), its type said. */
  send = (path: string, data: Buffer, type: string) => this.call('POST', path, undefined, { data, type: type || 'application/octet-stream' });

  /**
   * Follows the event stream for `topics`: `heard` for each event, `connected` each time the stream is open (the first
   * time, and again after the factory was gone, as it is while it starts again to carry a project's new id: what was
   * shown is read again then), and `behind` where Mythwright says events were missed. It goes on from where it was
   * (`since`) when the stream ends, a moment later, until stopped. Returns what stops it.
   */
  follow(topics: string, handlers: { heard: (event: Heard) => void; connected: () => void; behind: () => void }): () => void {
    let stopped = false;
    let since = '';
    let controller: AbortController | null = null;
    let wait: ReturnType<typeof setTimeout> | null = null;
    const run = async () => {
      while (!stopped) {
        controller = new AbortController();
        try {
          const { url, token } = reach(this.options.url());
          if (!token) throw new Error('no sign-in');
          const query = `topics=${encodeURIComponent(topics)}${since ? `&since=${encodeURIComponent(since)}` : ''}`;
          const response = await fetch(`${url}/api/events?${query}`, { headers: { authorization: `Bearer ${token}`, accept: 'text/event-stream' }, signal: controller.signal });
          if (!response.ok || !response.body) throw new Error(`${response.status}`);
          handlers.connected();
          let kept = '';
          for await (const part of response.body) {
            kept += Buffer.from(part).toString('utf8');
            let end: number;
            while ((end = kept.indexOf('\n\n')) >= 0) {
              const frame = kept.slice(0, end);
              kept = kept.slice(end + 2);
              let event = '';
              let data = '';
              for (const line of frame.split('\n')) {
                if (line.startsWith('id:')) since = line.slice(3).trim();
                else if (line.startsWith('event:')) event = line.slice(6).trim();
                else if (line.startsWith('data:')) data += line.slice(5).trim();
              }
              if (event === 'behind') handlers.behind();
              else if (data) {
                try {
                  const parsed = JSON.parse(data) as Heard;
                  handlers.heard({ topic: String(parsed.topic ?? ''), data: (parsed.data ?? {}) as Record<string, unknown> });
                } catch {
                  // a frame that is not an event: nothing to follow in it
                }
              }
            }
          }
        } catch {
          // the stream ended or could not be opened: opened again below
        }
        if (stopped) return;
        // The stream ended (the factory stopped, or is starting again); it is opened again from where it was. Nothing
        // tells when the factory is back, so it is tried again a moment later, as Mythwright's guide says to.
        await new Promise<void>((done) => (wait = setTimeout(done, 1_000)));
      }
    };
    void run();
    return () => {
      stopped = true;
      if (wait) clearTimeout(wait);
      controller?.abort();
    };
  }
}
