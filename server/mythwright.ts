// A small client for Mythwright's HTTP API and its event stream, as the person who runs this server. Mythwright is
// reached the way its own command line reaches it (its `commanded` client): the address said for the wizard
// (`ARGOFAB_MW_URL`, or `factory_url` in the data folder's settings), else `MW_URL`, else the address the person's
// saved session is with, else 127.0.0.1:7700; the credential is `MW_TOKEN_FILE`'s file, else `MW_TOKEN`, else the
// person's saved session (`<config>/mythwright/session.json`, the file `mw login` and the first `mw up` keep), only
// where that session is with the same address. A credential is read when a request is sent, never printed, copied or
// kept here, and never made: where there is none, the person is told how to sign in.

import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { brand } from '../shared/brand.ts';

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

/** Mythwright's own settings folder for this user: where its saved session is. */
export function mythwrightConfig(): string {
  const base = process.env.XDG_CONFIG_HOME || process.env.APPDATA || join(process.env.HOME || process.env.USERPROFILE || homedir(), '.config');
  return join(base, 'mythwright');
}

const DEFAULT_URL = 'http://127.0.0.1:7700';
const trim = (url: string) => url.replace(/\/+$/, '');

/** Where Mythwright is, and as whom; the credential is read each time, so a new sign-in holds at once. */
export interface Reached {
  url: string;
  token: string | null;
  /** Where the credential came from, for a sentence (never the credential). */
  from: string;
}

export function reach(said: string): Reached {
  const session = (() => {
    try {
      const path = join(mythwrightConfig(), 'session.json');
      return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { url?: string; token?: string }) : {};
    } catch {
      return {};
    }
  })();
  const url = trim(said || process.env.MW_URL || session.url || DEFAULT_URL);
  const file = process.env.MW_TOKEN_FILE;
  if (file) {
    try {
      return { url, token: readFileSync(file, 'utf8').trim(), from: 'the file MW_TOKEN_FILE names' };
    } catch {
      throw new MythwrightRefused(`The credential MW_TOKEN_FILE names cannot be read; nothing else is used in its place.`);
    }
  }
  if (process.env.MW_TOKEN) return { url, token: process.env.MW_TOKEN, from: 'MW_TOKEN' };
  const kept = session.url && trim(session.url) === url && session.token;
  return kept ? { url, token: session.token!, from: 'your Mythwright sign-in' } : { url, token: null, from: '' };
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
    if (!token) throw new MythwrightRefused(`${brand.name} is not signed in to the Mythwright factory at ${url}: sign in there (mw login, or mw up for the factory you start), and it uses that sign-in.`, 401, 'unauthenticated');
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
      if (response.status === 401) throw new MythwrightRefused(`The Mythwright factory at ${url} does not take ${brand.name}'s sign-in (${error.message ?? 'unauthenticated'}): sign in again there (mw login).`, 401, 'unauthenticated');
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
