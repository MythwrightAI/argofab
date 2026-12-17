// The panel's own Mythwright (argofab-64, decision 0044), against a stand-in for its program (test/standin-engine.mjs):
// an interview reaches its plan with nothing granted and nothing said; no other Mythwright is asked anything; it ends with
// The panel, and is found again, after a stop and after a kill; two data folders are two engines; and what takes more than the
// kept key is done with a key made for it and revoked after. test/engine.ts plays it against the real program.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { checkedWith, MYTHWRIGHT, releaseOf } from '../server/about.ts';
import { differsSaid, Engine, engineEnv, OWN_PROGRAM, programOf } from '../server/engine.ts';
import { Factory, TAKES } from '../server/factory.ts';
import { KEY_SCOPES } from '../server/mythwright.ts';
import { serve } from '../server/serve.ts';
import { Store } from '../server/store.ts';
import { brand, CLI, envName, ROOT } from '../shared/brand.ts';
import { signIn } from './signed.ts';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'engine-'));
const program = join(ROOT, 'test', 'standin-engine.mjs');
process.env[envName('ENGINE')] = program;
process.env[envName('CONFIG_DIR')] = join(scratch, 'config');
process.env.STANDIN_MW_STATE = join(scratch, 'mw-ran.json');
process.env.STANDIN_ENGINE_LOG = join(scratch, 'engines.jsonl');
after(() => rmSync(scratch, { recursive: true, force: true }));

const started = () => readFileSync(process.env.STANDIN_ENGINE_LOG!, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as { pid: number; data: string; listen: string; mw: string[]; settings: string });
const runs = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
/** The keys the engine of a data folder made, as it keeps them. */
const keys = (data: string) => (JSON.parse(readFileSync(join(data, 'engine', 'standin.json'), 'utf8')) as { keys: { name: string; scopes: string[]; secret: string; revoked: boolean }[] }).keys;
/** An interview with its spec approved, as one leaves it, in a data folder nothing serves yet. */
const approved = (data: string) => {
  const store = new Store(data);
  const session = store.create('person');
  store.write(session, { kind: 'brief', from: 'person', text: 'A level editor' });
  store.write(session, { kind: 'spec', from: 'agent', version: 1, text: '# Tile Forge\n' });
  store.write(session, { kind: 'approved', from: 'person', version: 1, prototype: null });
  return data;
};
const person = async (port: number, data: string) => {
  const url = `http://127.0.0.1:${port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  return { post, told: async () => (await (await fetch(`${url}/api/state`)).json()) as any };
};

test('an interview goes to its plan with nothing granted, and no other Mythwright is asked anything', { timeout: 60_000 }, async () => {
  // Two others on this machine: one the environment points at, with a credential beside it, and one where Mythwright
  // usually answers (its default address has no place in the code at all, held below).
  let asked = 0;
  const decoy = createServer((_, response) => (asked++, response.end('{}')));
  await new Promise<void>((done) => decoy.listen(0, '127.0.0.1', done));
  const elsewhere = `http://127.0.0.1:${(decoy.address() as { port: number }).port}`;
  const was = { ...process.env };
  Object.assign(process.env, { MW_URL: elsewhere, MW_TOKEN: 'the-persons', MW_PROFILE: 'theirs', [envName('MW_URL')]: elsewhere });
  const data = approved(join(scratch, 'one'));
  const served = await serve({ port: 0, data, engine: true });
  try {
    const { post, told } = await person(served.port, data);
    const { code } = (await post('/api/invitation')).body;
    const { credential } = (await post('/api/agent/join', { invitation: code, name: 'Check' })).body;
    const planned = await post('/api/agent/plan', { cards: [{ id: 'crop', title: 'Crop' }], project: { name: 'lumen', title: 'Lumen' } }, credential);
    assert.equal(planned.status, 200, JSON.stringify(planned.body));
    const now = await told();
    assert.equal(now.session.state.project, 'lumen');
    assert.deepEqual(now.engine, { version: MYTHWRIGHT, running: true, tested: MYTHWRIGHT, differs: null, trouble: null }, 'the version it was tested with, said by the program');
    const [engine] = started();
    assert.deepEqual([engine!.mw, engine!.settings], [[], join(data, 'engine', 'settings')], 'it is started with nothing that points at another, and settings of its own');
    // Its folder and its key are the person's alone; its owner's sign-in is left nowhere.
    if (process.platform !== 'win32') {
      for (const folder of ['engine', 'engine/data', 'engine/settings']) assert.equal(statSync(join(data, folder)).mode & 0o777, 0o700, folder);
      assert.equal(statSync(join(data, 'engine', 'key')).mode & 0o777, 0o600);
    }
    assert.ok(!existsSync(join(data, 'engine', 'settings', 'mythwright', 'session.json')));
    assert.deepEqual(keys(data).map((one) => [one.name, one.scopes, one.revoked]), [[brand.id, [...KEY_SCOPES], false]], 'one key, of the named scopes');
    assert.equal(asked, 0, 'the other Mythwright was asked nothing');
  } finally {
    await served.close();
    for (const name of ['MW_URL', 'MW_TOKEN', 'MW_PROFILE', envName('MW_URL')]) if (was[name] === undefined) delete process.env[name];
    decoy.close();
  }
  assert.ok(!runs(started()[0]!.pid), 'it ended with the panel');
  for (const folder of ['server', 'cli'])
    for (const name of readdirSync(join(ROOT, folder)).filter((one) => one.endsWith('.ts'))) {
      const code = readFileSync(join(ROOT, folder, name), 'utf8').split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line) && !line.includes('factory_url'));
      assert.ok(!code.some((line) => line.includes('7700')), `${folder}/${name} names no usual address of a Mythwright's`);
    }
});

test('started again, it finds its work, with the key it had; another data folder is another engine', { timeout: 60_000 }, async () => {
  const data = join(scratch, 'one');
  const key = readFileSync(join(data, 'engine', 'key'), 'utf8');
  const other = approved(join(scratch, 'two'));
  const [again, second] = await Promise.all([serve({ port: 0, data, engine: true }), serve({ port: 0, data: other, engine: true })]);
  try {
    const one = await person(again.port, data);
    await one.post('/api/factory');
    const now = await one.told();
    assert.deepEqual([now.session.state.project, now.making.error, now.making.board?.cards.map((one: any) => one.title)], ['lumen', null, ['Crop']]);
    assert.equal(readFileSync(join(data, 'engine', 'key'), 'utf8'), key);
    const two = await person(second.port, other);
    const { code } = (await two.post('/api/invitation')).body;
    const { credential } = (await two.post('/api/agent/join', { invitation: code, name: 'Check' })).body;
    // The same name is free in the other.
    assert.equal((await two.post('/api/agent/plan', { cards: [{ id: 'a', title: 'A' }], project: { name: 'lumen', title: 'Lumen' } }, credential)).status, 200);
    const at = (folder: string) => `http://127.0.0.1:${readFileSync(join(folder, 'engine', 'port'), 'utf8').trim()}`;
    assert.notEqual(at(data), at(other));
    assert.equal((await fetch(`${at(other)}/api/me`, { headers: { authorization: `Bearer ${key.trim()}` } })).status, 401, 'the key of one opens nothing of the other');
  } finally {
    await Promise.all([again.close(), second.close()]);
  }
});

test('a panel that was killed leaves its engine, which the next one ends and replaces, its work there', { timeout: 60_000, skip: process.platform === 'win32' }, async () => {
  const data = join(scratch, 'one');
  const killed = spawn(process.execPath, [CLI, 'serve', '--port', '0', '--data', data, '--no-build'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const before = started().length;
  for (const until = Date.now() + 20_000; Date.now() < until && started().length === before; ) await new Promise((done) => setTimeout(done, 50));
  const left = started().at(-1)!;
  for (const until = Date.now() + 20_000; Date.now() < until && !existsSync(join(data, 'engine', 'keeper')); ) await new Promise((done) => setTimeout(done, 50));
  // Another on the same folder while it runs is told so, and ends nothing.
  const second = new Engine(data);
  await second.start();
  assert.match(second.told().trouble ?? '', new RegExp(`^Another ${brand.name} is running on the same data folder \\(process \\d+\\): use that one`));
  await second.stop();
  assert.ok(runs(left.pid));
  killed.kill('SIGKILL');
  await new Promise((done) => killed.once('exit', done));
  assert.ok(runs(left.pid), 'its engine goes on without it');
  const engine = new Engine(data);
  try {
    const factory = new Factory(engine);
    assert.equal(await factory.exists('lumen'), 'Lumen', 'its work is there');
    assert.ok(!runs(left.pid), 'the one left was ended');
  } finally {
    await engine.stop();
  }
  assert.ok(started().every((one) => !runs(one.pid)), 'no process is left');
});

test('what takes more than the kept key is done with a key made for it, revoked however it ends', { timeout: 60_000 }, async () => {
  const data = join(scratch, 'one');
  const engine = new Engine(data);
  const factory = new Factory(engine);
  try {
    const held = await engine.reach();
    const lines: string[] = [];
    await factory.allowed(TAKES.environment, async (one) => (lines.push('asked'), one.run(['project', 'environment', 'lumen', 'dev', 'add'])));
    assert.deepEqual(lines, ['asked', 'asked'], 'with the kept key first, then with one that may');
    await assert.rejects(factory.allowed(TAKES.forget, (one) => one.forget('nothing-there')), /there is no project nothing-there/);
    // Refused by the key made for it as well, or failing half-way: revoked all the same.
    await assert.rejects(factory.allowed(['shell'], (one) => one.rename('lumen', 'Lumen', 'lumen-two')), /is not allowed to do this/);
    assert.equal(await factory.allowed(TAKES.rename, (one) => one.rename('lumen', 'Lumen', 'lumen-two')), 'lumen-two');
    const made = keys(data).slice(1);
    assert.deepEqual(made.map((one) => [one.name, one.scopes, one.revoked]), [[`${brand.id}-once`, [...TAKES.environment], true], [`${brand.id}-once`, [...TAKES.forget], true], [`${brand.id}-once`, ['shell'], true], [`${brand.id}-once`, [...TAKES.rename], true]]);
    // None of them is written anywhere of the panel's, or said.
    const texts = ['key', 'engine.log', 'port', 'keeper'].map((name) => readFileSync(join(data, 'engine', name), 'utf8')).join('\n');
    for (const one of made) assert.ok(!texts.includes(one.secret));
    assert.ok(!existsSync(join(data, 'engine', 'unrevoked')));
    assert.equal((await engine.reach()).token, held.token);
    // A package is added as it is picked, and once.
    const had = keys(data).length;
    await factory.package('claude');
    await factory.package('claude');
    assert.equal(keys(data).length, had + 1);
  } finally {
    await engine.stop();
  }
});

test('no route of the agent’s has a key made for it', { timeout: 60_000 }, async () => {
  const data = approved(join(scratch, 'three'));
  const served = await serve({ port: 0, data, engine: true });
  try {
    const { post } = await person(served.port, data);
    const { code } = (await post('/api/invitation')).body;
    const { credential } = (await post('/api/agent/join', { invitation: code, name: 'Check' })).body;
    await post('/api/agent/plan', { cards: [{ id: 'crop', title: 'Crop' }], project: { name: 'lumen', title: 'Lumen' } }, credential);
    await post('/api/agent/setup', { items: [{ name: 'Dev', kind: 'environment', run: 'project environment {project} dev add', why: 'A place to try it' }] }, credential);
    for (const path of ['start', 'project/rename', 'project/forget', 'agent-start', 'factory']) assert.ok((await post(`/api/agent/${path}`, {}, credential)).status >= 400, path);
    // The person's own routes take the page's sign-in, never the agent's credential alone.
    const bare = await fetch(`http://127.0.0.1:${served.port}/api/project/forget`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` }, body: '{}' });
    assert.equal(bare.status, 401);
    assert.deepEqual(keys(data).map((one) => one.name), [brand.id]);
  } finally {
    await served.close();
  }
});

test('one that cannot run is said in one sentence, and tried again at the person’s word', { timeout: 60_000 }, async () => {
  const data = join(scratch, 'four');
  process.env.STANDIN_ENGINE_ENDS = '1';
  const engine = new Engine(data);
  try {
    await engine.start();
    assert.match(engine.told().trouble ?? '', new RegExp(`^${brand.name} could not start the part of it that runs your builds \\(the stand-in was told to end as it starts\\): close ${brand.name} and open it again\\. What it said is in .*engine\\.log\\.$`));
    await assert.rejects(engine.reach(), /could not start the part of it/);
    delete process.env.STANDIN_ENGINE_ENDS;
    await engine.retry();
    assert.equal(engine.told().trouble, null);
  } finally {
    delete process.env.STANDIN_ENGINE_ENDS;
    await engine.stop();
  }
  const none = new Engine(join(scratch, 'five'), () => undefined, null);
  // One that cannot start is still said by its version.
  process.env.STANDIN_ENGINE_ENDS = '1';
  process.env.STANDIN_ENGINE_VERSION = '0.4.1';
  const ends = new Engine(join(scratch, 'six'), () => undefined, { file: program, from: 'named' });
  try {
    await ends.start();
    assert.ok(ends.told().trouble);
    assert.equal(ends.told().version, '0.4.1');
    assert.match(ends.told().differs ?? '', /tested with Mythwright .* and runs Mythwright 0\.4\.1, from /);
  } finally {
    delete process.env.STANDIN_ENGINE_ENDS;
    delete process.env.STANDIN_ENGINE_VERSION;
    await ends.stop();
  }
  await none.start();
  assert.match(none.told().trouble ?? '', /is missing from it: install .* again/);
  assert.deepEqual(Object.keys(engineEnv('/s', { MW_TOKEN: 'x', FACTORY_URL: 'y', PATH: '/bin' })), ['PATH', 'XDG_CONFIG_HOME']);
});

test('the Mythwright it was tested with is written once, in checked-with.toml, as a version', () => {
  assert.match(MYTHWRIGHT, /^\d+\.\d+\.\d+(-[\w.]+)?(\+\w+)?$/);
  assert.equal(checkedWith('mythwright', 'moonglass = "1.0.0"\nmythwright = "0.5.2"\n'), '0.5.2');
  assert.equal(checkedWith('mythwright', 'moonglass = "1.0.0"\n'), '');
  for (const folder of ['server', 'ui', 'shared'])
    for (const name of readdirSync(join(ROOT, folder)).filter((one) => /\.tsx?$/.test(one)))
      assert.ok(!readFileSync(join(ROOT, folder, name), 'utf8').includes(`'${MYTHWRIGHT}'`), `${folder}/${name} writes no version of Mythwright's but checked-with.toml's`);
});

test('a package says what it was made from in release.toml, which a checkout has none of', () => {
  assert.deepEqual(releaseOf('version = "0.1.0"\ncommit = "abc1234"\n'), { version: '0.1.0', commit: 'abc1234' });
  assert.deepEqual(releaseOf('commit = "abc1234"\n'), { version: '', commit: 'abc1234' });
  assert.deepEqual(releaseOf(''), { version: '', commit: '' });
  assert.ok(!existsSync(join(ROOT, 'release.toml')), 'a checkout carries no release.toml: ./package writes it into the package alone');
});

test('another version of Mythwright than the one tested with is said plainly and run all the same', { timeout: 60_000 }, async () => {
  process.env.STANDIN_ENGINE_VERSION = '0.9.0-nightly.20270101+abc1234';
  const data = join(scratch, 'seven');
  const engine = new Engine(data, () => undefined, { file: program, from: 'installed' });
  try {
    const reached = await engine.reach();
    assert.ok(reached.token, 'it runs');
    const told = engine.told();
    assert.equal(told.trouble, null);
    assert.equal(told.version, '0.9.0-nightly.20270101+abc1234');
    assert.equal(told.differs, `This ${brand.name} was tested with Mythwright ${MYTHWRIGHT} and runs Mythwright 0.9.0-nightly.20270101+abc1234, the one installed on this machine. It runs all the same; if a build goes wrong, that difference may be why.`);
  } finally {
    delete process.env.STANDIN_ENGINE_VERSION;
    await engine.stop();
  }
});

test('a program that says no version is asked through what answers, and said where that says none either', { timeout: 60_000 }, async () => {
  process.env.STANDIN_ENGINE_VERSION = 'none';
  const engine = new Engine(join(scratch, 'eight'), () => undefined, { file: program, from: 'named' });
  try {
    await engine.reach();
    assert.deepEqual([engine.told().version, engine.told().differs], [MYTHWRIGHT, null], 'its meta says the version tested with');
  } finally {
    delete process.env.STANDIN_ENGINE_VERSION;
    await engine.stop();
  }
  assert.equal(differsSaid('0.5.2', null, 'named'), `This ${brand.name} was tested with Mythwright 0.5.2 and runs a Mythwright that does not say its version. It runs all the same; if a build goes wrong, that difference may be why.`);
});

test('the copy a release carries is said as its own, and is named after this app', () => {
  assert.equal(differsSaid('0.5.2', '0.5.2', 'own'), null);
  assert.equal(differsSaid('', '0.6.0', 'own'), null, 'nothing to compare where nothing says what it was tested with');
  assert.equal(differsSaid('0.5.2', '0.6.0', 'own'), `This ${brand.name} was tested with Mythwright 0.5.2 and carries Mythwright 0.6.0. It runs all the same; if a build goes wrong, installing ${brand.name} again may mend it.`);
  assert.equal(differsSaid('0.5.2', '0.6.0', 'named', '/opt/mw'), `This ${brand.name} was tested with Mythwright 0.5.2 and runs Mythwright 0.6.0, from /opt/mw. It runs all the same; if a build goes wrong, that difference may be why.`);
  // Its own copy is named after this app, so it is seen under that name where processes are listed.
  assert.match(OWN_PROGRAM, new RegExp(`[/\\\\]engine[/\\\\]${brand.id}-engine(\\.exe)?$`));
  assert.deepEqual(programOf(), { file: program, from: 'named' }, 'a program named for a check comes first');
});
