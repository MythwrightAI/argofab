// Stop and Start of a build (argofab-101): this interview's project alone, what is in hand cut and taken up again; how it
// stands read of Mythwright and said in plain words; and the choices at the window's foot leaving a stopped build be. The
// stand-in answers as the real program was seen to with two projects and an agent in the middle of its turn.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import type { Factory } from '../server/factory.ts';
import { serve } from '../server/serve.ts';
import { Store } from '../server/store.ts';
import { Work } from '../server/work.ts';
import { progressOf } from '../shared/after.ts';
import { envName, ROOT } from '../shared/brand.ts';
import type { Board } from '../shared/plan.ts';
import type { WorkKept } from '../shared/work.ts';
import { buildSaid, buildStands } from '../shared/work.ts';
import { signIn } from './signed.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';
// @ts-expect-error: the same
import { workRoutes } from './standin-work.mjs';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'stopped-'));
process.env[envName('CONFIG_DIR')] = join(scratch, 'config');
after(() => rmSync(scratch, { recursive: true, force: true }));

const stands = (state: string, cut: string[] = []) => ({ project: 'one', state, at_work: { cut, finishes: [] }, quiet: null, stopped: null });

test('how a build stands is said beside its button: who is at work, or how far it was when it stopped', () => {
  const far = { done: 12, under: 3, of: 56 };
  assert.equal(buildSaid(buildStands(stands('on', ['a is working on one-1', 'b is working on one-2', 'c is working'])), far), 'Building, 3 at work');
  assert.equal(buildSaid(buildStands(stands('quiet')), far), 'Building, none at work');
  assert.equal(buildSaid(buildStands(stands('starting')), far), 'Building, none at work');
  assert.equal(buildSaid(buildStands(stands('stopping', ['a is working on one-1'])), far), 'Stopping');
  assert.equal(buildSaid(buildStands(stands('stopped')), far), 'Stopped, 12 of 56 done');
  assert.equal(buildSaid(buildStands(stands('stopped')), null), 'Stopped');
  assert.equal(buildSaid(null, far), 'Building', 'where Mythwright has no pause, as before');
});

test('how far a build is counts the cards that are worked, an epic by its parts alone', () => {
  const card = (id: string, status: string, partOf = '') => ({ id, status, partOf, after: [] });
  const board = { project: 'one', columns: ['backlog', 'ready', 'doing', 'review', 'done'], kinds: [], cards: [card('epic', 'backlog'), card('a', 'done', 'epic'), card('b', 'doing', 'epic'), card('c', 'ready')] } as unknown as Board;
  assert.deepEqual(progressOf(board), { done: 1, under: 1, of: 3 });
});

/** The panel's own engine with two projects, `one` the interview's: what is asked of it, and how each stands. */
async function ownEngine(kept: WorkKept = 'on') {
  const state: any = { projects: { one: {}, other: {} } };
  const heard = new Set<() => void>();
  const routes = workRoutes({ state, emit: () => heard.forEach((one) => one()), Refused: Error });
  const api = {
    get: async (path: string) => routes.route('GET', path.split('?')[0], new URLSearchParams(path.split('?')[1] ?? ''), {}),
    post: async (path: string, body: unknown) => routes.route('POST', path, new URLSearchParams(), body),
    follow: (_: string, { heard: one, connected }: any) => (heard.add(one), connected(), () => void heard.delete(one)),
  };
  const work = new Work({ factory: { own: true, where: () => 'http://engine', api } as unknown as Factory, reached: () => true, kept: () => kept, keep: (choice) => void (kept = choice), changed: () => undefined });
  work.watch('one');
  const at = (project: string) => routes.route('GET', '/api/work', new URLSearchParams({ project }), {}).state as string;
  const until = async (what: string, holds: () => boolean) => {
    for (const end = Date.now() + 5_000; Date.now() < end && !holds(); ) await new Promise((done) => setTimeout(done, 20));
    assert.ok(holds(), `${what}: ${JSON.stringify([work.told(), at('one'), at('other')])}`);
  };
  await until('it is read', () => Boolean(work.told()));
  return { work, routes, at, until, asked: () => state.worked as any[] };
}

test('Stop cuts what this project has in hand and leaves the others alone; Start takes it up again', async () => {
  const one = await ownEngine();
  one.routes.working('one', ['one-maker-1 is working on one-1']);
  one.routes.working('other', ['other-maker-1 is working on other-1']);
  await one.until('its agent alone is counted', () => one.work.told()?.build?.atWork === 1);
  await one.work.build('stop');
  assert.deepEqual(one.asked(), [{ to: 'stopped', how: 'terminate', project: 'one' }]);
  assert.deepEqual([one.at('one'), one.at('other')], ['stopped', 'on']);
  assert.deepEqual([one.work.told()?.build, one.work.told()?.choice], [{ stopped: true, ending: false, atWork: 0 }, 'on'], 'the foot does not say all of it is paused');
  await one.work.build('stop');
  assert.equal(one.asked().length, 1, 'stopped already, nothing is asked');
  await one.work.build('start');
  assert.deepEqual(one.asked().at(-1), { to: 'on', project: 'one' });
  await one.until('it goes on', () => one.at('one') === 'on' && one.work.told()?.build?.stopped === false);
  one.work.stop();
});

test('the choices at the window’s foot never start a build that was stopped, but where all of it is paused', async () => {
  const one = await ownEngine('quiet');
  await one.work.using();
  await one.work.build('stop');
  await one.work.choose('on');
  await one.until('the other is on', () => one.at('other') === 'on');
  assert.equal(one.at('one'), 'stopped', 'On leaves it stopped');
  await one.work.choose('quiet');
  assert.deepEqual([one.at('one'), one.at('other')], ['stopped', 'quiet'], 'and so does Quiet');
  // Started with On chosen, it does not go on as quiet as the lease had it.
  await one.work.choose('on');
  await one.work.build('start');
  await one.until('it is on', () => one.at('one') === 'on');
  await one.work.choose('paused');
  assert.deepEqual([one.at('one'), one.at('other')], ['stopped', 'stopped']);
  await one.work.choose('on');
  await one.until('paused, On starts all of it', () => one.at('one') === 'on' && one.at('other') === 'on');
  one.work.stop();
});

test('the panel presses them once a build has started, and says why where it cannot', { timeout: 30_000 }, async () => {
  const over = async (name: string, building: boolean, options: { work?: boolean } = {}) => {
    const factory = await standinFactory({ file: join(scratch, `${name}.json`), token: 'standin-token', ...options });
    const data = join(scratch, name);
    const store = new Store(data);
    const session = store.create('person');
    store.write(session, { kind: 'brief', from: 'person', text: 'A level editor' });
    await fetch(`${factory.url}/api/projects`, { method: 'POST', headers: { authorization: 'Bearer standin-token', 'content-type': 'application/json' }, body: JSON.stringify({ name: 'one', set_up: ['board'] }) });
    store.write(session, { kind: 'project', from: 'system', project: 'one', name: 'One' });
    if (building) store.write(session, { kind: 'building', from: 'person', agents: ['maker'], cards: ['one-1'] });
    const served = await serve({ port: 0, data, mwUrl: factory.url, mwToken: 'standin-token' });
    const person = await signIn(`http://127.0.0.1:${served.port}`, data);
    const post = async (body: unknown) => {
      const response = await person(`http://127.0.0.1:${served.port}/api/build`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      return { status: response.status, body: (await response.json()) as any };
    };
    return { factory, post, close: async () => (await served.close(), await factory.close()) };
  };
  const built = await over('built', true);
  try {
    const stopped = await built.post({ to: 'stop' });
    assert.deepEqual([stopped.status, stopped.body.work.build.stopped], [200, true], JSON.stringify(stopped.body));
    assert.equal((await built.post({ to: 'start' })).status, 200);
    assert.deepEqual((built.factory.state.worked as any[]).map((one) => one.to), ['stopped', 'on']);
    assert.equal((await built.post({ to: 'sideways' })).status, 400);
  } finally {
    await built.close();
  }
  const before = await over('before', false);
  try {
    const refused = await before.post({ to: 'stop' });
    assert.deepEqual([refused.status, refused.body.error], [409, 'The build has not started yet: press Build first.']);
  } finally {
    await before.close();
  }
  const older = await over('older', true, { work: false });
  try {
    const refused = await older.post({ to: 'stop' });
    assert.equal(refused.status, 409);
    assert.match(refused.body.error, /needs a newer Mythwright than this one/);
  } finally {
    await older.close();
  }
});
