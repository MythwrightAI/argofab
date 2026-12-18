// An interview held in a Mythwright project's channel (decision 0030), against the stand-in factory, never one in use:
// the first message makes the project (with no fleet) and its channel and is said there as the person; the agent asks
// there with its own sign-in; the person's answers go by the question's decide (of as many choices as Mythwright allows, a decide of
// more refused as Mythwright refuses it), or in its thread for a `choices` block a channel from before says; the panel
// is told of each as the factory says it, and keeps a copy for when it is out of reach.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { Store } from '../server/store.ts';
import { settings } from '../server/uploads.ts';
import { ROOT } from '../shared/brand.ts';
import { questionBody } from '../shared/fromchannel.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';

test('an interview held in a channel: the brief, the questions and the answers are the channel’s', { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'channel-'));
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const data = join(scratch, 'data');
  mkdirSync(data, { recursive: true });
  settings(data);
  const file = join(data, 'settings.toml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
  const served = await serve({ port: 0, data, mw: join(ROOT, 'test', 'standin-mw.mjs'), mwUrl: factory.url, mwToken: 'standin-token' });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: credential } : {}) }, body: JSON.stringify(body) });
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
    // The brief waits for an agent: nothing is said in the channel until one is there to hear it.
    assert.deepEqual(mw().messages, [], 'held');
    assert.equal(told.channel.held, true);
    assert.equal(told.session.state.brief, 'A photo editor for my shop', 'shown as the first message, waiting');
    assert.equal((await post('/api/message', { text: 'Hello?' })).status, 409, 'nothing else is said before it');
    // An agent of the person's own joins and connects: the brief is said then, as they wrote it.
    const { code } = (await post('/api/invitation')).body;
    const joined = (await (await fetch(`${factory.url}/api/agent/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ invitation: code }) })).json()) as any;
    const listening = new AbortController();
    await fetch(`${factory.url}/api/events`, { headers: { authorization: `Bearer ${joined.token}` }, signal: listening.signal });
    // Released as the agent comes, the brief is said a moment after: waited for until it is in the channel.
    await until('the brief said', (one) => one.channel.held === false && mw().messages.length > 0);
    const first = mw().messages[0];
    assert.deepEqual([first.author, first.body, first.attachments.length], ['user:standin', 'A photo editor for my shop', 1], 'said there as the person, the mockup with it');
    assert.equal(mw().messages.length, 1, 'and nothing else in their name');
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

    // A question of ten choices: a decide too (card argofab-3), answered beside it.
    const tools = ['Crop', 'Layers', 'Text', 'Filters', 'Brushes', 'Masks', 'Curves', 'Healing', 'Export', 'History'];
    const many = await say(channel, questionBody('Which tools first?', tools, { name: 'q2', multi: true }));
    assert.match(many.body.body, /```decide\n/);
    now = await until('the second question', (one) => one.session.state.open?.id === 'q2');
    assert.deepEqual(now.session.state.open.options, tools, 'read with all ten choices');
    const before = mw().messages.length;
    assert.equal((await post('/api/answer', { question: 'q2', chosen: ['Crop', 'History'], text: 'and quick undo' })).status, 200);
    assert.equal(mw().messages.length, before, 'answered by its decide, nothing posted in its thread');
    assert.deepEqual(mw().decided[many.body.id].map((one: any) => [one.choice, one.comment, one.by]), [['Crop | History', 'and quick undo', 'user:standin']]);
    now = await until('the second answer', (one) => one.session.state.questions[1]?.answer);
    assert.deepEqual([now.session.state.questions[1].answer.chosen, now.session.state.questions[1].answer.text], [['Crop', 'History'], 'and quick undo']);

    // More than Mythwright allows, which an agent may write but Mythwright will not have answered: refused in its words.
    const over = Array.from({ length: 101 }, (_, at) => `Choice ${at + 1}`);
    await say(channel, `Which of these?\n\n\`\`\`decide\n${over.join(' | ')}\nname: q3\n\`\`\``);
    await until('the third question', (one) => one.session.state.open?.id === 'q3');
    const tooMany = await post('/api/answer', { question: 'q3', chosen: ['Choice 1'] });
    assert.equal(tooMany.status, 400, JSON.stringify(tooMany.body));
    assert.match(tooMany.body.error, /^Mythwright said: `q3` cannot be answered as it is written: a `decide` block offers 2 to 100 choices, split by `\|`; this one offers 101/);
    assert.equal(mw().decided[mw().messages.at(-1).id], undefined, 'nothing answered');
    assert.equal((await post('/api/answer', { question: 'q3', skipped: true, text: 'Too many to choose from.' })).status, 400, 'nor skipped by it');

    // Asked again in thirty, under headings (argofab-14): drawn as Mythwright read it, and answered from any group.
    const groups = ['Draw', 'Edit', 'Share'].map((name) => ({ name, choices: Array.from({ length: 10 }, (_, at) => `${name} ${at + 1}`) }));
    const thirty = groups.flatMap((one) => one.choices);
    const grouped = await say(channel, questionBody('Which of these?', thirty, { name: 'q3', groups, multi: true }));
    now = await until('the question in groups', (one) => one.session.state.open?.options.length === 30);
    assert.deepEqual([now.session.state.open.id, now.session.state.open.options, now.session.state.open.groups, now.session.state.open.multi], ['q3', thirty, groups, true]);
    assert.equal((await post('/api/answer', { question: 'q3', chosen: ['Draw 2', 'Share 10'] })).status, 200);
    assert.deepEqual(mw().decided[grouped.body.id].map((one: any) => one.choice), ['Draw 2 | Share 10']);
    await until('its answer', (one) => one.session.state.questions[2]?.answer?.chosen.length === 2);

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
    // (It is known there by its Mythwright credential: the next test says how it comes by one.)
    const credential = `Mythwright ${joined.token}`;
    const refused = await post('/api/agent/ask', { question: 'Anything else?', options: ['Yes', 'No'] }, credential);
    assert.equal(refused.status, 409);
    assert.match(refused.body.error, /held in the Mythwright channel/);
    // What is not the project's (its name, the plan, the team) still goes through it, among the channel's in the order said.
    const named = await post('/api/agent/title', { text: 'Photo desk' }, credential);
    assert.equal(named.status, 200, JSON.stringify(named.body));
    now = await until('the name', (one) => one.session.state.title?.text === 'Photo desk');
    const kinds = now.session.entries.map((one: any) => one.kind);
    assert.ok(kinds.indexOf('title') > kinds.lastIndexOf('say'), 'the name comes after what was said before it');
    assert.deepEqual(now.session.entries.map((one: any) => one.seq), kinds.map((_: unknown, at: number) => at + 1), 'numbered as one');

    // The panel keeps a copy of what the channel said: the interview reads whole with the factory out of reach.
    const id = now.session.id;
    await served.close();
    await factory.close();
    const again = new Store(data).get(id)!;
    assert.equal(again.state.brief, 'A photo editor for my shop');
    assert.equal(again.state.questions.length, 3, 'the one of seventeen too, asked and never answered');
    assert.equal(again.state.title?.text, 'Photo desk');
  } finally {
    await reader.cancel().catch(() => undefined);
    await served.close().catch(() => undefined);
    await factory.close().catch(() => undefined);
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

test('the agent’s door is the factory’s: invited as an agent of its own, or started by it on a program found here', { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'channel-'));
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const data = join(scratch, 'data');
  mkdirSync(data, { recursive: true });
  settings(data);
  const file = join(data, 'settings.toml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
  const served = await serve({ port: 0, data, mw: join(ROOT, 'test', 'standin-mw.mjs'), mwUrl: factory.url, mwToken: 'standin-token' });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}, authorization?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const told = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
  // What the panel is told is read again once the factory's event reached it: asked until it holds, briefly.
  const until = async (what: string, holds: (one: any) => boolean) => {
    for (let tries = 0; tries < 200; tries++) {
      const now = await told();
      if (holds(now)) return now;
      await new Promise((done) => setImmediate(done));
      await fetch(`${url}/api/meta`);
    }
    throw new Error(`The panel was never told ${what}.`);
  };
  const mw = () => factory.state as any;
  let stream: AbortController | null = null;
  try {
    // The person's profile, written before they begin: said at the end of the instructions page, never in the channel
    // as their words; the account the panel acts as, read only.
    assert.equal((await post('/api/profile', { name: 'Ada', about: 'Solo creator, new to video editing' })).status, 200);
    assert.deepEqual((await (await fetch(`${url}/api/account`)).json()).account, { name: 'Stand-in', factory: factory.url });
    // Run one for me, before anything is said: what the factory could start, found on this machine.
    assert.deepEqual((await post('/api/programs')).body, { interview: 'channel', programs: [{ name: 'claude', title: 'Claude Code' }], addable: [] });
    assert.equal((await post('/api/begin', { text: 'A level editor' })).status, 200);
    const { project, channel } = (await told()).channel;

    // Bring your own: the template written once, the instructions page made, the agent invited into the project.
    const invited = await post('/api/invitation');
    assert.equal(invited.status, 200, JSON.stringify(invited.body));
    const name = `${project}-interviewer`;
    assert.equal(invited.body.agent, name);
    assert.deepEqual(invited.body.start, [{ name: 'claude', title: 'Claude Code' }], 'what the factory could start, found on this machine');
    assert.match(invited.body.instructions, /mw agent join --url 'http:\/\/127\.0\.0\.1:\d+'/);
    assert.match(invited.body.instructions, /agent connect --wait 110/);
    assert.ok(!invited.body.instructions.includes('standin-token'), 'the person’s credential is in no line');
    // From an app over MCP: the same invitation joined once from a terminal, Mythwright's one MCP tool as that
    // agent, and the first words to say.
    const app = invited.body.app;
    assert.equal(app.join, `printf '%s' 'enrol_standin_${name}' | mw agent join --url '${factory.url}' --program "<the app's name>"`);
    assert.deepEqual(JSON.parse(app.config), { mcpServers: { mythwright: { command: 'mw', args: ['mcp', '--as', name, '--url', factory.url] } } });
    assert.match(app.say, /do not build any of it/);
    assert.match(app.say, /\["page", "show", "[^"]+"\]/);
    assert.match(app.say, /\["agent", "connect", "--wait", "110"\]/, 'a timed wait, which connects it, so the held brief is said to it');
    assert.ok(!JSON.stringify(app).includes('standin-token'), 'nor in the app\'s');
    const template = mw().templates['argofab-interviewer'];
    assert.match(template, /holds = \["projects:read", "projects:write", "channels:read", "channels:write", "board:read", "board:write", "records:read", "records:write", "inbox:read", "inbox:write"\]/);
    assert.doesNotMatch(template, /admin|secrets|agents:write|settings|blueprints|columns/);
    const page = mw().pages[0];
    assert.deepEqual([page.title, page.project], ['Interviewer instructions', project]);
    assert.ok(page.body.includes(`mw --as <you> read ${channel}`), 'its blanks filled');
    assert.ok(page.body.includes(`The interview's agents: \`${name}\`.`), 'the agent named');
    assert.match(page.body, /## About the person\n\nThe person's profile \(written in the panel for every interview, not for this one\): Their name: Ada\. About them, in their words: Solo creator, new to video editing/, 'the profile ends the page');
    assert.ok(!JSON.stringify(mw().messages ?? mw().channels ?? '').includes('Solo creator'), 'and is said in no message');
    mw().templates['argofab-interviewer'] = template.replace('Interviews', 'Kindly interviews');
    assert.equal((await post('/api/invitation')).status, 200);
    assert.match(mw().templates['argofab-interviewer'], /Kindly/, 'a template the person changed is left as it is');
    assert.equal(mw().pages.length, 1, 'the page is made once');

    // It joins as itself; while its stream is open it is connected, and the panel says so.
    const joined = await fetch(`${factory.url}/api/agent/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ invitation: invited.body.code }) });
    const { token } = (await joined.json()) as any;
    stream = new AbortController();
    const events = await fetch(`${factory.url}/api/events`, { headers: { authorization: `Bearer ${token}` }, signal: stream.signal });
    assert.equal(events.status, 200);
    let now = await until('the agent connected', (one) => one.agent?.name === name && one.listening);
    await until('the brief said once it connected', (one) => one.channel.held === false);
    assert.equal(mw().messages[0].body, 'A level editor');
    // The panel's own door knows it by its Mythwright credential, and nobody else by one.
    const noted = await post('/api/agent/title', { text: 'Level editor' }, `Mythwright ${token}`);
    assert.equal(noted.status, 200, JSON.stringify(noted.body));
    assert.equal((await post('/api/agent/title', { text: 'x' }, 'Mythwright standin-token')).status, 401, 'the person’s own credential is no agent’s');
    assert.equal((await post('/api/agent/title', { text: 'x' }, 'Mythwright nonsense')).status, 401);
    // The command line sends it as the factory gave it: the file of an agent it starts, or the one mw agent join kept.
    const config = join(scratch, 'config');
    mkdirSync(join(config, 'mythwright', 'agents', name), { recursive: true });
    const slug = factory.url.toLowerCase().replace('://', '-').replace(/[^a-z0-9.]/g, '-');
    writeFileSync(join(config, 'mythwright', 'agents', name, `${slug}.json`), JSON.stringify({ agent: name, url: factory.url, token }), { mode: 0o600 });
    // (Run beside the server, which answers it in this same process.)
    const cli = (extra: Record<string, string>) =>
      new Promise<{ status: number; stdout: string; stderr: string }>((done) =>
        execFile(process.execPath, [join(ROOT, 'cli', 'main.ts'), 'session', '--url', url], { encoding: 'utf8', env: { PATH: process.env.PATH ?? '', HOME: scratch, ARGOFAB_CONFIG_DIR: join(scratch, 'argofab'), XDG_CONFIG_HOME: config, ...extra } }, (error, stdout, stderr) => done({ status: error ? Number((error as { code?: number }).code ?? 1) : 0, stdout, stderr })),
      );
    const asJoined = await cli({ MW_AGENT: name, MW_URL: factory.url });
    assert.equal(asJoined.status, 0, asJoined.stderr);
    assert.match(asJoined.stdout, new RegExp(`Held in the Mythwright channel ${channel}`));
    writeFileSync(join(scratch, 'token'), token, { mode: 0o600 });
    assert.equal((await cli({ MW_TOKEN_FILE: join(scratch, 'token') })).status, 0);
    stream.abort();
    now = await until('the agent away', (one) => !one.listening);
    assert.ok(now.agent.lastListening, 'with when it left');

    // Or the factory starts it: a slot on a program found here, in the channel, asked to begin by the press.
    assert.equal((await post('/api/begin', { text: 'A sound editor' })).status, 200);
    const second = (await told()).channel;
    const refused = await post('/api/agent-start', { adapter: 'kimi' });
    assert.equal(refused.status, 409);
    assert.match(refused.body.error, /could start claude/);
    const started = await post('/api/agent-start', { adapter: 'claude' });
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const slot = mw().agents.find((one: any) => one.name === started.body.name);
    assert.deepEqual([slot.adapter, slot.project, slot.channel, slot.template], ['claude', second.project, second.channel, 'argofab-interviewer']);
    assert.match(slot.instructions, /Interviewer instructions/);
    const said = mw().messages.filter((one: any) => one.channel === second.channel);
    assert.deepEqual(said.map((one: any) => [one.author, one.body]), [['user:standin', 'A sound editor']], 'the person’s own words give it its first turn, and nothing else is said in their name');
    now = await told();
    assert.deepEqual([now.agent.name, now.listening], [started.body.name, true]);

    // Developer tools (argofab-36): what runs the interview as Mythwright has it, each line opening there.
    await fetch(`${url}/api/profile`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ developer: true }) });
    const hood = (await (await fetch(`${url}/api/devtools`)).json()) as any;
    const kinds = new Set(hood.lines.map((one: any) => one.kind));
    for (const kind of ['entry', 'file', 'message', 'process', 'turn']) assert.ok(kinds.has(kind), `${kind}: ${[...kinds].join(', ')}`);
    const message = hood.lines.find((one: any) => one.kind === 'message');
    assert.equal(message.link, `${factory.url}/channels/${encodeURIComponent(second.channel)}`);
    assert.match(hood.lines.find((one: any) => one.kind === 'process').link, new RegExp(`^${factory.url}/instance/`));
    assert.match(hood.lines.find((one: any) => one.kind === 'turn').title, new RegExp(`^${started.body.name} · chat · done: The brief`));
    assert.deepEqual(hood.lines.map((one: any) => one.at), [...hood.lines.map((one: any) => one.at)].sort().reverse(), 'the newest first');

    // Started by the factory, its ⏳ on the person's words says it is at work on them while its turn runs, and nothing
    // else does (argofab-31): there as the panel reads the channel, and as it is put on and taken off.
    const asked = now.session.entries.find((one: any) => one.kind === 'brief');
    assert.deepEqual(now.atWork, [], 'no turn running');
    const mark = (method: string) => globalThis.fetch(`${factory.url}/api/messages/${asked.message}/reactions`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${factory.agentToken(started.body.name)}` }, body: JSON.stringify({ emoji: '⏳' }) });
    assert.equal((await mark('POST')).status, 200);
    for (const end = Date.now() + 5_000; Date.now() < end && !(await told()).atWork.length; ) await new Promise((done) => setTimeout(done, 20));
    assert.deepEqual((await told()).atWork, [asked.seq], 'at work on what the person said');
    await mark('DELETE');
    for (const end = Date.now() + 5_000; Date.now() < end && (await told()).atWork.length; ) await new Promise((done) => setTimeout(done, 20));
    assert.deepEqual((await told()).atWork, [], 'and not once its turn is over');

    // The models its program offers, as the factory says them; one chosen is set there, for its next turn (argofab-27).
    for (const end = Date.now() + 5_000; Date.now() < end && !(await told()).agent.models.length; ) await new Promise((done) => setTimeout(done, 50));
    assert.deepEqual([(await told()).agent.models, (await told()).agent.model], [['small-1', 'large-2'], 'claude'], 'both offered; its program named while no model is set');
    assert.equal((await post('/api/model', { model: 'huge-3' })).status, 409, 'only one it offers');
    assert.equal((await told()).agent.lists, 'mythwright', 'and asked for there again');
    assert.equal((await post('/api/model', { list: true })).status, 200);
    for (const end = Date.now() + 5_000; Date.now() < end && !(await told()).agent.models.length; ) await new Promise((done) => setTimeout(done, 50));
    assert.deepEqual((await told()).agent.models, ['small-1', 'large-2'], 'the same list, read anew');
    const chosen = await post('/api/model', { model: 'large-2' });
    assert.deepEqual([chosen.status, chosen.body.agent.model, chosen.body.agent.asked], [200, 'large-2', null], JSON.stringify(chosen.body));
    const set = mw().agents.find((one: any) => one.name === started.body.name);
    assert.deepEqual([set.model, set.adapter, set.channel, set.template], ['large-2', 'claude', second.channel, 'argofab-interviewer'], 'set on its slot, and nothing else of it changed');
    assert.ok(!(await told()).session.entries.some((one: any) => one.kind === 'model'), 'and nothing asked of the agent itself');

    // Run one for me chosen before the words: started with them in one request, an invitation made at the same moment
    // kept beside it (each agent brought in is read again as it is written down).
    const [both] = await Promise.all([post('/api/begin', { text: 'A drum editor', start: 'claude' }), new Promise((done) => setTimeout(done, 0)).then(() => post('/api/invitation'))]);
    assert.equal(both.status, 200, JSON.stringify(both.body));
    now = await until('the drum editor’s agents', (one) => one.channel?.project === 'a-drum-editor' && one.agent?.name === 'a-drum-editor-claude-interviewer');
    const drum = mw().agents.filter((one: any) => one.project === 'a-drum-editor').map((one: any) => one.name).sort();
    assert.ok(drum.includes('a-drum-editor-claude-interviewer'), JSON.stringify(drum));
    assert.equal(now.channel.held, false, 'the words said to it');
  } finally {
    stream?.abort();
    await served.close().catch(() => undefined);
    await factory.close().catch(() => undefined);
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('a brief held when the panel’s server starts is said if the agent is in the channel already', { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'channel-'));
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const data = join(scratch, 'data');
  mkdirSync(data, { recursive: true });
  settings(data);
  const file = join(data, 'settings.toml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
  const opts = { port: 0, data, mw: join(ROOT, 'test', 'standin-mw.mjs'), mwUrl: factory.url, mwToken: 'standin-token' };
  let served = await serve(opts);
  let person = await signIn(`http://127.0.0.1:${served.port}`, data);
  let stream: AbortController | null = null;
  const mw = () => factory.state as any;
  try {
    const call = async (path: string) => (await (await person(`http://127.0.0.1:${served.port}${path}`, { method: path === '/api/state' ? 'GET' : 'POST', headers: { 'content-type': 'application/json' }, body: path === '/api/state' ? undefined : JSON.stringify(path === '/api/begin' ? { text: 'A map editor' } : {}) })).json()) as any;
    await call('/api/begin');
    const invited = await call('/api/invitation');
    // The panel's server stops; the agent joins and connects while nobody is there to hear it.
    await served.close();
    const joined = await fetch(`${factory.url}/api/agent/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ invitation: invited.code }) });
    const { token } = (await joined.json()) as any;
    stream = new AbortController();
    assert.equal((await fetch(`${factory.url}/api/events`, { headers: { authorization: `Bearer ${token}` }, signal: stream.signal })).status, 200);
    assert.deepEqual(mw().messages ?? [], [], 'nothing said while the panel was away');
    // Started again, it asks the factory who is in the channel, and says the brief to the agent there.
    served = await serve(opts);
    person = await signIn(`http://127.0.0.1:${served.port}`, data);
    for (let tries = 0; tries < 400 && !(mw().messages ?? []).length; tries++) await new Promise((done) => setTimeout(done, 10));
    assert.deepEqual((mw().messages ?? []).map((one: any) => [one.author, one.body]), [['user:standin', 'A map editor']]);
    const now = await call('/api/state');
    assert.deepEqual([now.listening, now.channel.held], [true, false]);
  } finally {
    stream?.abort();
    await served.close().catch(() => undefined);
    await factory.close().catch(() => undefined);
    rmSync(scratch, { recursive: true, force: true });
  }
});
