// An interview held in a Mythwright project's channel (decision 0030), against the stand-in factory, never one in use:
// the first message makes the project (with no fleet) and its channel and is said there as the person; the agent asks
// there with its own sign-in; the person's answers go by the question's decide, or in its thread where it has more
// than four choices; the panel is told of each as the factory says it, and keeps a copy for when it is out of reach.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { Store } from '../server/store.ts';
import { settings } from '../server/uploads.ts';
import { ROOT } from '../shared/brand.ts';
import { questionBody } from '../shared/fromchannel.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';

test('an interview held in a channel: the brief, the questions and the answers are the channel’s', { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'channel-'));
  process.env.MW_TOKEN = 'standin-token';
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const data = join(scratch, 'data');
  mkdirSync(data, { recursive: true });
  settings(data);
  const file = join(data, 'settings.toml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
  const served = await serve({ port: 0, data, mw: join(ROOT, 'test', 'standin-mw.mjs'), mwUrl: factory.url });
  const url = `http://127.0.0.1:${served.port}`;
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  // The agent, as itself in the factory: never through the panel's server.
  const agent = factory.agentToken('interviewer');
  const say = async (channel: string, body: string, thread?: string) => {
    const response = await fetch(`${factory.url}/api/channels/${channel}/messages`, { method: 'POST', headers: { authorization: `Bearer ${agent}`, 'content-type': 'application/json' }, body: JSON.stringify({ body, ...(thread ? { thread } : {}) }) });
    return { status: response.status, body: (await response.json()) as any };
  };
  // What the panel is told, as its page hears it: the next state that holds, or a failure naming what it waited for.
  const events = await fetch(`${url}/api/events`);
  const reader = events.body!.getReader();
  let kept = '';
  let last: any = null;
  const until = async (what: string, holds: (told: any) => boolean, ms = 10_000) => {
    if (last && holds(last)) return last;
    const ends = Date.now() + ms;
    for (;;) {
      const left = ends - Date.now();
      if (left <= 0) throw new Error(`The panel was never told ${what}.`);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const read = await Promise.race([reader.read(), new Promise<null>((done) => (timer = setTimeout(() => done(null), left)))]);
      clearTimeout(timer);
      if (!read || read.done) continue;
      kept += Buffer.from(read.value).toString('utf8');
      let end: number;
      while ((end = kept.indexOf('\n\n')) >= 0) {
        const frame = kept.slice(0, end);
        kept = kept.slice(end + 2);
        const line = frame.split('\n').find((one) => one.startsWith('data: '));
        if (line) last = JSON.parse(line.slice(6));
      }
      if (last && holds(last)) return last;
    }
  };
  const mw = () => factory.state as any;
  try {
    // A mockup attached on the front screen goes with the first message.
    const sent = await fetch(`${url}/api/files?name=mock.png&type=image/png`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: new Uint8Array([1, 2, 3]) });
    const { file: mock } = (await sent.json()) as any;
    const begun = await post('/api/begin', { text: 'A photo editor for my shop', files: [mock.id] });
    assert.equal(begun.status, 200, JSON.stringify(begun.body));
    const told = await until('the channel', (one) => one.channel !== null);
    const { project, channel } = told.channel;
    assert.equal(project, 'a-photo-editor-for-my-shop');
    assert.ok(mw().projects[project], 'the project is made');
    assert.deepEqual(mw().agents.filter((one: any) => one.project === project), [], 'with no fleet: its team comes with the plan');
    assert.equal(mw().channels.find((one: any) => one.id === channel).project, project, 'the channel is the project’s');
    const first = mw().messages[0];
    assert.deepEqual([first.author, first.body, first.attachments.length], ['user:standin', 'A photo editor for my shop', 1], 'said there as the person, the mockup with it');
    assert.equal(told.session.state.brief, 'A photo editor for my shop');
    assert.equal(told.session.entries.find((one: any) => one.kind === 'brief').files[0].name, 'mock.png', 'the panel keeps the file shown with it');
    assert.equal(told.session.id, mock && begun.body.session, 'the interview opened for the file is the one begun');

    // The agent asks in the channel; the panel hears it as a question.
    const asked = await say(channel, questionBody('Who will use it most?', ['Me alone', 'A small team', 'Anyone'], { name: 'q1', why: 'So the sign-in fits.' }));
    assert.equal(asked.status, 200);
    let now = await until('the question', (one) => one.session.state.open?.id === 'q1');
    assert.deepEqual(now.session.state.open.options, ['Me alone', 'A small team', 'Anyone']);

    // An agent never answers for the person.
    const forged = await fetch(`${factory.url}/api/messages/${asked.body.id}/decide`, { method: 'POST', headers: { authorization: `Bearer ${agent}`, 'content-type': 'application/json' }, body: JSON.stringify({ block: 'q1', choice: 'Anyone' }) });
    assert.equal(forged.status, 403);

    // The person answers by the question's decide, as themselves.
    const answered = await post('/api/answer', { question: 'q1', chosen: ['A small team'], text: 'two of us' });
    assert.equal(answered.status, 200, JSON.stringify(answered.body));
    assert.deepEqual(mw().decided[asked.body.id].map((one: any) => [one.choice, one.comment, one.by]), [['A small team', 'two of us', 'user:standin']]);
    now = await until('the answer', (one) => one.session.state.questions[0]?.answer);
    assert.deepEqual(now.session.state.questions[0].answer.chosen, ['A small team']);
    assert.equal((await post('/api/answer', { question: 'q1', chosen: ['Nobody'] })).status, 409, 'held to the question’s choices');

    // A question of more than four choices: answered in its thread.
    const tools = ['Crop', 'Layers', 'Text', 'Filters', 'Brushes', 'Masks'];
    const many = await say(channel, questionBody('Which tools first?', tools, { name: 'q2', multi: true }));
    await until('the second question', (one) => one.session.state.open?.id === 'q2');
    assert.equal((await post('/api/answer', { question: 'q2', chosen: ['Crop', 'Masks'], text: 'and quick undo' })).status, 200);
    const reply = mw().messages.at(-1);
    assert.deepEqual([reply.thread, reply.body, reply.author], [many.body.id, 'Chose: Crop | Masks\nand quick undo', 'user:standin']);
    now = await until('the second answer', (one) => one.session.state.questions[1]?.answer);
    assert.deepEqual([now.session.state.questions[1].answer.chosen, now.session.state.questions[1].answer.text], [['Crop', 'Masks'], 'and quick undo']);

    // A change of an answer is the decide's next answer; the one before is kept.
    assert.equal((await post('/api/revise', { question: 'q1', chosen: ['Me alone'] })).status, 200);
    assert.equal(mw().decided[asked.body.id].length, 2);
    now = await until('the change', (one) => one.session.state.questions[0].answer.chosen[0] === 'Me alone');
    assert.deepEqual(now.session.state.questions[0].before.map((one: any) => one.chosen), [['A small team']]);

    // What the person says, and what the agent says back, are messages of the channel.
    assert.equal((await post('/api/message', { text: 'It should work offline too.' })).status, 200);
    assert.equal(mw().messages.at(-1).body, 'It should work offline too.');
    await say(channel, 'Noted: offline first.');
    now = await until('the remark', (one) => one.session.state.says.some((said: any) => said.text === 'Noted: offline first.'));
    assert.deepEqual(now.session.entries.filter((one: any) => one.kind === 'message').map((one: any) => one.text), ['It should work offline too.']);

    // Through the panel's own door the agent asks nothing: the channel is where it asks.
    const { code } = (await post('/api/invitation')).body;
    const { credential } = (await post('/api/agent/join', { invitation: code, name: 'Check' })).body;
    const refused = await post('/api/agent/ask', { question: 'Anything else?', options: ['Yes', 'No'] }, credential);
    assert.equal(refused.status, 409);
    assert.match(refused.body.error, /held in the Mythwright channel/);
    // What is not yet the project's (A4) still goes through it, among the channel's in the order said.
    const noted = await post('/api/agent/note', { text: 'A small team, offline first.' }, credential);
    assert.equal(noted.status, 200, JSON.stringify(noted.body));
    now = await until('the note', (one) => one.session.state.notes.length === 1);
    const kinds = now.session.entries.map((one: any) => one.kind);
    assert.ok(kinds.indexOf('note') > kinds.lastIndexOf('say'), 'the note comes after what was said before it');
    assert.deepEqual(now.session.entries.map((one: any) => one.seq), kinds.map((_: unknown, at: number) => at + 1), 'numbered as one');

    // The panel keeps a copy of what the channel said: the interview reads whole with the factory out of reach.
    const id = now.session.id;
    await served.close();
    await factory.close();
    const again = new Store(data).get(id)!;
    assert.equal(again.state.brief, 'A photo editor for my shop');
    assert.equal(again.state.questions.length, 2);
    assert.equal(again.state.notes.length, 1);
  } finally {
    await reader.cancel().catch(() => undefined);
    await served.close().catch(() => undefined);
    await factory.close().catch(() => undefined);
    delete process.env.MW_TOKEN;
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('an interview of files needs no factory, as before, and is the default', () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'channel-'));
  try {
    assert.equal(settings(scratch).interview, 'files');
    const file = join(scratch, 'settings.toml');
    writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
    assert.equal(settings(scratch).interview, 'channel');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/^interview = .*$/m, ''));
    assert.equal(settings(scratch).interview, 'files', 'a settings file from before says files');
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
