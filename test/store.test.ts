// The session store's files, read back as they were written, and the agent's door: an invitation once, a credential
// kept as a hash.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { ROOT } from '../shared/brand.ts';
import { Doors } from '../server/auth.ts';
import { Store } from '../server/store.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { readSteps, writeSteps } from '../server/stepsfile.ts';
import { DEFAULT_STEPS } from '../shared/steps.ts';
import { Refused } from '../shared/session.ts';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const made: string[] = [];
const scratch = () => {
  const dir = mkdtempSync(join(ROOT, 'target', 'test-'));
  made.push(dir);
  return dir;
};
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const clock = (start = Date.parse('2026-12-11T10:00:00Z')) => {
  let now = start;
  return { now: () => new Date(now), pass: (ms: number) => (now += ms) };
};

test('a new session is open, in a folder of its own, begun by who began it', () => {
  const store = new Store(scratch(), clock().now);
  assert.equal(store.open(), null);
  const session = store.create('person');
  assert.match(session.id, /^20261211-100000-[0-9a-f]{4}$/);
  assert.equal(store.open()?.id, session.id);
  assert.equal(session.entries[0]!.kind, 'started');
  assert.equal(session.entries[0]!.from, 'person');
  assert.deepEqual(store.list(), [session.id]);
  const folder = join(store.dir, 'sessions', session.id);
  for (const file of ['transcript.jsonl', 'session.json', 'answers.json', 'brief.md']) assert.ok(existsSync(join(folder, file)), file);
  assert.equal(statSync(join(folder, 'transcript.jsonl')).mode & 0o077, 0, 'readable by its owner alone');
});

test('what is added is written to the transcript and its renderings, and read back the same by a new store', () => {
  const dir = scratch();
  const store = new Store(dir, clock().now);
  const session = store.create('system');
  store.add(session, { kind: 'brief', text: 'An editor' });
  store.add(session, { kind: 'ask', question: 'What is it for?', options: ['Levels', 'Dashboards'] });
  store.add(session, { kind: 'answer', question: 'q1', chosen: ['Levels'], text: 'for a platformer' });
  store.add(session, { kind: 'note', text: 'A level editor for a platformer' });
  store.add(session, { kind: 'spec', text: '# Tile Forge\n\n## What it is\n\nAn editor.' });
  const folder = join(dir, 'sessions', session.id);
  const lines = readFileSync(join(folder, 'transcript.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 7, 'begun, its steps, the brief and four entries');
  assert.deepEqual(
    lines.map((line) => JSON.parse(line).seq),
    [1, 2, 3, 4, 5, 6, 7],
  );
  assert.equal(readFileSync(join(folder, 'spec.md'), 'utf8'), '# Tile Forge\n\n## What it is\n\nAn editor.\n');
  assert.match(readFileSync(join(folder, 'brief.md'), 'utf8'), /## Not under an objective\n\n- A level editor for a platformer/);
  const summary = JSON.parse(readFileSync(join(folder, 'session.json'), 'utf8'));
  assert.equal(summary.title, 'Untitled project', 'never named after the first message as typed');
  assert.equal(summary.phase, 'spec');
  assert.equal(JSON.parse(readFileSync(join(folder, 'answers.json'), 'utf8'))[0].answer.text, 'for a platformer');
  // The latest prototype's simulation, beside it (argofab-49).
  store.add(session, { kind: 'prototype', html: '<p>one</p>' });
  store.add(session, { kind: 'simulation', tour: { steps: [{ target: '#roof', title: 'Draw the roof' }] } });
  assert.deepEqual(JSON.parse(readFileSync(join(folder, 'simulation.json'), 'utf8')), { steps: [{ target: '#roof', title: 'Draw the roof' }] });

  const again = new Store(dir).open()!;
  assert.deepEqual(again.state, session.state);
  assert.equal(again.entries.length, 9);
});

test('a refused entry writes nothing', () => {
  const store = new Store(scratch(), clock().now);
  const session = store.create('system');
  assert.throws(() => store.add(session, { kind: 'answer', question: 'q1', text: 'yes' }), Refused);
  assert.equal(session.entries.length, 2);
  assert.equal(readFileSync(join(store.dir, 'sessions', session.id, 'transcript.jsonl'), 'utf8').trim().split('\n').length, 2);
});

test('the agent reads what the person said once: the cursor moves past it', () => {
  const store = new Store(scratch(), clock().now);
  const session = store.create('system');
  store.add(session, { kind: 'brief', text: 'An editor' });
  store.add(session, { kind: 'ask', question: 'Who?' });
  store.add(session, { kind: 'message', text: 'Can it run offline?' });
  store.add(session, { kind: 'answer', question: 'q1', text: 'Just me' });
  assert.deepEqual(
    store.unread(session).map((one) => one.kind),
    ['brief', 'message', 'answer'],
  );
  store.setCursor(session, store.unread(session).at(-1)!.seq);
  assert.deepEqual(store.unread(session), []);
  store.add(session, { kind: 'say', text: 'Yes.' });
  assert.deepEqual(store.unread(session), [], 'what the agent said itself is not read back to it');
});

test('a new interview is the open one; the earlier stays in its folder', () => {
  const time = clock();
  const store = new Store(scratch(), time.now);
  const first = store.create('system');
  time.pass(1000);
  const second = store.create('person');
  assert.equal(store.open()?.id, second.id);
  assert.deepEqual(store.list(), [first.id, second.id]);
});

test('an invitation lets one agent in once, within an hour; its credential is kept only as a hash', () => {
  const time = clock();
  const dir = scratch();
  const doors = new Doors(dir, time.now);
  const code = doors.invite();
  assert.match(code, /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/);
  assert.equal(doors.join('wrong-code', 'x'), null);
  const credential = doors.join(` ${code} `, 'Stand-in')!;
  assert.ok(credential);
  assert.equal(doors.join(code, 'Again'), null, 'used once');
  assert.ok(doors.holds(credential));
  assert.ok(!doors.holds('another'));
  assert.ok(!doors.holds(''));
  assert.equal(doors.agent()?.name, 'Stand-in');
  assert.ok(!readFileSync(join(dir, 'agent.json'), 'utf8').includes(credential));

  const late = doors.invite();
  time.pass(60 * 60 * 1000);
  assert.equal(doors.join(late, 'Late'), null, 'expired');
  assert.ok(doors.holds(credential), 'a failed join lets nobody go');

  const next = doors.join(doors.invite(), 'Second')!;
  assert.ok(!doors.holds(credential), 'a new agent replaces the one before');
  assert.ok(doors.holds(next));
  doors.leave();
  assert.ok(!doors.holds(next));
  assert.equal(doors.agent(), null);
});

test('a newer invitation stops the one before', () => {
  const doors = new Doors(scratch(), clock().now);
  const first = doors.invite();
  const second = doors.invite();
  assert.equal(doors.join(first, 'x'), null);
  assert.ok(doors.join(second, 'x'));
});

test('objectives are written as a TOML file shaped as the rows of a table, and read back in order', () => {
  const text = writeSteps(DEFAULT_STEPS);
  assert.match(text, /\[table\]\nname = "steps"\nfield\.order = "number"/);
  assert.match(text, /\[\[step\]\]\norder = 1\nid = "purpose"\nname = "Purpose"\nlearn = "/);
  const edited = text.replace('order = 1\nid = "purpose"', 'order = 9\nid = "purpose"') + '\n[[step]]\norder = 2\nname = "Budget \\"rough\\""\nlearn = "How much it may cost"\n';
  const read = readSteps(edited);
  assert.equal(read.at(-1)!.id, 'purpose', 'order puts the rows in order');
  assert.deepEqual(read[1], { id: 'budget-rough', name: 'Budget "rough"', learn: 'How much it may cost' });
  assert.deepEqual(readSteps(writeSteps(read)), read, 'what is written reads back the same');
  assert.throws(() => readSteps('[[step]]\nname = Purpose'), /line 2: a text value is written in double quotes/);
  assert.throws(() => readSteps('# nothing'), /holds no \[\[step\]\]/);
});

test('a new session begins with no objectives; its folder mirrors them once there are some', () => {
  const dir = scratch();
  const store = new Store(dir, clock().now);
  const session = store.create('person');
  assert.equal(session.state.steps.length, 0);
  assert.equal(session.state.step, '');
  store.add(session, { kind: 'brief', text: 'A photo editor' });
  store.add(session, { kind: 'steps', steps: [{ name: 'Gather more information', learn: 'What it is for' }], by: 'agent' });
  assert.deepEqual(session.state.steps.filter((one) => !one.fixed).map((one) => one.id), ['gather-more-information']);
  assert.equal(session.state.step, 'gather-more-information');
  assert.match(readFileSync(join(dir, 'sessions', session.id, 'steps.toml'), 'utf8'), /name = "Gather more information"/);
});

test('a session from before objectives, its seven steps untouched and nothing answered, has them dropped as the server starts', async () => {
  const dir = scratch();
  const folder = join(dir, 'sessions', '20261211-100000-abcd');
  mkdirSync(folder, { recursive: true });
  const old = [
    { kind: 'started', from: 'system', seq: 1, at: 't' },
    { kind: 'ask', from: 'agent', id: 'q1', question: 'What is it for?', options: [], why: '', multi: false, seq: 2, at: 't' },
  ];
  writeFileSync(join(folder, 'transcript.jsonl'), old.map((one) => JSON.stringify(one)).join('\n') + '\n');
  writeFileSync(join(dir, 'open.json'), JSON.stringify({ id: '20261211-100000-abcd' }));
  assert.equal(new Store(dir).open()!.state.steps.length, 7, 'before: the seven it began with');
  const served = await serve({ port: 0, data: dir });
  try {
    const told = await (await (await signIn(`http://127.0.0.1:${served.port}`, dir))(`http://127.0.0.1:${served.port}/api/state`)).json();
    assert.deepEqual(told.session.state.steps, []);
  } finally {
    await served.close();
  }
});
