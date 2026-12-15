// The model selector (argofab-27): the agent says the models its program offers; the person chooses another on its
// line, which reaches the agent at wait as their ask, said on the line until the agent answers, with the model it
// runs on now or a word why it cannot.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { describe } from '../cli/print.ts';
import { serve } from '../server/serve.ts';
import { ROOT } from '../shared/brand.ts';
import { fold } from '../shared/session.ts';
import { signIn } from './signed.ts';

test('the person asks for another model the agent offers; it reaches wait, and the agent answers it', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'model-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const state = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
  try {
    const { code } = (await post('/api/invitation')).body;
    const credential = (await post('/api/agent/join', { invitation: code, name: 'Stand-in', model: 'Small 1', models: ['Small 1', 'Large 2', 'Small 1', ' '] })).body.credential;
    assert.deepEqual((await state()).agent.models, ['Small 1', 'Large 2'], 'each offered once, as said');
    await post('/api/begin', { text: 'A level editor' });

    // Only a model it offers may be asked for.
    const unknown = await post('/api/model', { model: 'Huge 3' });
    assert.equal(unknown.status, 409);
    assert.equal(unknown.body.error, 'Stand-in offers Small 1, Large 2; choose one of them.');
    const asked = await post('/api/model', { model: 'Large 2' });
    assert.equal(asked.status, 200, JSON.stringify(asked.body));
    assert.equal(asked.body.agent.asked, 'Large 2', 'the line says it until the agent answers');
    assert.deepEqual([asked.body.entry.kind, asked.body.entry.model, asked.body.entry.was], ['model', 'Large 2', 'Small 1']);
    const waited = await (await fetch(`${url}/api/agent/wait?timeout=0`, { headers: { authorization: `Bearer ${credential}` } })).json();
    const entry = waited.entries.find((one: { kind: string }) => one.kind === 'model');
    assert.match(describe(entry, fold(waited.entries), 'argofab'), /^The person asks you to run on Large 2 \(you said you run on Small 1\), one of the models you said you offer\. If you can switch your own model, switch, then say it: argofab model "Large 2"\./);

    // Saying the model it runs on answers it; so does a word why it cannot.
    assert.equal((await post('/api/agent/model', { model: 'Large 2' }, credential)).body.agent.asked, null);
    assert.equal((await state()).agent.model, 'Large 2');
    await post('/api/model', { model: 'Small 1' });
    assert.equal((await state()).agent.asked, 'Small 1');
    // Said before it has read the ask, a word is about something else, and the ask stands.
    await post('/api/agent/say', { text: 'Still drawing the timeline.' }, credential);
    assert.equal((await state()).agent.asked, 'Small 1', 'not answered by what it said before reading it');
    await fetch(`${url}/api/agent/wait?timeout=0`, { headers: { authorization: `Bearer ${credential}` } });
    await post('/api/agent/say', { text: 'I cannot switch myself: choose Small 1 in your program\'s own model setting.' }, credential);
    assert.equal((await state()).agent.asked, null, 'a word from the agent answers the ask');
    // The one it runs on already is no ask at all.
    assert.equal((await post('/api/model', { model: 'Large 2' })).body.agent.asked, null);

    // An agent that named no models (argofab-42): asked for them at its wait, once while it has not read it, and said on
    // the line until it says them.
    const again = (await post('/api/invitation')).body;
    assert.match(again.instructions, /--models "/, 'the line to paste asks for them');
    const second = (await post('/api/agent/join', { invitation: again.code, name: 'Quiet', model: 'Small 1' })).body.credential;
    const before = (await state()).agent;
    assert.deepEqual([before.models, before.lists, before.askedList], [[], 'agent', false]);
    assert.equal((await post('/api/model', { list: true })).body.agent.askedList, true);
    assert.equal((await post('/api/model', { list: true })).status, 200);
    const heard = await (await fetch(`${url}/api/agent/wait?timeout=0`, { headers: { authorization: `Bearer ${second}` } })).json();
    const asks = heard.entries.filter((one: { kind: string }) => one.kind === 'model');
    assert.equal(asks.length, 1, 'asked once');
    assert.match(describe(asks[0], fold(heard.entries), 'argofab'), /^The person asks which models you offer.*never guessed: argofab model "Small 1" --offers "<a model>\|<another>"\./);
    const named = (await post('/api/agent/model', { model: 'Small 1', models: ['Small 1', 'Large 2'] }, second)).body.agent;
    assert.deepEqual([named.models, named.askedList], [['Small 1', 'Large 2'], false]);
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
