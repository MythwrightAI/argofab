// Whether the agent is listening: a `wait` held open, or one ended moments ago. The page is told as it changes, so it
// can say when what the person sends would sit unread.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Listening } from '../server/listening.ts';
import { serve } from '../server/serve.ts';
import { setDuration, settings } from '../server/uploads.ts';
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

test('handed something, the agent is at work until it waits again or is silent for longer than working_for; a command of its own says so too', () => {
  let now = 1_000_000;
  let told = 0;
  const minute = 60_000;
  const agent = new Listening({ graceMs: 10_000, workingFor: () => 10 * minute, stopped: () => undefined, changed: () => void told++, now: () => now });
  const state = () => (agent.working ? 'working' : agent.listening ? 'listening' : 'inactive');
  try {
    assert.equal(state(), 'inactive', 'never heard from');
    agent.joined();
    assert.equal(state(), 'working', 'connected: it reads what it is told');
    agent.waits();
    assert.equal(state(), 'listening');
    agent.ended(true);
    for (const seconds of [0, 5, 30, 120, 599]) {
      now = 1_000_000 + seconds * 1000;
      assert.equal(state(), 'working', `${seconds} s after it was handed something, never inactive`);
    }
    now += 2_000;
    assert.equal(state(), 'inactive', 'silent for longer than working_for');
    agent.heard();
    assert.deepEqual([state(), told], ['working', 1], 'heard from again, and the page told');
    agent.waits();
    agent.ended(false);
    assert.equal(state(), 'listening', 'a wait that brought nothing: its next is on the way');
    now += 11_000;
    assert.equal(state(), 'inactive', 'and none came: nothing it was handed to be at work on');
    // The panel started again while it worked, and while it listened.
    const at = (ms: number) => new Date(ms).toISOString();
    agent.resumed(at(now - minute), at(now - minute));
    assert.equal(state(), 'working', 'handed something before the panel started again, and not listened since');
    agent.waits();
    agent.ended(false);
    now += 11_000;
    agent.resumed(at(now - 5 * minute), at(now - minute));
    assert.equal(state(), 'inactive', 'it had listened since');
  } finally {
    agent.stop();
  }
});

test('the page is told as the agent goes to work and as it has been silent too long; working_for is set beside nudge_after', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'working-'));
  const data = join(scratch, 'data');
  const served = await serve({ port: 0, data, listenMs: 100 });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const state = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
  const events = new AbortController();
  const told: string[] = [];
  const heard = (async () => {
    const reader = (await fetch(`${url}/api/events`, { signal: events.signal })).body!.getReader();
    const text = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      for (const found of text.decode(value).matchAll(/"working":(true|false)/g)) if (told.at(-1) !== found[1]) told.push(found[1]!);
    }
  })().catch(() => {});
  try {
    assert.equal(settings(data).workingForMs, 600_000, 'ten minutes to start');
    const file = join(data, 'settings.toml');
    const kept = await post('/api/settings', { working_for: '30m' });
    assert.deepEqual([kept.status, kept.body.workingForMs, settings(data).nudgeAfterMs], [200, 1_800_000, 45_000], JSON.stringify(kept.body));
    assert.match((await post('/api/settings', { working_for: '1s' })).body.error, /between ten seconds and two hours/);
    assert.throws(() => setDuration(data, 'working_for', 'soon'), /not how long an agent may work unheard/);
    writeFileSync(file, 'working_for = "700ms"\n');

    const { code } = (await post('/api/invitation')).body;
    const { credential } = (await post('/api/agent/join', { invitation: code, name: 'A' })).body;
    const held = fetch(`${url}/api/agent/wait?timeout=60`, { headers: { authorization: `Bearer ${credential}` } }).then((answer) => answer.json());
    for (let looked = 0; !(await state()).waiting && looked < 100; looked++) await new Promise((done) => setTimeout(done, 20));
    assert.equal((await state()).working, false, 'a wait held: it listens');
    await post('/api/begin', { text: 'A photo editor' });
    await held;
    assert.equal((await state()).working, true, 'handed the first message: at work');
    await new Promise((done) => setTimeout(done, 500));
    await post('/api/agent/note', { text: 'For photos' }, credential);
    await new Promise((done) => setTimeout(done, 400));
    assert.equal((await state()).working, true, 'a command of its own: still at work past the first silence');
    for (let looked = 0; told.at(-1) !== 'false' && looked < 100; looked++) await new Promise((done) => setTimeout(done, 50));
    const now = await state();
    assert.deepEqual([now.working, now.listening, told.at(-1)], [false, false, 'false'], 'silent too long: the page is told, with nothing asked');
    assert.ok(now.agent.lastListening, 'and when it last listened');
  } finally {
    events.abort();
    await heard;
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
