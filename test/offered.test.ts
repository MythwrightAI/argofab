// A connected agent's models are Mythwright's to list (argofab-60): which package an agent is by the name it gave, which
// model listed it runs on, the list filled in with nothing sent to the agent, an agent's own list standing, and the
// fallback where nothing fits. In the panel's own engine, where a package is added as the person picks it, the list is
// asked for as they open the menu.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { describe } from '../cli/print.ts';
import { serve } from '../server/serve.ts';
import { envName, ROOT } from '../shared/brand.ts';
import { cannotSwitch, inUse, offersOf, packageOf } from '../shared/offered.ts';
import { fold } from '../shared/session.ts';
import { signIn } from './signed.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';

test('an agent is the package whose title, name or program its own name begins with, word for word', () => {
  const packages = [
    { name: 'acme', title: 'Acme Code', program: 'acme' },
    { name: 'acme-desk', title: 'Acme Desk', program: 'acmed' },
    { name: 'kite', title: 'Kite', program: '/opt/kite/kite-cli' },
  ];
  const of = (name: string) => packageOf(name, packages)?.name ?? null;
  assert.deepEqual(['Acme Code', 'acme code (large)', 'Acme', 'ACME-DESK', 'Kite CLI', 'kite-cli'].map(of), ['acme', 'acme', 'acme', 'acme-desk', 'kite', 'kite']);
  assert.deepEqual(['Acmet', 'My Acme', 'Stand-in', ''].map(of), [null, null, null, null]);
  assert.equal(packageOf('Acme', [packages[0]!, { name: 'other', title: 'Acme', program: 'x' }]), null, 'never guessed between two');
});

test('the one in use is the listed model whose words are in what the agent said, never guessed', () => {
  const offers = offersOf([{ id: 'default', label: 'Default (recommended)' }, { id: 'swift', label: 'Swift' }, { id: 'swift-long', label: 'Swift long' }, 'deep', { id: 'deep' }, null]);
  assert.deepEqual(offers.map((one) => one.id), ['default', 'swift', 'swift-long', 'deep']);
  assert.deepEqual(['Acme Swift 2', 'Acme Swift 2 long', 'deep', 'Acme Other 1', ''].map((said) => inUse(said, offers)), ['swift', 'swift-long', 'deep', null, null]);
});

test('why it could not switch is what it said of it after it was asked', () => {
  const entries = (...more: object[]) => more.map((one, nth) => ({ seq: nth + 1, at: '', ...one })) as any;
  const asked = { kind: 'model', from: 'person', model: 'large-2', was: 'Small 1' };
  const say = (text: string) => ({ kind: 'say', from: 'agent', text, id: 'm1' });
  assert.equal(cannotSwitch(entries(asked, say('Drawing the timeline.'), say('I cannot switch my own model: type /model.')), 'Small 1'), 'I cannot switch my own model: type /model.');
  assert.equal(cannotSwitch(entries(asked, say('I cannot switch my own model.')), 'large-2'), null, 'it has since');
  assert.equal(cannotSwitch(entries(say('My model is small.')), 'Small 1'), null);
});

async function panel(data: string, options: object) {
  const served = await serve({ port: 0, data, ...options });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const state = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
  const join = async (name: string, more: object = {}) => {
    const { code } = (await post('/api/invitation')).body;
    return String((await post('/api/agent/join', { invitation: code, name, model: 'Claude Large 2.1', ...more })).body.credential);
  };
  const until = async (what: string, holds: (agent: any) => boolean) => {
    for (const end = Date.now() + 10_000; Date.now() < end; await new Promise((done) => setTimeout(done, 20))) {
      const { agent } = await state();
      if (holds(agent)) return agent;
    }
    throw new Error(`waited in vain for ${what}: ${JSON.stringify((await state()).agent)}`);
  };
  return { served, post, state, join, until, wait: async (credential: string) => (await (await fetch(`${url}/api/agent/wait?timeout=0`, { headers: { authorization: `Bearer ${credential}` } })).json()) as any };
}

test('an agent that named no models has them listed by Mythwright as it connects, with nothing sent to it', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'offered-'));
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const at = await panel(join(scratch, 'data'), { mwUrl: factory.url, mwToken: 'standin-token' });
  try {
    const credential = await at.join('Claude Code');
    const agent = await at.until('the list', (one) => one.models.length > 0);
    assert.deepEqual([agent.models, agent.offered], [['small-1', 'large-2'], { by: 'Claude Code', labels: { 'small-1': 'Claude Small 1', 'large-2': 'Claude Large 2' }, using: 'large-2' }]);
    assert.deepEqual(((await at.state()).session?.entries ?? []).filter((one: any) => one.kind === 'model'), [], 'nothing was asked of the agent');
    await at.post('/api/model', { opened: true });
    assert.deepEqual(factory.state.listed, ['GET'], 'asked once');
    await at.post('/api/model', { refresh: true });
    assert.deepEqual([(await at.state()).agent.models, factory.state.listed], [['small-1', 'large-2', 'huge-3'], ['GET', 'POST']], 'Refresh has its program asked again');

    // Choosing one asks the agent at its next wait, by what its program calls it.
    await at.post('/api/begin', { text: 'A level editor' });
    assert.equal((await at.post('/api/model', { model: 'nothing-9' })).status, 409);
    assert.equal((await at.post('/api/model', { model: 'small-1' })).body.agent.asked, 'small-1');
    const heard = await at.wait(credential);
    const entry = heard.entries.find((one: any) => one.kind === 'model');
    assert.match(describe(entry, fold(heard.entries), 'argofab'), /^The person asks you to run on Claude Small 1 \(small-1\) \(you said you run on Claude Large 2\.1\), one of the models your program lists on this computer\. .*argofab model "small-1"/);
    await at.post('/api/agent/say', { text: 'I cannot switch my own model: type /model small-1.' }, credential);
    assert.equal((await at.state()).agent.cannot, 'I cannot switch my own model: type /model small-1.');
    await at.post('/api/agent/model', { model: 'small-1' }, credential);
    const now = (await at.state()).agent;
    assert.deepEqual([now.offered.using, now.cannot], ['small-1', null]);

    // Its own list stands over Mythwright's; a name that fits no package falls back to asking the agent.
    await at.post('/api/agent/model', { model: 'Small', models: ['Small', 'Other'] }, credential);
    assert.deepEqual([(await at.state()).agent.models, (await at.state()).agent.offered], [['Small', 'Other'], null]);
    await at.join('Somebody');
    await at.post('/api/model', { opened: true });
    const other = (await at.state()).agent;
    assert.deepEqual([other.models, other.offered, other.lists], [[], null, 'agent']);
  } finally {
    await at.served.close();
    await factory.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('in the panel’s own engine the package is added, and its program asked, as the person opens the menu', { timeout: 30_000 }, async () => {
  const scratch = mkdtempSync(join(ROOT, 'target', 'offered-'));
  process.env[envName('ENGINE')] = join(ROOT, 'test', 'standin-engine.mjs');
  const data = join(scratch, 'data');
  const at = await panel(data, { engine: true });
  const kept = () => JSON.parse(readFileSync(join(data, 'engine', 'standin.json'), 'utf8')) as { added?: string[]; listed?: string[]; keys: { name: string; revoked: boolean }[] };
  try {
    await at.served.engine!.start();
    await at.join('Claude Code');
    await new Promise((done) => setTimeout(done, 300));
    assert.deepEqual([(await at.state()).agent.models, kept().added], [[], undefined], 'an agent connecting adds nothing, and starts nothing');
    const pressed = at.post('/api/model', { opened: true });
    await at.until('it being asked', (one) => one.asking);
    await pressed;
    const agent = (await at.state()).agent;
    assert.deepEqual([agent.models, agent.asking], [['small-1', 'large-2'], false]);
    assert.deepEqual([kept().added, kept().listed, kept().keys.slice(1).map((one) => one.revoked)], [['claude'], ['GET'], [true]]);
  } finally {
    await at.served.close();
    delete process.env[envName('ENGINE')];
    rmSync(scratch, { recursive: true, force: true });
  }
});
