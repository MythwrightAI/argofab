// Background work (argofab-69): On, Quiet while I work and Paused, as the panel reads them of Mythwright and presses them
// there. What runs is said in plain words; Paused is Mythwright's alone, the choice between the other two is kept in
// settings.toml; Quiet is asked for again only while the panel is in use; and a Mythwright without the route has no
// control. The stand-in answers /api/work as the real program was seen to (the card's contract).

import './hermetic.ts';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { KEY_SCOPES } from '../server/mythwright.ts';
import { serve } from '../server/serve.ts';
import { Store } from '../server/store.ts';
import { settings } from '../server/uploads.ts';
import { envName, ROOT } from '../shared/brand.ts';
import { choiceWords, itemsOf, workOf } from '../shared/work.ts';
import { signIn } from './signed.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'work-'));
process.env[envName('CONFIG_DIR')] = join(scratch, 'config');
after(() => rmSync(scratch, { recursive: true, force: true }));

const stands = (project: string, state: string, cut: string[] = [], finishes: string[] = []) => ({ project, state, at_work: { cut, finishes }, quiet: null, stopped: null });

test('what runs is said in plain words, agents counted once each', () => {
  assert.deepEqual(itemsOf([stands('one', 'on')]), []);
  assert.deepEqual(itemsOf([stands('one', 'on', ['one-maker-1 is working on one-1'])]).map((one) => one.name), ['One agent working']);
  assert.deepEqual(itemsOf([stands('one', 'on', ['one-maker-1 is working on one-1', 'one-maker-1 is working on one-1']), stands('two', 'on', ['two-looker-1 is working'])]).map((one) => one.name), ['Two agents working']);
  assert.deepEqual(itemsOf([stands('one', 'on', ['a is working'], ['step `merge` of std/lane-round is run'])]).map((one) => one.name), ['One agent working', 'A step of the build']);
  const eleven = Array.from({ length: 11 }, (_, n) => `maker-${n} is working`);
  assert.deepEqual(itemsOf([stands('one', 'on', eleven)]).map((one) => one.name), ['11 agents working']);
});

test('Paused is what Mythwright says of every project; On and Quiet are the choice kept', () => {
  assert.equal(workOf([stands('one', 'on')], 'quiet').choice, 'quiet');
  assert.equal(workOf([stands('one', 'quiet')], 'on').choice, 'on');
  assert.equal(workOf([stands('one', 'stopped'), stands('two', 'on')], 'on').choice, 'on', 'one stopped on its own is not all of it');
  assert.deepEqual([workOf([stands('one', 'stopped')], 'on').choice, workOf([stands('one', 'stopped')], 'on').finishing], ['paused', false]);
  assert.equal(workOf([stands('one', 'stopping', ['a is working'])], 'quiet').finishing, true, 'what is at work is let finish');
  assert.equal(workOf([], 'quiet').choice, 'quiet');
});

test('none of it is said in Mythwright’s words', () => {
  const said = [...Object.values(choiceWords('Lumen', false)), ...Object.values(choiceWords('Lumen', true))].flatMap((one) => [one.name, one.said]);
  said.push(...itemsOf([stands('one', 'on', ['a is working on one-1', 'std/working holds a pipeline'], ['x'])]).map((one) => one.name));
  for (const one of said) assert.doesNotMatch(one, /workflow|pipeline|devops|factory|blueprint|std\//i, one);
  assert.deepEqual(Object.values(choiceWords('Lumen', false)).map((one) => one.name), ['On', 'Quiet while I work', 'Paused']);
  assert.match(choiceWords('Lumen', false).quiet.said, /while you are using Lumen/);
});

/** A panel over the stand-in with an interview whose project is `one`, and another project of the person's beside it. */
async function panel(name: string, options: { work?: boolean } = {}) {
  const factory = await standinFactory({ file: join(scratch, `${name}.json`), token: 'standin-token', ...options });
  const data = join(scratch, name);
  const store = new Store(data);
  const session = store.create('person');
  store.write(session, { kind: 'brief', from: 'person', text: 'A level editor' });
  for (const id of ['one', 'theirs']) await fetch(`${factory.url}/api/projects`, { method: 'POST', headers: { authorization: 'Bearer standin-token', 'content-type': 'application/json' }, body: JSON.stringify({ name: id, set_up: ['board'] }) });
  store.write(session, { kind: 'project', from: 'system', project: 'one', name: 'One' });
  // The panel’s clock, the real one until a test moves it ahead.
  let ahead = 0;
  const served = await serve({ port: 0, data, mwUrl: factory.url, mwToken: 'standin-token', now: () => new Date(Date.now() + ahead) });
  const url = `http://127.0.0.1:${served.port}`;
  const close = async () => (await served.close(), await factory.close());
  const person = await signIn(url, data).catch(async (error) => (await close(), Promise.reject(error)));
  const post = async (path: string, body: unknown = {}) => {
    const response = await person(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const told = async () => ((await (await person(`${url}/api/state`)).json()) as any).work;
  const until = async (what: string, holds: (work: any) => boolean) => {
    let now = await told();
    for (const end = Date.now() + 5_000; Date.now() < end && !holds(now); now = await told()) await new Promise((done) => setTimeout(done, 20));
    assert.ok(holds(now), `${what}: ${JSON.stringify(now)}`);
    return now;
  };
  return { factory, data, post, told, until, url, pass: (ms: number) => (ahead += ms), asked: () => factory.state.worked as any[], close };
}

test('a connected Mythwright: the control reads and presses this interview’s project alone', { timeout: 30_000 }, async () => {
  const one = await panel('connected');
  try {
    assert.deepEqual(await one.until('it is read', (work) => work?.can), { can: true, choice: 'quiet', finishing: false, items: [], page: `${one.factory.url}/project/one`, build: { stopped: false, ending: false, atWork: 0 } });
    one.factory.working('one', ['one-maker-1 is working on one-1']);
    await one.until('an agent at work is shown as its event comes', (work) => work.items[0]?.name === 'One agent working');
    one.factory.working('theirs', ['theirs-maker-1 is working']);

    assert.equal((await one.post('/api/work', { choice: 'paused' })).status, 200);
    assert.deepEqual(one.asked().at(-1), { to: 'stopped', how: 'safe', project: 'one' }, 'nothing in hand is cut, and no other project is touched');
    await one.until('paused, finishing what is at work', (work) => work.choice === 'paused' && work.finishing);
    one.factory.working('one', []);
    await one.until('and then at rest', (work) => work.choice === 'paused' && !work.finishing);
    const before = one.asked().length;
    assert.equal((await one.post('/api/work', { choice: 'paused' })).status, 200);
    assert.equal(one.asked().length, before, 'paused again asks nothing: that takes Mythwright ten seconds');
    assert.equal(settings(one.data).background, 'quiet', 'Paused is not kept by the panel');

    assert.equal((await one.post('/api/work', { choice: 'on' })).status, 200);
    assert.deepEqual(one.asked().at(-1), { to: 'on', project: 'one' });
    assert.equal(settings(one.data).background, 'on');
    assert.match(readFileSync(join(one.data, 'settings.toml'), 'utf8'), /^background = "on"$/m);
    await one.until('on', (work) => work.choice === 'on');

    // Stopped by somebody else (mw, another window): shown as it comes.
    one.factory.hold('one');
    await one.until('what another stopped', (work) => work.choice === 'paused');
    assert.equal((await one.post('/api/work', { choice: 'sideways' })).status, 400);
  } finally {
    await one.close();
  }
});

test('Quiet is asked for while the panel is in use, not more than every few minutes, and never over a pause', { timeout: 30_000 }, async () => {
  const one = await panel('quiet');
  try {
    await one.until('it is read', (work) => work?.can);
    await one.post('/api/work/using');
    assert.deepEqual(one.asked(), [{ to: 'quiet', for: '10m', project: 'one' }]);
    await one.post('/api/work/using');
    one.pass(60_000);
    await one.post('/api/work/using');
    assert.equal(one.asked().length, 1, 'a lease that still has most of its time is let be');
    one.pass(4 * 60_000);
    await one.post('/api/work/using');
    assert.equal(one.asked().length, 2);
    await one.post('/api/work', { choice: 'paused' });
    const paused = one.asked().length;
    one.pass(10 * 60_000);
    await one.post('/api/work/using');
    assert.equal(one.asked().length, paused, 'paused stays paused');
    await one.post('/api/work', { choice: 'quiet' });
    assert.deepEqual(one.asked().slice(paused), [{ to: 'on', project: 'one' }, { to: 'quiet', for: '10m', project: 'one' }]);
    await one.post('/api/work', { choice: 'on' });
    assert.equal((await one.until('on', (work) => work.choice === 'on')).can, true);
    // Stopped with a lease still running, it goes back to quiet as it is started: On is asked until it is on.
    await one.post('/api/work', { choice: 'quiet' });
    await one.post('/api/work', { choice: 'paused' });
    await one.post('/api/work', { choice: 'on' });
    const stands = async () => ((await (await fetch(`${one.factory.url}/api/work?project=one`, { headers: { authorization: 'Bearer standin-token' } })).json()) as any).state;
    for (const end = Date.now() + 5_000; Date.now() < end && (await stands()) !== 'on'; ) await new Promise((done) => setTimeout(done, 20));
    assert.equal(await stands(), 'on');
    const on = one.asked().length;
    one.pass(10 * 60_000);
    await one.post('/api/work/using');
    assert.equal(one.asked().length, on, 'On is never turned down');
  } finally {
    await one.close();
  }
});

test('a Mythwright without the route has no control, and a press is refused in a sentence', { timeout: 30_000 }, async () => {
  const one = await panel('older', { work: false });
  try {
    assert.equal((await one.until('it is known', (work) => work)).can, false);
    const pressed = await one.post('/api/work', { choice: 'paused' });
    assert.equal(pressed.status, 409);
    assert.match(pressed.body.error, /needs a newer Mythwright/);
    assert.deepEqual((await one.post('/api/work/using')).status, 200, 'being in use is no fault');
  } finally {
    await one.close();
  }
});

test('the panel’s own engine: all of it, and a key kept from before the scopes is made anew, the old one revoked', { timeout: 60_000 }, async () => {
  const program = join(ROOT, 'test', 'standin-engine.mjs');
  process.env[envName('ENGINE')] = program;
  const data = join(scratch, 'own');
  const keys = () => (JSON.parse(readFileSync(join(data, 'engine', 'standin.json'), 'utf8')) as any).keys as any[];
  const person = async (port: number) => {
    const url = `http://127.0.0.1:${port}`;
    const asked = await signIn(url, data);
    const state = async () => (await (await asked(`${url}/api/state`)).json()) as any;
    for (const end = Date.now() + 10_000; Date.now() < end && !(await state()).work?.can; ) await new Promise((done) => setTimeout(done, 30));
    return { state, post: async (path: string, body: unknown) => (await asked(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).status };
  };
  let served = await serve({ port: 0, data, engine: true });
  try {
    await person(served.port);
    for (const scope of ['projects:stop', 'projects:start', 'projects:quiet']) assert.ok((KEY_SCOPES as readonly string[]).includes(scope), scope);
    await served.close();
    // As a panel from before left it: a key with none of the three.
    const file = join(data, 'engine', 'standin.json');
    const left = JSON.parse(readFileSync(file, 'utf8'));
    for (const one of left.keys) one.scopes = one.scopes.filter((scope: string) => !/^projects:/.test(scope));
    writeFileSync(file, JSON.stringify(left));
    const old = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
    served = await serve({ port: 0, data, engine: true });
    const again = await person(served.port);
    assert.notEqual(readFileSync(join(data, 'engine', 'key'), 'utf8').trim(), old);
    assert.deepEqual(keys().filter((one) => !one.revoked).map((one) => one.scopes), [[...KEY_SCOPES]], 'one key, of every scope');
    // Nothing is there yet, so there is nothing to pause.
    assert.equal(await again.post('/api/work', { choice: 'paused' }), 409);
    const own = served.engine!;
    await (await own.reach().then(({ url, token }) => fetch(`${url}/api/projects`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'lumen', set_up: ['board'] }) }))).json();
    assert.equal(await again.post('/api/work', { choice: 'paused' }), 200);
    assert.equal((await again.state()).work.choice, 'paused');
    const kept = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
    await served.close();
    served = await serve({ port: 0, data, engine: true });
    await person(served.port);
    assert.equal(readFileSync(join(data, 'engine', 'key'), 'utf8').trim(), kept, 'a key that holds them all is kept');
  } finally {
    await served.close();
    delete process.env[envName('ENGINE')];
  }
});
