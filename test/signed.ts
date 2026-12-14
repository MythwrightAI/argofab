// The person signed in to a panel the checks started, as a browser is: a link made as `argofab open` makes one, traded
// once at /api/open for the cookie and the page key. What it gives is `fetch` with both sent to that panel (and to
// nothing else: a stand-in factory, or the agent's own door, is asked as it was), and what the page was given.

import { makeLink, PAGE_KEY } from '../server/signin.ts';

export type SignedFetch = typeof fetch & { cookie: string; key: string; shows: string; frames: string };

/** The code of a new link to the panel at `url` whose data folder is `data`. */
export function linkCode(url: string, data: string): string {
  return new URL(makeLink(data, Number(new URL(url).port))).hash.slice('#open='.length);
}

export async function signIn(url: string, data: string): Promise<SignedFetch> {
  const answer = await fetch(`${url}/api/open`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: linkCode(url, data) }) });
  const given = (await answer.json()) as { key: string; shows: string; frames: string; error?: string };
  if (!answer.ok) throw new Error(`signing in: ${given.error}`);
  const cookie = (answer.headers.get('set-cookie') ?? '').split(';')[0]!;
  const signed = (input: string | URL | Request, init: RequestInit = {}) => {
    const address = input instanceof Request ? input.url : String(input);
    if (!address.startsWith(`${url}/`) || address.startsWith(`${url}/api/agent/`)) return fetch(input, init);
    const headers = new Headers(init.headers);
    headers.set('cookie', cookie);
    headers.set(PAGE_KEY, given.key);
    return fetch(input, { ...init, headers });
  };
  return Object.assign(signed as typeof fetch, { cookie, key: given.key, shows: given.shows, frames: given.frames });
}
