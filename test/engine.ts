// The panel's own Mythwright against the real program (argofab-64, decision 0044), as test/engine.test.ts plays it
// against a stand-in: the installed program's file run with data and settings under target/, on a port of its own, never a
// running instance of the person's. It says how long it takes to answer and its memory at rest, and holds that
// everything the panel does there needs nothing of the person; that an agent it starts is pointed at it and no other;
// and that nothing is left running. The agent is a stand-in program of its own package: no real agent is started.
//
//   node test/engine.ts
//
// Not part of ./check: it needs Mythwright installed (or ARGOFAB_ENGINE naming its program).

import './hermetic.ts';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { delimiter, join } from 'node:path';
import { engineEnv, engineProgram } from '../server/engine.ts';
import { Factory, TAKES } from '../server/factory.ts';
import { serve } from '../server/serve.ts';
import { Store } from '../server/store.ts';
import { envName, ROOT } from '../shared/brand.ts';
import { builtSaid, cardPlayed } from './engine-built.ts';
import { signIn } from './signed.ts';

if (!engineProgram()) {
  console.error(`There is no Mythwright program here: install it, or name its file with ${envName('ENGINE')}.`);
  process.exit(1);
}
mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'engine-real-'));
const said = (line: string) => console.log(`ok     ${line}`);
process.env[envName('CONFIG_DIR')] = join(scratch, 'config');

// Another Mythwright the environment points at, with a credential beside it: asked nothing by anything here.
const heard: string[] = [];
const decoy = createServer((request, response) => (heard.push(String(request.url)), response.end('{}')));
await new Promise<void>((done) => decoy.listen(0, '127.0.0.1', done));
Object.assign(process.env, { MW_URL: `http://127.0.0.1:${(decoy.address() as { port: number }).port}`, MW_TOKEN: 'the-persons' });

// The stand-in agent: says where its mw is pointed, and as whom it is there.
const bin = join(scratch, 'bin');
mkdirSync(bin);
writeFileSync(join(bin, 'answerer'), `#!/bin/sh\ncat > /dev/null\nprintf '{"type":"done","text":"url=%s who=%s"}\\n' "$MW_URL" "$(mw whoami 2>&1 | head -n 1 | tr -d '"')"\n`);
chmodSync(join(bin, 'answerer'), 0o755);
process.env.PATH = `${bin}${delimiter}${process.env.PATH}`;
const PACKAGE = 'extension: answerer\ntitle: Answerer\ndescription: A stand-in agent.\nagent:\n  program: answerer\n  permissions: [edit, full]\n  args: []\n  input: ${ turn.prompt }\n  output:\n    - when: ${ event.type == "done" }\n      reply: ${ event.text }\n';

const data = join(scratch, 'data');
const store = new Store(data);
const session = store.create('person');
store.write(session, { kind: 'brief', from: 'person', text: 'A level editor' });
store.write(session, { kind: 'spec', from: 'agent', version: 1, text: '# Tile Forge\n' });
store.write(session, { kind: 'approved', from: 'person', version: 1, prototype: null });

const began = performance.now();
let served = await serve({ port: 0, data, engine: true });
const panelAfter = performance.now() - began;
let pid = 0;
const gone = (one: number) => {
  try {
    process.kill(one, 0);
    return false;
  } catch {
    return true;
  }
};
try {
  const connect = async () => {
    const url = `http://127.0.0.1:${served.port}`;
    const fetch = await signIn(url, data);
    const post = async (path: string, body: unknown = {}, credential?: string) => {
      const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
      const answer = (await response.json()) as any;
      assert.equal(response.status, 200, `${path}: ${JSON.stringify(answer)}`);
      return answer;
    };
    const told = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
    const until = async (what: string, holds: (now: any) => boolean) => {
      for (const end = Date.now() + 20_000; Date.now() < end; await new Promise((done) => setTimeout(done, 20))) {
        const now = await told();
        if (holds(now)) return now;
      }
      throw new Error(`waited in vain for ${what}: ${JSON.stringify((await told()).engine)} ${JSON.stringify((await told()).making)?.slice(0, 400)}`);
    };
    const read = async (path: string) => {
      const response = await fetch(url + path);
      return { status: response.status, body: (await response.json()) as any };
    };
    return { post, told, until, read };
  };
  let panel = await connect();
  const up = await panel.until('the engine', (now) => Boolean(now.engine?.running || now.engine?.trouble));
  const engineAfter = performance.now() - began;
  assert.equal(up.engine.trouble, null);
  said(`the panel answers after ${Math.round(panelAfter)} ms and its engine, Mythwright ${up.engine.version}, after ${Math.round(engineAfter)} ms, its first start, with its key made`);
  const at = () => `http://127.0.0.1:${readFileSync(join(data, 'engine', 'port'), 'utf8').trim()}`;
  const key = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
  const asKey = async (method: string, path: string, body?: unknown, token = key) => {
    const response = await fetch(at() + path, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: (await response.json().catch(() => ({}))) as any };
  };
  if (process.platform === 'linux') {
    for (const one of readdirSync('/proc').filter((name) => /^\d+$/.test(name)))
      try {
        if (readFileSync(`/proc/${one}/cmdline`, 'utf8').includes(`\0${join(data, 'engine', 'data')}\0`)) pid = Number(one);
      } catch {
        // gone meanwhile
      }
    assert.ok(pid, 'the engine is a process of its own');
    // Where processes are listed it is seen by its file's name: `<id>-engine` as a release carries it (decision 0048).
    said(`it is listed as ${readFileSync(`/proc/${pid}/comm`, 'utf8').trim()}; ${up.engine.differs ?? `the version it was tested with, ${up.engine.tested}`}`);
  }

  const { code } = await panel.post('/api/invitation');
  const { credential } = await panel.post('/api/agent/join', { invitation: code, name: 'Check' });
  await panel.post('/api/agent/plan', { cards: [{ id: 'crop', title: 'Crop' }, { id: 'save', title: 'Save', after: ['crop'] }], project: { name: 'tile-forge', title: 'Tile Forge' } }, credential);
  const planned = await panel.until('the board', (now) => now.making?.board?.cards.length === 2);
  assert.equal(planned.making.error, null);
  said('an approved interview has its project, board and plan there with nothing granted');

  // An environment takes `shell` and `secrets:use`, another id `admin`: each with a key made for it and revoked after.
  await panel.post('/api/agent/setup', { items: [{ name: 'Dev', kind: 'environment', run: 'project environment {project} dev add', why: 'A place to try it' }] }, credential);
  await panel.post('/api/agent/team', { members: [{ name: 'me', interviewer: true, does: 'discuss' }, { name: 'builder', does: 'work', program: 'builtin', count: 1 }] }, credential);
  const { session } = await panel.told();
  await panel.post('/api/team', { members: session.state.team.members.map((one: any) => ({ ...one, proposed: false })), review: { approves: 'card' } });
  const building = await panel.post('/api/start').then(() => '', (error: Error) => error.message);
  assert.equal(building, '', building);
  const environments = await asKey('GET', '/api/projects/tile-forge/environments');
  assert.ok(JSON.stringify(environments.body).includes('"dev"'), JSON.stringify(environments.body).slice(0, 300));
  said('Build sets an environment up and starts the team, with no command handed to the person');
  const listed = await asKey('GET', '/api/credentials');
  const once = (listed.body.credentials ?? []).filter((one: any) => String(one.name).endsWith('-once'));
  assert.ok(once.length > 0 && once.every((one: any) => one.revoked), `every key made for one act is revoked: ${JSON.stringify(once).slice(0, 300)}`);
  said('the keys made for it are revoked');

  // What the person may look under (argofab-116, decision 0049), read with the panel's own key: a card's build, whole, and
  // with Developer tools on the project's channels, pages, tables and what runs, and its runs and logs.
  const card = planned.making.board.cards[0].id;
  const built = await panel.read(`/api/card/${card}/built`);
  assert.equal(built.status, 200, JSON.stringify(built.body));
  assert.deepEqual(built.body.unread, [], 'every part of it is read with the panel’s key');
  assert.ok(built.body.review, JSON.stringify(built.body).slice(0, 300));
  await panel.post('/api/profile', { developer: true });
  const hood = await panel.read('/api/devtools/project');
  assert.equal(hood.status, 200, JSON.stringify(hood.body));
  assert.ok(hood.body.channels.length > 0 && hood.body.tables.length > 0, JSON.stringify(hood.body).slice(0, 400));
  const runs = await asKey('GET', '/api/runs?limit=5');
  assert.equal(runs.status, 200, `runs take blueprints:read, which the key holds: ${JSON.stringify(runs.body).slice(0, 200)}`);
  const ran = (runs.body.runs ?? [])[0];
  if (ran) assert.equal((await asKey('GET', `/api/runs/${ran.id}`)).status, 200);
  await panel.post('/api/profile', { developer: false });
  said(`a card's build is read whole with the panel's key, and with Developer tools on the project's ${hood.body.channels.length} channels, ${hood.body.tables.length} tables and ${hood.body.processes.length} processes, and its runs`);

  // Background work (argofab-69): its three choices pressed in the panel, as the engine then says the work stands; on one
  // without the route, that the panel knows it.
  const work = (await panel.until('how background work stands', (now) => Boolean(now.work))).work;
  if (work.can) {
    const stands = async (state: string) => {
      let now = '';
      for (const end = Date.now() + 15_000; Date.now() < end && now !== state; await new Promise((done) => setTimeout(done, 50))) now = (await asKey('GET', '/api/work?project=tile-forge')).body.state;
      assert.equal(now, state);
    };
    assert.equal(work.choice, 'quiet', 'a new engine begins at Quiet while I work');
    await panel.post('/api/work/using');
    await stands('quiet');
    await panel.post('/api/work', { choice: 'paused' });
    await stands('stopped');
    await panel.until('paused, as the panel shows it', (now) => now.work.choice === 'paused' && !now.work.finishing);
    await panel.post('/api/work', { choice: 'on' });
    await stands('on');
    said('background work is quiet while the panel is used, paused and on again, with the panel’s own key');

    // Stop and Start (argofab-101): this project alone, beside another that goes on; On at the window's foot leaves it
    // stopped, and started with On chosen it is not as quiet as the lease had it.
    const other = await asKey('POST', '/api/projects', { name: 'beside', set_up: ['board'] });
    assert.equal(other.status, 200, JSON.stringify(other.body));
    const beside = async () => (await asKey('GET', '/api/work?project=beside')).body.state;
    await panel.post('/api/work', { choice: 'quiet' });
    await panel.post('/api/build', { to: 'stop' });
    await stands('stopped');
    await panel.until('stopped, as the panel shows it', (now) => now.work.build?.stopped && !now.work.build.ending && now.work.choice === 'quiet');
    assert.equal(await beside(), 'quiet', 'the project beside it goes on');
    await panel.post('/api/work', { choice: 'on' });
    for (const end = Date.now() + 10_000; Date.now() < end && (await beside()) !== 'on'; ) await new Promise((done) => setTimeout(done, 50));
    assert.equal(await beside(), 'on');
    await stands('stopped');
    await panel.post('/api/build', { to: 'start' });
    await stands('on');
    await panel.until('going on, as the panel shows it', (now) => now.work.build?.stopped === false);
    said('Stop and Start are of this build alone: the project beside it goes on, and On at the window’s foot leaves it stopped');
  } else said(`this Mythwright (${up.engine.version}) cannot turn background work down, and the panel knows it`);

  // An agent the engine starts, on the stand-in's package: where its mw goes, and as whom. Added as the owner would,
  // through the one door the panel has for it, with a manifest of the check's own.
  await served.engine!.raised(['admin'], async (way) => {
    const { token } = await way.reach();
    const added = await asKey('POST', '/api/packages', { source: PACKAGE }, token);
    assert.equal(added.status, 200, JSON.stringify(added.body));
  });
  const channel = (await asKey('POST', '/api/channels', { name: 'check-agent', project: 'tile-forge' })).body;
  const agent = await asKey('POST', '/api/agents', { name: 'tile-forge-answerer', project: 'tile-forge', adapter: 'answerer', environment: 'dev', channel: channel.id, scopes: ['channels:read'] });
  assert.equal(agent.status, 200, JSON.stringify(agent.body));
  await asKey('POST', `/api/channels/${channel.id}/messages`, { body: '@tile-forge-answerer where are you?' });
  let answered = '';
  for (const end = Date.now() + 30_000; Date.now() < end && !answered; await new Promise((done) => setTimeout(done, 200))) answered = ((await asKey('GET', `/api/channels/${channel.id}/messages?limit=20`)).body.messages ?? []).map((one: any) => String(one.body)).find((one: string) => one.startsWith('url=')) ?? JSON.stringify((await asKey('GET', `/api/channels/${channel.id}/messages?limit=20`)).body.messages ?? []).match(/could not[^"]*|failed[^"]*/)?.[0] ?? '';
  assert.match(answered, new RegExp(`^url=${at()} who=tile-forge-answerer`), answered);
  said(`an agent it starts has an mw that goes to this engine, as itself (${answered})`);

  if (pid) {
    // It listens on this machine's loopback alone, with an agent at work: nothing another machine could reach.
    const socketOf = (fd: string) => {
      try {
        return readlinkSync(`/proc/${pid}/fd/${fd}`).match(/^socket:\[(\d+)\]$/)?.[1];
      } catch {
        return undefined;
      }
    };
    const sockets = new Set(readdirSync(`/proc/${pid}/fd`).map(socketOf).filter(Boolean));
    const listening = ['tcp', 'tcp6'].flatMap((kind) => readFileSync(`/proc/net/${kind}`, 'utf8').trim().split('\n').slice(1).map((line) => line.trim().split(/\s+/)).filter((one) => one[3] === '0A' && sockets.has(one[9]!)).map((one) => one[1]!));
    assert.ok(listening.length > 0 && listening.every((at) => /^(0100007F|0{24}01000000):/.test(at)), `it listens on loopback alone: ${listening.join(', ')}`);
    said(`it listens on loopback alone (${listening.length} socket${listening.length === 1 ? '' : 's'})`);
    await new Promise((done) => setTimeout(done, 15_000));
    const status = readFileSync(`/proc/${pid}/status`, 'utf8');
    said(`at rest with that project it takes ${Math.round(Number(status.match(/VmRSS:\s+(\d+)/)![1]) / 1024)} MB of memory, ${Math.round(Number(status.match(/RssAnon:\s+(\d+)/)![1]) / 1024)} MB its own`);
  }
  await served.close();
  if (pid) assert.ok(gone(pid), 'it ends with the panel');
  const again = performance.now();
  served = await serve({ port: 0, data, engine: true });
  panel = await connect();
  const back = await panel.until('the board again', (now) => now.making?.board?.cards.length === 2);
  assert.equal(back.making.error, null);
  said(`stopped, it leaves no process; started again, its board is there after ${Math.round(performance.now() - again)} ms`);
  assert.equal(readFileSync(join(data, 'engine', 'key'), 'utf8').trim(), key, 'the key is the one it had');
  assert.ok(!existsSync(join(data, 'engine', 'settings', 'mythwright', 'session.json')), 'no sign-in is left');

  // One left running by a panel that was killed, as if by this one: found by its folder, ended, and another started.
  await served.close();
  if (process.platform !== 'win32') {
    const left = spawn(engineProgram()!, ['serve', '--data', join(data, 'engine', 'data'), '--listen', at().replace('http://', ''), '--workspace', 'off'], { env: engineEnv(join(data, 'engine', 'settings')), stdio: 'ignore' });
    for (const end = Date.now() + 10_000; Date.now() < end && !(await fetch(`${at()}/api/meta`).then(() => true, () => false)); ) await new Promise((done) => setTimeout(done, 20));
    const over = new Promise((done) => left.once('exit', done));
    served = await serve({ port: 0, data, engine: true });
    await served.engine!.start();
    assert.equal(served.engine!.told().trouble, null);
    await over;
    said('one left running by a panel that was killed is ended, and the work goes on in a new one');
  } else served = await serve({ port: 0, data, engine: true });
  panel = await connect();

  // Another id (it starts again to carry it) and forgetting a project, through the acts the panel's presses do.
  const factory = new Factory(served.engine!);
  assert.equal(await factory.project('mixer', 'Mixer'), 'mixer');
  assert.equal(await factory.allowed(TAKES.rename, (one) => one.rename('mixer', 'Mixer', 'sound-mixer')), 'sound-mixer');
  for (const end = Date.now() + 10_000; Date.now() < end && !(await factory.exists('sound-mixer').catch(() => null)); ) await new Promise((done) => setTimeout(done, 50));
  await factory.allowed(TAKES.forget, (one) => one.forget('sound-mixer'));
  assert.equal(await factory.exists('sound-mixer'), null);
  said('a project is given another id and forgotten there, with no command handed to the person');

  // An interview held in a channel of it: the interviewer's template saved and an agent invited at the person's press.
  const file = join(data, 'settings.toml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
  await panel.post('/api/begin', { text: 'A sound editor' });
  const invited = await panel.post('/api/invitation');
  assert.ok(invited.instructions.includes(at()), invited.instructions);
  // The join line run as it is pasted, with the environment still pointing at the other: this engine lets it in.
  const joined = spawnSync('sh', ['-c', invited.app.join.replace('<the app\'s name>', 'check')], { encoding: 'utf8' });
  assert.equal(joined.status, 0, joined.stderr);
  const who = spawnSync(join(data, 'engine', 'mw'), ['--as', invited.agent, 'whoami'], { encoding: 'utf8' });
  assert.ok(who.stdout.includes(`agent:${invited.agent}`), who.stdout + who.stderr);
  said('an interview held in a channel there has its agent invited, and the line it is given joins it to this engine alone');
  // What the agent makes there and the person says of it (argofab-67's list): the prototype its file, the spec its page
  // with a figure, a comment on an area of each, read as the agent reads it and answered, and the simulation played.
  const mwAs = (args: string[], input?: string) => {
    const done = spawnSync(join(data, 'engine', 'mw'), ['--as', invited.agent, ...args], { encoding: 'utf8', input });
    assert.equal(done.status, 0, `mw ${args.join(' ')}: ${done.stderr}`);
    return done.stdout;
  };
  // Connected, it is said the person's first words, held for it until then.
  mwAs(['agent', 'connect', '--wait', '2']);
  await panel.until('the first words said', (now) => now.channel && !now.channel.held);
  const held = (await panel.until('the channel', (now) => Boolean(now.channel))).channel;
  const write = (name: string, text: string) => (writeFileSync(join(scratch, name), text), join(scratch, name));
  mwAs(['file', 'write', held.project, 'prototype/index.html', '--from', write('p.html', '<!doctype html><title>P</title><button id="crop">Crop</button>')]);
  await panel.until('the prototype', (now) => now.session?.state.prototype?.version === 1);
  const area = { target: 'prototype', version: 1, x: 0.1, y: 0.2, w: 0.3, h: 0.25, view: 'Main', inside: [{ role: 'button', label: 'Crop', text: 'Crop', path: 'button#crop' }], text: 'Make this row taller' };
  await panel.post('/api/pin', area);
  const pinned = (await panel.until('the pin', (now) => now.session?.state.pins.length === 1)).session.state.pins[0];
  assert.deepEqual([pinned.x, pinned.y, pinned.w, pinned.h, pinned.inside?.[0]?.label, pinned.thread[0].text], [0.1, 0.2, 0.3, 0.25, 'Crop', area.text], JSON.stringify(pinned));
  const row = JSON.parse(mwAs(['record', 'list', held.project, 'pins', '--json'])).records[0];
  assert.deepEqual([Number(row.data.w), Number(row.data.h), JSON.parse(row.data.inside)[0].path], [0.3, 0.25, 'button#crop'], JSON.stringify(row.data));
  mwAs(['record', 'comment', row.id, 'It is 48 px now.']);
  await panel.until('the reply', (now) => JSON.stringify(now.session?.state.pins[0]).includes('It is 48 px now.'));
  said('a comment on an area of the prototype is kept there with its size and what lies in it, read by the agent and answered');
  mwAs(['file', 'write', held.project, 'prototype/simulation.json', '--from', write('s.json', JSON.stringify({ steps: [{ target: '#crop', do: 'press', title: 'Crop it', says: 'Cuts the row.' }] }))]);
  await panel.until('the simulation', (now) => now.session?.state.simulations['1']?.steps[0]?.title === 'Crop it');
  await panel.post('/api/played', { version: 1, how: 'done', step: 0 });
  let told = '';
  for (const end = Date.now() + 10_000; Date.now() < end && !told.includes('I played the simulation'); await new Promise((done) => setTimeout(done, 100))) told = mwAs(['read', held.channel]);
  assert.match(told, /I played the simulation of prototype version 1 to its end/);
  said('its simulation is played from the file beside it, and the agent reads in the channel that it was');
  const left = ((await asKey('GET', '/api/credentials')).body.credentials ?? []).filter((one: any) => String(one.name).endsWith('-once') && !one.revoked);
  assert.deepEqual(left, [], 'every key made for one act is revoked');

  assert.deepEqual(heard, [], 'the other Mythwright was asked nothing');
  said('another Mythwright the environment points at was asked nothing');
} finally {
  await served.close();
  decoy.close();
  rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

// A team that builds: one card from Ready to Done, on an engine of its own (argofab-125). Said last, so that a failure
// waited out is the line this ends with.
console.log(builtSaid(await cardPlayed()));
