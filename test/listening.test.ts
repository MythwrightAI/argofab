// Whether the agent is listening: a `wait` held open, or one ended moments ago. The page is told as it changes, so it
// can say when what the person sends would sit unread.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { ROOT } from '../shared/brand.ts';

test('the agent listens while a wait is held and within the grace after; then the page is told it is inactive, and when it last listened', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'listening-'));
  const served = await serve({ port: 0, data: join(scratch, 'data'), listenMs: 300 });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const post = async (path: string, body: unknown = {}) =>
    (await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json() as Promise<any>;
  const listening = async () => ((await (await fetch(`${url}/api/state`)).json()) as { listening: boolean }).listening;
  // What the page is told, as it is told it.
  const events = new AbortController();
  const told: boolean[] = [];
  const heard = (async () => {
    const stream = await fetch(`${url}/api/events`, { signal: events.signal });
    const reader = stream.body!.getReader();
    const text = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      for (const found of text.decode(value).matchAll(/"listening":(true|false)/g)) told.push(found[1] === 'true');
    }
  })().catch(() => {});
  const toldAt = async (want: boolean) => {
    for (let looked = 0; told.at(-1) !== want && looked < 100; looked++) await new Promise((done) => setTimeout(done, 50));
    return told.at(-1);
  };
  try {
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'A' });
    assert.equal(await listening(), false, 'connected, with no wait run yet: inactive');
    assert.equal(((await (await fetch(`${url}/api/state`)).json()) as { agent: { lastListening: string | null } }).agent.lastListening, null, 'never listened yet');

    const held = fetch(`${url}/api/agent/wait?timeout=60`, { headers: { authorization: `Bearer ${credential}` } }).then((answer) => answer.json());
    assert.equal(await toldAt(true), true, 'a wait held: the page is told the agent listens');
    assert.equal(await listening(), true);

    await post('/api/begin', { text: 'A photo editor' });
    assert.deepEqual(((await held) as { entries: { kind: string }[] }).entries.map((one) => one.kind), ['brief']);
    assert.equal(await listening(), true, 'the wait just ended: still listening, its next is on the way');
    assert.equal(await toldAt(false), false, 'none asked again in time: the page is told it no longer listens');
    assert.equal(await listening(), false);
    const agent = ((await (await fetch(`${url}/api/state`)).json()) as { agent: { lastListening: string | null } }).agent;
    assert.ok(agent.lastListening && Date.now() - Date.parse(agent.lastListening) < 10_000, 'and when it last listened is kept');
  } finally {
    events.abort();
    await heard;
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
