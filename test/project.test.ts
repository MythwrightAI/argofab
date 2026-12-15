// The session's Mythwright project, named after the application: made under the name the plan gives it (or the
// spec's title), renamed to it where it was made under a worse one, and a draft forgotten from the panel. Against the
// stand-in mw, never a factory in use.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Factory, ProjectTaken } from '../server/factory.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { Store } from '../server/store.ts';
import { ROOT } from '../shared/brand.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';

test('the project is named after the application, renamed to the name the plan gives it, and a draft is forgotten', { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'project-'));
  process.env.STANDIN_MW_STATE = join(scratch, 'mw-ran.json');
  process.env.MW_TOKEN = 'standin-token';
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const data = join(scratch, 'data');
  const store = new Store(data);
  const session = store.create('person');
  store.write(session, { kind: 'brief', from: 'person', text: 'i need a photo editor' });
  store.write(session, { kind: 'spec', from: 'agent', version: 1, text: '# Lumen: a photo editor\n\nIt edits photos.' });
  const served = await serve({ port: 0, data, mw: join(ROOT, 'test', 'standin-mw.mjs'), mwUrl: factory.url });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const mw = () => JSON.parse(readFileSync(join(scratch, 'mw.json'), 'utf8'));
  const state = async () => ((await (await fetch(`${url}/api/state`)).json()) as any).session.state;
  try {
    const { code } = (await post('/api/invitation')).body;
    const { credential } = (await post('/api/agent/join', { invitation: code, name: 'Check' })).body;

    // With no name given, the spec's title names it, never the person's first words.
    const first = await post('/api/agent/plan', { cards: [{ id: 'canvas', title: 'Canvas' }] }, credential);
    assert.equal(first.status, 200, JSON.stringify(first.body));
    assert.equal((await state()).project, 'lumen-a-photo-editor');
    assert.equal(mw().projects['lumen-a-photo-editor'].name, 'Lumen: a photo editor');

    // The plan names it: the project made before stays until the person renames it, from the panel.
    const named = await post('/api/agent/plan', { cards: [{ id: 'crop', title: 'Crop' }], project: { name: 'lumen', title: 'Lumen' } }, credential);
    assert.equal(named.status, 200, JSON.stringify(named.body));
    assert.deepEqual((await state()).naming, { name: 'lumen', title: 'Lumen' });
    assert.equal((await state()).project, 'lumen-a-photo-editor');
    assert.equal((await post('/api/project/rename')).status, 200);
    assert.equal((await state()).project, 'lumen', 'the session follows the new id');
    assert.equal(mw().aliases['lumen-a-photo-editor'], 'lumen', 'the old id answers as an alias');
    assert.equal(mw().projects.lumen.items.length, 2, 'the cards came with it');
    assert.match((await post('/api/project/rename')).body.error, /is lumen already/);

    // A draft forgotten: what runs for it stopped first, the project into the Trash, the plan gone from the session.
    const forgot = await post('/api/project/forget');
    assert.equal(forgot.status, 200, JSON.stringify(forgot.body));
    assert.deepEqual(mw().forgotten, ['lumen']);
    const after = await state();
    assert.equal(after.project, null);
    assert.equal(after.plan, null);
    assert.match((await post('/api/project/forget')).body.error, /no project to forget/);
    // Drafting again makes a project afresh, under the name the plan gave.
    assert.equal((await post('/api/agent/plan', { cards: [{ id: 'canvas', title: 'Canvas' }] }, credential)).status, 200);
    const again = (await state()).project;
    assert.ok(['lumen', 'lumen-2'].includes(again));

    // A project taken away in Mythwright itself: the session says so plainly, and a new one is made for it on asking.
    delete factory.state.projects[again];
    assert.equal((await post('/api/factory')).status, 200);
    const told = (await (await fetch(`${url}/api/state`)).json()) as any;
    assert.equal(told.making.gone, true);
    assert.match(told.making.error, new RegExp(`The Mythwright project ${again} is gone`));
    assert.equal((await post('/api/project/anew')).status, 200);
    const made = await state();
    assert.ok(made.project && factory.state.projects[made.project] && !made.plan, 'a new project, and the plan to write again');
  } finally {
    await served.close();
    await factory.close();
    delete process.env.MW_TOKEN;
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('a create that fails once the project is there is repaired in place, never made again as id-2; a name taken is refused, never numbered', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'project-'));
  process.env.MW_TOKEN = 'standin-token';
  const standin = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const factory = new Factory({ program: join(ROOT, 'test', 'standin-mw.mjs'), url: () => standin.url, settingsFile: join(scratch, 'settings.toml') });
  try {
    // Its setting up stops after the project is made: the same project is set up again, with what it was asked for
    // (an interview's project without its fleet, decision 0030), and titled.
    standin.state.failSetUp = true;
    assert.equal(await factory.project('lumen', 'Lumen', ['fleet']), 'lumen');
    assert.deepEqual(standin.state.made, ['lumen'], 'made once');
    assert.deepEqual(standin.state.projects.lumen.setUp, ['board', 'docs'], 'set up again in place, the fleet still left out');
    assert.equal(standin.state.projects.lumen.name, 'Lumen');
    // Taken already: refused in Mythwright's own sentence, whose it is; never made again as lumen-2 (argofab-55).
    await assert.rejects(factory.project('lumen', 'Lumen again'), (error: unknown) => error instanceof ProjectTaken && error.taken === 'lumen' && /^`lumen` is taken: there is already a project Lumen \(`lumen`, made by user:standin\)\. Call this one something else, or open that one/.test(error.message));
    assert.deepEqual(standin.state.made, ['lumen'], 'nothing else made');
  } finally {
    await standin.close();
    delete process.env.MW_TOKEN;
    rmSync(scratch, { recursive: true, force: true });
  }
});

test("a name taken in Mythwright is said as Mythwright says it, and the person opens that project or names this one; never name-2", { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'project-'));
  process.env.STANDIN_MW_STATE = join(scratch, 'mw-ran.json');
  process.env.MW_TOKEN = 'standin-token';
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const data = join(scratch, 'data');
  const store = new Store(data);
  const session = store.create('person');
  store.write(session, { kind: 'brief', from: 'person', text: 'i need a photo editor' });
  store.write(session, { kind: 'spec', from: 'agent', version: 1, text: '# Lumen\n\nIt edits photos.' });
  const served = await serve({ port: 0, data, mw: join(ROOT, 'test', 'standin-mw.mjs'), mwUrl: factory.url });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const told = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
  try {
    // Somebody's project has the name already.
    const other = new Factory({ program: join(ROOT, 'test', 'standin-mw.mjs'), url: () => factory.url, settingsFile: join(scratch, 'settings.toml') });
    assert.equal(await other.project('lumen', 'Lumen'), 'lumen');
    const { code } = (await post('/api/invitation')).body;
    const { credential } = (await post('/api/agent/join', { invitation: code, name: 'Check' })).body;
    const refused = await post('/api/agent/plan', { cards: [{ id: 'crop', title: 'Crop' }], project: { name: 'lumen', title: 'Lumen' } }, credential);
    assert.match(refused.body.error ?? '', /`lumen` is taken: there is already a project Lumen \(`lumen`, made by user:standin\)/, 'the agent hears why');
    let now = await told();
    assert.deepEqual([now.session.state.project, now.making.taken], [null, 'lumen']);
    assert.match(now.making.error, /is taken: there is already a project Lumen/);
    assert.deepEqual(factory.state.made, ['lumen'], 'never made as lumen-2');
    // Named something else by the person: made under that name.
    const renamed = await post('/api/project/use', { called: 'Lumen Studio' });
    assert.equal(renamed.status, 200, JSON.stringify(renamed.body));
    now = await told();
    assert.deepEqual([now.session.state.project, now.making.taken, factory.state.projects['lumen-studio'].name], ['lumen-studio', null, 'Lumen Studio']);
    // Another session whose name is taken opens that project, at the person's word.
    const second = store.create('person');
    store.write(second, { kind: 'brief', from: 'person', text: 'a photo editor again' });
    store.write(second, { kind: 'spec', from: 'agent', version: 1, text: '# Lumen\n\nAgain.' });
    await post('/api/sessions/open', { id: second.id });
    assert.equal((await post('/api/factory')).status, 409);
    assert.equal((await told()).making.taken, 'lumen');
    assert.match((await post('/api/project/use', { project: 'other' })).body.error, /not the project whose name was taken/);
    assert.equal((await post('/api/project/use', { project: 'lumen' })).status, 200);
    assert.equal((await told()).session.state.project, 'lumen');
    assert.deepEqual(factory.state.made, ['lumen', 'lumen-studio']);
  } finally {
    await served.close();
    await factory.close();
    delete process.env.MW_TOKEN;
    delete process.env.STANDIN_MW_STATE;
    rmSync(scratch, { recursive: true, force: true });
  }
});
