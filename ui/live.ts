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
  moonglass?: string;
  /** How long what was sent may sit unread before the nudge, in milliseconds. */
  nudgeAfter?: number;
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
  const events = new EventSource('/api/events');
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
    if (events.readyState === EventSource.CLOSED) window.setTimeout(follow, 1500);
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

export async function meta(): Promise<Meta> {
  return (await fetch('/api/meta')).json() as Promise<Meta>;
}

/** Sends something as the person; the server's sentence where it refused. */
export async function send<T = Record<string, unknown>>(path: string, body: unknown = {}): Promise<T> {
  const response = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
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
  const response = await fetch(`/api/files?${query}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file });
  const answer = (await response.json().catch(() => ({}))) as { file?: { id: string }; error?: string };
  if (!response.ok || !answer.file) throw new Error(answer.error ?? `${file.name} could not be attached (${response.status}).`);
  return answer.file.id;
}
