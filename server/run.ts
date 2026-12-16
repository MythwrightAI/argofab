// ▶ Run (argofab-44, decision 0043): a version of the prototype as an application of its own. It is written out as a
// folder of the session's, named after the project and the version (one page, held to the prototype's policy in its own
// head, so it fetches nothing even opened by hand), and started in moon glass's window as a program of its own, its id
// and title the project's. The window shows it from this server at an address of its own: moon glass's window serves a
// folder only to pages whose scripts are files of it, and a prototype is one page with its scripts in it. That address
// opens that one version and nothing else, as a page of no origin: it can reach neither the panel nor its API. What the
// window is shown is a page of ours around it, at localhost and never at the panel's own address (policies.ts, decision
// 0047), so it cannot send its own frame elsewhere.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brand } from '../shared/brand.ts';
import { titleOf } from '../shared/session.ts';
import type { Session } from './store.ts';
import { writeWhole } from './files.ts';
import { ENGINE_POLICY, locked } from './policies.ts';

/** What the page's own head says of its policy: the server's, less what only a header can say. */
const HEAD_POLICY = ENGINE_POLICY.split('; ')
  .filter((one) => !/^(frame-ancestors|sandbox)\b/.test(one))
  .join('; ');

/** A name as a folder's and a window id's word: small letters, digits and dashes. */
export function slugOf(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .replace(/-+$/, '') || 'prototype'
  );
}

/** What the window's title and the page say it is: the project's name, and that it is a prototype. */
export function runTitle(name: string, version: number): string {
  return `${name}, prototype v${version}`;
}

/** The window's own id: the panel's, the project's and the version's, within the 64 the window takes. */
export function runId(name: string, version: number): string {
  const tail = `-v${version}`;
  return `${brand.id}-${slugOf(name)}`.slice(0, 64 - tail.length).replace(/-+$/, '') + tail;
}

const escaped = (text: string) => text.replace(/[&<>"]/g, (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[one]!);

/** The page as it is written into the folder: the prototype with its policy and title first in its head. */
export function runPage(html: string, title: string): string {
  const said = `<meta http-equiv="Content-Security-Policy" content="${HEAD_POLICY}"><meta name="referrer" content="no-referrer">`;
  const named = `<title>${escaped(title)}</title>`;
  // The page's own title goes, from its head alone: an SVG's in its body keeps its own.
  const close = html.search(/<\/head>/i);
  const untitled = close < 0 ? html : html.slice(0, close).replace(/<title>[\s\S]*?<\/title>/gi, '') + html.slice(close);
  // `<head>` itself, never `<header>`.
  const head = untitled.match(/<head(\s[^>]*)?>/i);
  if (head) return untitled.replace(head[0], `${head[0]}${said}${named}`);
  const doc = untitled.match(/<html(\s[^>]*)?>/i);
  if (doc) return untitled.replace(doc[0], `${doc[0]}<head>${said}${named}</head>`);
  return `<!doctype html><html><head>${said}${named}</head><body>${untitled}</body></html>`;
}

/** The largest icon a page may give its window, in bytes and on a side. */
const MOST_ICON = 64 * 1024;
const MOST_SIDE = 512;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * The icon the page's head carries (`<link rel="icon" href="data:image/png;base64,…">`), taken by what its own bytes say:
 * a whole PNG, its header first and its end last, no larger than that. Null where there is none, or it is anything else.
 */
export function iconOf(html: string): Buffer | null {
  const head = html.slice(0, Math.max(0, html.search(/<\/head>|<body[\s>]/i)));
  for (const [link] of head.matchAll(/<link\s[^>]*>/gi)) {
    if (!/\srel\s*=\s*["']?(?:shortcut )?icon["'\s>]/i.test(link)) continue;
    const said = link.match(/\shref\s*=\s*["']?data:image\/png;base64,([A-Za-z0-9+/]+={0,2})["'\s>]/i)?.[1];
    if (!said || said.length > MOST_ICON * 1.4) continue;
    const bytes = Buffer.from(said, 'base64');
    if (bytes.length > MOST_ICON || bytes.length < 57 || !bytes.subarray(0, 8).equals(PNG) || bytes.readUInt32BE(8) !== 13 || bytes.toString('latin1', 12, 16) !== 'IHDR' || bytes.toString('latin1', bytes.length - 8, bytes.length - 4) !== 'IEND') continue;
    const sides = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
    if (sides.every((one) => one > 0 && one <= MOST_SIDE)) return bytes;
  }
  return null;
}

/** A run written out: its folder, its page, the window's id and title, and the secret of its address. */
export interface Written {
  folder: string;
  page: string;
  id: string;
  title: string;
  secret: string;
  /** The page's own icon, as a file; none where it carries none, and the panel's is the window's. */
  icon: string | null;
}

/**
 * Writes a version out as its own folder, `<session>/run/<project>-v<N>/index.html`, again where it was run before
 * (a version never changes, so the run is the same). Its address's secret is kept beside it in `run/keys/`, one a
 * version, and kept across runs, so a window of it still open goes on showing it.
 */
export function writeRun(sessionFolder: string, session: Session, version: number, html: string): Written {
  const name = titleOf(session.state);
  const title = runTitle(name, version);
  const folder = join(sessionFolder, 'run', `${slugOf(name)}-v${version}`);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const page = join(folder, 'index.html');
  writeWhole(page, locked(runPage(html, title)));
  const keys = join(sessionFolder, 'run', 'keys');
  mkdirSync(keys, { recursive: true, mode: 0o700 });
  const kept = join(keys, String(version));
  const secret = existsSync(kept) ? readFileSync(kept, 'utf8').trim() : randomBytes(24).toString('base64url');
  if (!existsSync(kept)) writeWhole(kept, `${secret}\n`);
  const own = iconOf(html);
  const icon = own && join(folder, 'icon.png');
  if (icon) writeWhole(icon, own);
  return { folder, page, id: runId(name, version), title, secret, icon };
}

/** What opens the page inside the window's: it is shown, and says nothing of the secret the window itself was given, which
 *  the page inside can never read. */
export const framedSecret = (secret: string) => createHash('sha256').update(`the page inside:${secret}`).digest('base64url');

/** Whether `secret` opens the run of `version` of the session in `sessionFolder`, or the page inside it. */
export function opensRun(sessionFolder: string, version: number, secret: string, inside = false): boolean {
  const kept = join(sessionFolder, 'run', 'keys', String(version));
  if (!/^[0-9]+$/.test(String(version)) || !existsSync(kept)) return false;
  const own = readFileSync(kept, 'utf8').trim();
  const want = Buffer.from(inside ? framedSecret(own) : own);
  const got = Buffer.from(secret);
  return want.length === got.length && timingSafeEqual(want, got);
}
