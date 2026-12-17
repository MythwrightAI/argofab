// What the panel knows: the server's state, read once as the page opens and then followed as events (the page never
// polls), and the few things the person sends.

import { useLayoutEffect, useReducer } from 'preact/hooks';
import type { Told } from '../server/serve.ts';

export type { Told };

export interface Meta {
  name: string;
  id: string;
  cli: string;
  url: string;
  data: string;
  /** The commit the server runs, and the moon glass it was checked with (Help and settings' About). */
  commit?: string;
  /** The version of a package made with one (release.toml); empty from a checkout. */
  version?: string;
  moonglass?: string;
  /** How long what was sent may sit unread before the nudge, in milliseconds. */
  nudgeAfter?: number;
  workingFor?: number;
}

// The page's credential (decision 0036): its key, sent with everything it asks beside the cookie, and the two values an
// address the browser fetches by itself says instead (`by`). Kept in the page's own storage, which is its own by its
// port, as a cookie is not.
const KEY = 'page-key';
const SHOWS = 'page-shows';
const FRAMES = 'page-frames';

function stored(name: string): string {
  try {
    return localStorage.getItem(name) ?? '';
  } catch {
    return '';
  }
}

/** The page's key, as a header of what it asks. */
export function pageKey(): Record<string, string> {
  const key = stored(KEY);
  return key ? { 'x-page-key': key } : {};
}

/** An address the browser fetches by itself (the stream, a figure; a frame, `frames`), with what it says beside the cookie. */
export function shown(path: string, kind: 'shows' | 'frames' = 'shows'): string {
  const by = stored(kind === 'shows' ? SHOWS : FRAMES);
  return by ? `${path}${path.includes('?') ? '&' : '?'}by=${encodeURIComponent(by)}` : path;
}

/** Reads something of the server as this page; the server's sentence where it refused. */
export async function get<T = Record<string, unknown>>(path: string): Promise<T> {
  const response = await fetch(path, { headers: pageKey() });
  const answer = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(answer.error ?? `The server answered ${response.status}.`);
  return answer;
}

/**
 * Signs this page in with the link it was opened by (`#open=`, taken out of the address at once), where it was; then
 * asks whether it is signed in. Null where it is; else the server's sentence, which names the command for a link.
 */
export async function signIn(): Promise<string | null> {
  const code = new URLSearchParams(location.hash.slice(1)).get('open');
  let refused: string | null = null;
  if (code) {
    history.replaceState(null, '', location.pathname + location.search);
    const response = await fetch('/api/open', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
    const given = (await response.json().catch(() => ({}))) as { key?: string; shows?: string; frames?: string; error?: string };
    if (response.ok && given.key && given.shows && given.frames) {
      try {
        localStorage.setItem(KEY, given.key);
        localStorage.setItem(SHOWS, given.shows);
        localStorage.setItem(FRAMES, given.frames);
      } catch {
        return 'This browser would not keep what signs the panel in (its storage is refused for this page).';
      }
    } else refused = given.error ?? `The link was refused (${response.status}).`;
  }
  const response = await fetch('/api/meta', { headers: pageKey() });
  if (response.status !== 401) return null;
  // A link that failed says why, unless the page was signed in already, which the link changes nothing of.
  return refused ?? ((await response.json().catch(() => ({}))) as { error?: string }).error ?? 'This browser is not signed in to the panel.';
}

type Heard = () => void;
const heard = new Set<Heard>();
let told: Told | null = null;
let lost = false;

export function now(): Told | null {
  return told;
}

/** The server stopped answering; the page follows again by itself when it is back. */
export function isLost(): boolean {
  return lost;
}

export function listen(one: Heard): () => void {
  heard.add(one);
  return () => heard.delete(one);
}

const tell = () => heard.forEach((one) => one());

/** Follows the server's events: the whole state each time anything changes. */
export function follow(): void {
  const events = new EventSource(shown('/api/events'));
  events.addEventListener('state', (event) => {
    told = JSON.parse((event as MessageEvent<string>).data) as Told;
    lost = false;
    renewed(told.build);
    tell();
  });
  events.addEventListener('error', () => {
    lost = true;
    tell();
    // The browser tries again by itself while the connection is only broken; once it gives up (the server answered
    // wrongly while starting again), follow anew, so a restart never leaves the page behind.
    // A page signed out (its key let go) is drawn again as one, which says how to sign in.
    if (events.readyState === EventSource.CLOSED)
      window.setTimeout(() => {
        void fetch('/api/meta', { headers: pageKey() }).then(
          (answer) => (answer.status === 401 ? location.reload() : follow()),
          () => follow(),
        );
      }, 1500);
  });
}

// The build this page is. When the server serves another (it was rebuilt and started again), the page reloads itself
// so it never runs older code than the server, unless something is being typed: then it says so and waits.
let mine: string | null = null;
let stale = false;
function renewed(build: string | undefined): void {
  if (!build) return;
  mine ??= build;
  if (build === mine) return;
  const at = document.activeElement;
  const typing = at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement ? at.value.trim() !== '' : false;
  if (!typing) location.reload();
  else stale = true;
}

/** A newer page is served and this one waits to reload until nothing is being typed. */
export function isStale(): boolean {
  return stale;
}

/** The id the panel's messages to the pages it frames are in (moon glass's word, decision 0040), once main has read it. */
let word = '';
export const hostWord = (): string => word;
export const setHostWord = (id: string): void => void (word = id);

export async function meta(): Promise<Meta> {
  return get<Meta>('/api/meta');
}

/** Sends something as the person; the server's sentence where it refused. */
export async function send<T = Record<string, unknown>>(path: string, body: unknown = {}): Promise<T> {
  const response = await fetch(path, { method: 'POST', headers: { ...pageKey(), 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const answer = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(answer.error ?? `The server answered ${response.status}.`);
  return answer;
}

/**
 * Draws a component again whenever `listen` says something changed, as moon glass's `useHeard` does, but listening as
 * it is laid out and catching up on a change made between its drawing and then: the server's first state often
 * arrives in that gap, and a component that missed it showed nothing until the next.
 */
export function useFollowing(listen: (heard: () => void) => () => void, read: () => unknown): void {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const drawn = read();
  useLayoutEffect(() => {
    const unlisten = listen(() => again(0));
    if (read() !== drawn) again(0);
    return unlisten;
  }, []);
}

/** The server's state, drawn again as it changes. */
export function useTold(): Told | null {
  useFollowing(listen, now);
  return told;
}

/** Attaches a file to the open interview: sent as it is, kept in its folder; its id, to name with what it came with. */
export async function upload(file: File): Promise<string> {
  const query = new URLSearchParams({ name: file.name || 'file', type: file.type || '' });
  const response = await fetch(`/api/files?${query}`, { method: 'POST', headers: { ...pageKey(), 'content-type': 'application/octet-stream' }, body: file });
  const answer = (await response.json().catch(() => ({}))) as { file?: { id: string }; error?: string };
  if (!response.ok || !answer.file) throw new Error(answer.error ?? `${file.name} could not be attached (${response.status}).`);
  return answer.file.id;
}
