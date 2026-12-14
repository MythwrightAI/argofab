// The panel's own credential (decision 0036), as Mythwright's `mw open` signs a browser in. The panel holds a key of
// the factory's (0035), so a server that answered any local process sending the right Host and no Origin would lend it
// that key. So the person's routes answer only a page signed in here:
//
// - **A link**, made in a terminal (`argofab open`, and as `serve` starts), works once and for two minutes. Whoever can
//   write the panel's data folder may make one: the link's hash is a file there, and the server takes it away as it is
//   used. Its code rides in the address's fragment, which the browser never sends, and the page trades it for:
// - **a cookie**, HttpOnly and SameSite=Strict, named after the port. A browser sends a cookie of 127.0.0.1 to every
//   port of it, so the cookie alone opens nothing:
// - **a page key**, kept in the page's own storage (a page's own by its port, which a cookie is not) and sent with every
//   request as `x-page-key`. What the browser fetches by itself (the stream of events, a picture, a frame) cannot carry
//   a header, so its address says `by`, a value given with the key and not the key: `shows` for the stream, an
//   attached file and a figure; `frames` for a prototype and a question's visual, which run what the agent wrote and
//   can read their own address, and so are given a value that opens nothing but other frames.
//
// Only hashes are kept: `<data>/panel/links/<hash>` and `<data>/panel/signed.json`, readable by the person alone.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { writeWhole } from './files.ts';

export const LINK_LASTS_MS = 2 * 60 * 1000;
const SIGNED_LASTS_DAYS = 30;
/** The header a page of the panel's sends its key in. */
export const PAGE_KEY = 'x-page-key';
/** What a request the browser makes by itself says in its address beside the cookie. */
export const BY = 'by';

/** How a request says who it is: its page key in a header, or one of the two values `by` may carry. */
export type Carried = 'key' | 'shows' | 'frames';

const hash = (secret: string) => createHash('sha256').update(secret).digest('hex');

function same(secret: string, kept: string): boolean {
  const want = Buffer.from(kept, 'hex');
  const got = Buffer.from(hash(secret), 'hex');
  return want.length === got.length && timingSafeEqual(want, got);
}

const secret = () => randomBytes(32).toString('base64url');

/** The panel's own folder of what signs a page in, made readable by the person alone. */
function panelDir(data: string, ...under: string[]): string {
  const dir = join(data, 'panel', ...under);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

/** The cookie of the panel served on `port`: one a port, so two panels on this machine never replace each other's. */
export function cookieName(id: string, port: number): string {
  return `${id}-${port}`;
}

/** The value of the cookie `name` among those a browser sent, or none. */
export function cookieOf(header: string | undefined, name: string): string | undefined {
  for (const pair of (header ?? '').split(';')) {
    const at = pair.indexOf('=');
    if (at > 0 && pair.slice(0, at).trim() === name) return pair.slice(at + 1).trim();
  }
  return undefined;
}

/**
 * A new link that signs a browser in to the panel on `port` once, within two minutes: its address, said once here
 * and kept nowhere but as a hash. Links gone stale are cleared as one is made.
 */
export function makeLink(data: string, port: number, now: Date = new Date()): string {
  const dir = panelDir(data, 'links');
  for (const name of readdirSync(dir)) {
    try {
      if (new Date(readFileSync(join(dir, name), 'utf8').trim()) <= now) rmSync(join(dir, name), { force: true });
    } catch {
      // taken by the server as it was read
    }
  }
  const code = secret();
  writeWhole(join(dir, hash(code)), `${new Date(now.getTime() + LINK_LASTS_MS).toISOString()}\n`);
  return `http://127.0.0.1:${port}/#open=${code}`;
}

interface Kept {
  cookie: string;
  key: string;
  shows: string;
  frames: string;
  made: string;
}

/** What a page is given as it signs in: the cookie's value, its key and the two values `by` may say. */
export interface Signed {
  cookie: string;
  key: string;
  shows: string;
  frames: string;
}

export class SignIns {
  private file: string;
  private dir: string;
  private now: () => Date;

  constructor(data: string, now: () => Date = () => new Date()) {
    this.dir = data;
    this.file = join(data, 'panel', 'signed.json');
    this.now = now;
  }

  private kept(): Kept[] {
    if (!existsSync(this.file)) return [];
    try {
      const all = JSON.parse(readFileSync(this.file, 'utf8')) as Kept[];
      const oldest = this.now().getTime() - SIGNED_LASTS_DAYS * 24 * 3600 * 1000;
      return all.filter((one) => new Date(one.made).getTime() > oldest);
    } catch {
      return [];
    }
  }

  private keep(all: Kept[]): void {
    panelDir(this.dir);
    writeWhole(this.file, `${JSON.stringify(all)}\n`);
  }

  /** Trades a link's code for a page's credential, once; null for every kind of wrong code alike. */
  open(code: string): Signed | null {
    if (!/^[A-Za-z0-9_-]{20,100}$/.test(code)) return null;
    const path = join(this.dir, 'panel', 'links', hash(code));
    let expires: Date;
    try {
      expires = new Date(readFileSync(path, 'utf8').trim());
      // Taken away before it is honoured: of two pages that race with one link, only one is let in.
      rmSync(path);
    } catch {
      return null;
    }
    if (!(expires > this.now())) return null;
    const signed = { cookie: secret(), key: secret(), shows: secret(), frames: secret() };
    this.keep([...this.kept(), { cookie: hash(signed.cookie), key: hash(signed.key), shows: hash(signed.shows), frames: hash(signed.frames), made: this.now().toISOString() }]);
    return signed;
  }

  /** Whether a request with this cookie, carrying `said` as `how`, is a page signed in here. */
  holds(cookie: string | undefined, said: string | undefined, how: Carried): boolean {
    if (!cookie || !said) return false;
    return this.kept().some((one) => same(cookie, one.cookie) && same(said, one[how]));
  }

  /** Signs the page with this cookie out: its cookie and key open nothing from now on. */
  out(cookie: string | undefined): void {
    if (!cookie) return;
    const all = this.kept();
    const left = all.filter((one) => !same(cookie, one.cookie));
    if (left.length !== all.length) this.keep(left);
  }

  /** How long a cookie lasts, in seconds. */
  static lasts(): number {
    return SIGNED_LASTS_DAYS * 24 * 3600;
  }
}
