// An interview held in a channel (decision 0030) against the real factory test/factory.ts starts, never one in use:
// the first message makes the project with no fleet and a channel in it, said there as the person; an agent brought in
// by an invitation of the project's asks there as itself, by decide blocks of three, of ten and of thirty choices in groups; the person's
// answers go by each decide; and the panel is told each as the factory's events say it. It keeps the
// stand-in's channels (test/standin-channels.mjs) honest.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { settings } from '../server/uploads.ts';
import { questionBody } from '../shared/fromchannel.ts';
import { APPROVE_BLOCK } from '../server/projected.ts';
import { HOLDS, templateText } from '../server/channelled.ts';
import { keyFile } from '../server/mythwright.ts';
import { mythwrightAgent } from '../cli/asagent.ts';

/** The credential `mw agent join` kept for an agent, read as `argofab --as` reads it. */
function mythwrightAgentOf(name: string, factory: string): string {
  const was = process.env.MW_URL;
  process.env.MW_URL = factory;
  try {
    const token = mythwrightAgent(name);
    assert.ok(token, `mw agent join kept no credential for ${name} where argofab looks`);
    return token;
  } finally {
    if (was === undefined) delete process.env.MW_URL;
    else process.env.MW_URL = was;
  }
}

export async function channelled(factory: string, scratch: string, program: string, said: (line: string) => void, person: string, grant: () => void, panelKey: string): Promise<void> {
  const data = join(scratch, 'channel-data');
  mkdirSync(data, { recursive: true });
  settings(data);
  const file = join(data, 'settings.toml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
  const served = await serve({ port: 0, data, mw: program, mwUrl: factory });
  try {
    const url = `http://127.0.0.1:${served.port}`;
    const fetch = await signIn(url, data);
    const post = async (path: string, body: unknown) => {
      const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      return { status: response.status, body: (await response.json()) as any };
    };
    const state = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
    const until = async (what: string, test: (told: any) => boolean) => {
      for (let tries = 0; tries < 100; tries++) {
        const told = await state();
        if (test(told)) return told;
        await new Promise((done) => setTimeout(done, 100));
      }
      throw new Error(`waited in vain for ${what}; the panel was told ${JSON.stringify((await state()).session?.entries ?? null).slice(0, 800)}`);
    };
    // The factory asked as somebody: the person (signed in at the scratch home), or the agent by its own credential.
    const as = async (token: string, method: string, path: string, body?: unknown) => {
      const response = await fetch(factory + path, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await response.text();
      return { status: response.status, body: (text ? JSON.parse(text) : {}) as any };
    };

    const begun = await post('/api/begin', { text: 'A tile map editor for my game' });
    assert.equal(begun.status, 200, JSON.stringify(begun.body));
    const told = await until('the channel', (one) => one.channel && one.session?.state.brief);
    const { project, channel } = told.channel;
    const agents = (await as(person, 'GET', '/api/agents')).body.agents.filter((one: any) => one.project === project);
    assert.deepEqual(agents, [], 'the project has no fleet');
    const me = (await as(person, 'GET', '/api/me')).body.actor;
    const messages = async () => (await as(person, 'GET', `/api/channels/${channel}/messages`)).body.messages.map((one: any) => [one.author, one.body]);
    assert.deepEqual(await messages(), [], 'the brief is held until an agent is there to hear it');
    said(`the first message makes project ${project} with no fleet and its channel, and is held for the agent`);

    // The agent, brought in from the panel: the template written, the instructions page made, the agent invited; it
    // joins with mw as itself, and listens with connect --wait.
    // A template an earlier panel wrote (before the prototype was the project's file) is written again as it is now.
    // Saving it is the factory's owner's, never the panel's key's: the panel says to grant again, which saves it as the
    // person.
    const earlier = await as(person, 'PUT', '/api/agent/templates/argofab-interviewer', { text: templateText(HOLDS.filter((one) => one !== 'projects:write')) });
    assert.equal(earlier.status, 200, JSON.stringify(earlier.body));
    const refused = await post('/api/invitation', {});
    assert.equal(refused.status, 409, JSON.stringify(refused.body));
    assert.match(refused.body.error, /The interviewer's template \(argofab-interviewer\) is not in Mythwright as this panel needs it, and saving one is its owner's: grant again, as you \(.* grant --factory http.*\), which saves it\./);
    grant();
    const invited = await post('/api/invitation', {});
    assert.equal(invited.status, 200, JSON.stringify(invited.body));
    const name = invited.body.agent as string;
    const template = (await as(person, 'GET', `/api/agent/templates/argofab-interviewer`)).body.template;
    assert.ok(template, 'the template is the factory’s');
    assert.match(String(template.text), /"projects:write"/, 'the earlier panel’s template is written again with what the prototype needs');
    const env = { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: process.env.HOME ?? '' };
    const run = (args: string[], input?: string) =>
      new Promise<{ code: number; out: string; err: string }>((done) => {
        const child = spawn(program, args, { env, stdio: ['pipe', 'pipe', 'pipe'] });
        let out = '';
        let err = '';
        child.stdout.on('data', (part: Buffer) => (out += part.toString()));
        child.stderr.on('data', (part: Buffer) => (err += part.toString()));
        child.on('close', (code) => done({ code: code ?? 1, out, err }));
        child.stdin.end(input ?? '');
      });
    const joinedBy = await run(['agent', 'join', '--url', factory, '--program', 'check'], invited.body.code);
    assert.equal(joinedBy.code, 0, joinedBy.err);
    const page = await run(['--as', name, 'page', 'show', invited.body.version.replace(/^page /, ''), '--url', factory]);
    assert.equal(page.code, 0, page.err);
    assert.match(page.out, new RegExp(`read ${channel}`), 'the instructions page names its channel');
    said('the panel writes the template and the instructions page, and the agent joins with mw agent join and reads it');
    const agent = mythwrightAgentOf(name, factory);
    // Listening: connect --wait hears what the person says next, and the panel says it is connected meanwhile.
    const listening = run(['--as', name, 'agent', 'connect', '--wait', '30', '--url', factory]);
    await until('the agent connected', (one) => one.agent?.name === name && one.listening);
    // How the panel asks who is there when it starts or reaches the factory again (the stand-in says it alike).
    const standing = (await as(person, 'GET', '/api/agents')).body.agents.find((one: any) => one.name === name)?.external;
    // (Connected, or just away again once the brief it waited for was said: the wait ends on the first line.)
    assert.ok(typeof standing?.connected === 'number' || typeof standing?.last_connected === 'number', `the factory says neither since when it is connected nor when it last was: ${JSON.stringify(standing)}`);
    const heard = await listening;
    assert.equal(heard.code, 0, heard.err);
    assert.match(heard.out, /A tile map editor for my game/);
    assert.deepEqual(await messages(), [[me, 'A tile map editor for my game']], 'said as the person wrote it, and nothing else in their name');
    said('the agent connecting with mw agent connect --wait is what says the brief, which it hears as its first line');
    assert.equal((await post('/api/message', { text: 'Are you there?' })).status, 200);
    // The panel's own door knows it by its Mythwright credential.
    const noted = await fetch(`${url}/api/agent/title`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Mythwright ${agent}` }, body: JSON.stringify({ text: 'Tile maps' }) });
    assert.equal(noted.status, 200, await noted.text());
    const asked = await as(agent, 'POST', `/api/channels/${channel}/messages`, { body: questionBody('Who will use it most?', ['Me alone', 'A small team', 'Anyone'], { name: 'q1', why: 'So the sign-in fits.' }) });
    assert.equal(asked.status, 200, JSON.stringify(asked.body));
    assert.equal((await as(agent, 'POST', `/api/messages/${asked.body.id}/decide`, { block: 'q1', choice: 'Anyone' })).status, 403, 'an agent never answers for a person');
    await until('the question', (one) => one.session.state.open?.id === 'q1');
    const answered = await post('/api/answer', { question: 'q1', chosen: ['A small team'], text: 'two of us' });
    assert.equal(answered.status, 200, JSON.stringify(answered.body));
    const decided = (await as(person, 'GET', `/api/messages/${asked.body.id}/decided`)).body.blocks[0];
    assert.deepEqual([decided.answer.choice, decided.history[0].comment, decided.history[0].by], ['A small team', 'two of us', me]);
    await until('the answer', (one) => one.session.state.questions[0]?.answer?.chosen?.[0] === 'A small team');
    said('a question in a decide block is heard by the panel, and answered beside its message as the person');

    // Ten choices: a decide too (card argofab-3).
    const tools = ['Paint', 'Fill', 'Layers', 'Stamps', 'Rules', 'Export', 'Erase', 'Select', 'Zoom', 'Grid'];
    const many = await as(agent, 'POST', `/api/channels/${channel}/messages`, { body: questionBody('Which tools first?', tools, { name: 'q2', multi: true }) });
    assert.equal(many.status, 200, JSON.stringify(many.body));
    await until('the second question', (one) => one.session.state.open?.id === 'q2');
    assert.equal((await post('/api/answer', { question: 'q2', chosen: ['Paint', 'Grid'] })).status, 200);
    const tenDecided = (await as(person, 'GET', `/api/messages/${many.body.id}/decided`)).body.blocks[0];
    assert.deepEqual([tenDecided.choices.length, tenDecided.history[0].by], [10, me]);
    await until('the second answer', (one) => one.session.state.questions[1]?.answer?.chosen?.length === 2);
    // Thirty under headings, and one more than Mythwright allows (argofab-14).
    const groups = ['Draw', 'Edit', 'Share'].map((name) => ({ name, choices: Array.from({ length: 10 }, (_, at) => `${name} ${at + 1}`) }));
    const thirty = groups.flatMap((one) => one.choices);
    const long = await as(agent, 'POST', `/api/channels/${channel}/messages`, { body: questionBody('Which of these as well?', thirty, { name: 'q3', groups, multi: true }) });
    assert.equal(long.status, 200, JSON.stringify(long.body));
    const drawn = await until('the question in groups', (one) => one.session.state.open?.id === 'q3');
    assert.deepEqual([drawn.session.state.open.options, drawn.session.state.open.groups], [thirty, groups]);
    const picked = await post('/api/answer', { question: 'q3', chosen: ['Draw 2', 'Share 10'] });
    assert.equal(picked.status, 200, JSON.stringify(picked.body));
    assert.deepEqual((await as(person, 'GET', `/api/messages/${long.body.id}/decided`)).body.blocks[0].answer.chosen, ['Draw 2', 'Share 10']);
    await until('its answer', (one) => one.session.state.questions[2]?.answer?.chosen?.length === 2);
    const most = (await as(person, 'GET', '/api/decide/settings')).body.settings.find((one: any) => one.name === 'decide.most').value as number;
    await as(agent, 'POST', `/api/channels/${channel}/messages`, { body: questionBody('And of these?', Array.from({ length: most + 1 }, (_, at) => `Choice ${at + 1}`), { name: 'q4' }) });
    await until('the question past the most', (one) => one.session.state.open?.id === 'q4');
    const over = await post('/api/answer', { question: 'q4', chosen: ['Choice 1'] });
    assert.equal(over.status, 400, JSON.stringify(over.body));
    assert.match(over.body.error, new RegExp(`^Mythwright said: .*offers 2 to ${most} choices.*this one offers ${most + 1}`));
    await as(agent, 'POST', `/api/channels/${channel}/messages`, { body: questionBody('And of these?', ['Yes', 'No'], { name: 'q4' }) });
    await until('the question said again in two', (one) => one.session.state.open?.options.length === 2);
    assert.equal((await post('/api/answer', { question: 'q4', chosen: ['Yes'] })).status, 200);
    said(`thirty choices under headings are drawn as the factory read them and answered from two groups, and ${most + 1} are refused in its words`);
    await as(agent, 'POST', `/api/channels/${channel}/messages`, { body: 'Painting first, then.' });
    await until('the remark', (one) => one.session.state.says.some((each: any) => each.text === 'Painting first, then.'));
    said('a question of ten choices is a decide answered beside its message, and a remark is heard, each as the factory says it');

    // A4: the objectives, the spec, the prototype and the pins are the project's, written by the agent with mw.
    const mwAs = async (args: string[], input?: string) => {
      const done = await run(['--as', name, ...args, '--url', factory], input);
      assert.equal(done.code, 0, `mw ${args.join(' ')}: ${done.err}`);
      return done.out;
    };
    await mwAs(['record', 'add', project, 'objectives', 'title=Who uses it', 'step=users', 'learn=Who it is for', 'order=1', 'notes=Two people, offline.']);
    await until('the objectives', (one) => one.session.state.steps.map((step: any) => step.id).join() === 'users' && one.session.state.notes.some((note: any) => note.text === 'Two people, offline.'));
    assert.equal((await post('/api/steps', { steps: [{ id: 'users', name: 'Who uses it', learn: 'Who it is for and where' }] })).status, 200);
    const objective = (await as(person, 'GET', `/api/collections/${project}/objectives/records`)).body.records[0];
    assert.deepEqual([objective.data.learn, objective.edited_by], ['Who it is for and where', panelKey], 'the person’s change from the panel is said in the table as the panel’s key, which Mythwright names');
    said('the objectives are the project’s table, written by the agent with mw record and by the person from the panel');
    const body = (words: string) => `${APPROVE_BLOCK}\n\n# Tile Forge\n\n${words}`;
    const made = JSON.parse(await mwAs(['page', 'make', 'Spec', '--project', project, '--body', body('Version one.'), '--json']));
    const specPage = String(made.id ?? made.page?.id);
    await until('the spec', (one) => one.session.state.spec?.version === 1);
    await mwAs(['record', 'set', specPage, `body=${body('Version two.')}`]);
    await until('the spec revised', (one) => one.session.state.spec?.version === 2);
    writeFileSync(join(scratch, 'map.png'), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const attached = JSON.parse(await mwAs(['record', 'attach', specPage, join(scratch, 'map.png'), '--json']));
    const figureId = String(attached.id ?? attached[0]?.id ?? attached.attached?.[0]?.id);
    await mwAs(['record', 'set', specPage, `body=${body(`Version two.\n\n![The map](attachment:${figureId})`)}`]);
    const withFigure = await until('the spec with its figure', (one) => one.session.state.spec?.version === 3);
    assert.deepEqual(withFigure.session.state.spec.figures, ['map.png']);
    assert.equal((await fetch(`${url}/api/figures/${withFigure.session.id}/3/map.png`)).status, 200, 'the page’s picture is the spec’s figure');
    said('the spec is the project’s page Spec, made with mw page make and revised with mw record set, each revision a version, its figures the page’s own pictures');
    await mwAs(['file', 'write', project, 'prototype/index.html'], '<p>one</p>');
    await until('the prototype', (one) => one.session.state.prototype?.version === 1);
    said('the prototype is the project’s file, written with mw file write');
    assert.equal((await post('/api/pin', { target: 'prototype', x: 0.5, y: 0.5, view: 'main', text: 'Bigger' })).status, 200);
    const pin = (await as(person, 'GET', `/api/collections/${project}/pins/records`)).body.records[0];
    await mwAs(['record', 'comment', pin.id, 'Made it bigger.']);
    await until('the reply on the pin', (one) => one.session.state.pins[0]?.thread.length === 2);
    said('a pin is a row the person puts in the project’s table pins, answered by the agent with mw record comment');
    // The agent's ⏳ on the person's comment is told to the panel as it is put there and as it is taken off (argofab-31).
    assert.equal((await post('/api/pin-reply', { pin: 'p1', text: 'Bigger still' })).status, 200);
    const comment = (await until('the person’s comment', (one) => one.session.state.pins[0]?.thread.length === 3)).session.state.pins[0].thread[2].seq;
    const line = (await as(person, 'GET', `/api/records/${pin.id}/history`)).body.history.filter((one: any) => one.topic === 'record.commented').at(-1);
    await mwAs(['react', pin.id, String(line.seq), '⏳']);
    await until('the agent at work on the comment', (one) => one.atWork?.join() === String(comment));
    await mwAs(['unreact', pin.id, String(line.seq), '⏳']);
    await until('the agent done with it', (one) => one.atWork === null);
    said('the agent’s ⏳ on a pin’s comment, put with mw react, is told to the panel as it comes and as it goes');
    // A file sent with a reply is attached to the pin's row, where the agent reads it (argofab-51).
    const sentFile = ((await (await fetch(`${url}/api/files?name=palette.png&type=image/png`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: new Uint8Array([137, 80, 78, 71]) })).json()) as any).file.id;
    const withFile = await post('/api/pin-reply', { pin: 'p1', text: 'These colours', files: [sentFile] });
    assert.equal(withFile.status, 200, JSON.stringify(withFile.body));
    const onRow = await as(agent, 'GET', `/api/records/${pin.id}/attachments`);
    assert.equal(onRow.body.attachments?.[0]?.name, 'palette.png', JSON.stringify(onRow.body));
    await until('the file with the reply', (one) => one.session.state.pins[0]?.thread.at(-1)?.files?.[0]?.name === 'palette.png');
    said('a file sent with a comment is attached to the pin’s row, read there by the agent and shown in the thread');
    const refusedApprove = await as(agent, 'POST', `/api/pages/${specPage}/decide`, { block: 'approve', choice: 'Approve' });
    assert.equal(refusedApprove.status, 403, 'an agent never approves for the person');
    const approved = await post('/api/approve', { version: 3, prototype: 1 });
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    await until('the approval', (one) => one.session.state.phase === 'approved' && one.session.state.approved === 3);
    said('Approve is the Spec page’s decide block, pressed as the person, and read back as the approval of version 3');

    // Or the factory starts it, on its built-in assistant (no agent's real program): a slot of the project, in its
    // channel, from the template, asked to begin by the press.
    assert.equal((await post('/api/begin', { text: 'A sound editor' })).status, 200);
    const second = (await until('the second channel', (one) => one.channel && one.channel.channel !== channel)).channel;
    const marked: number[][] = [];
    const watching = setInterval(() => void state().then((one) => one.atWork?.length && marked.push(one.atWork), () => undefined), 20);
    const started = await post('/api/agent-start', { adapter: 'builtin' });
    assert.equal(started.status, 200, JSON.stringify(started.body));
    const slot = (await as(person, 'GET', '/api/agents')).body.agents.find((one: any) => one.name === started.body.name);
    assert.ok(slot && slot.project === second.project, JSON.stringify(slot));
    const opening = (await as(person, 'GET', `/api/channels/${second.channel}/messages`)).body.messages.filter((one: any) => one.author === me);
    assert.deepEqual(opening.map((one: any) => one.body), ['A sound editor'], 'its first turn is the person’s own words');
    said('the factory starts the agent as a slot of the project, from the template, in its channel');
    // Its first turn is taken, and its answer said in the channel, as itself: the factory's own, not the panel's.
    const replied = await until('the started agent’s reply', (one) => one.channel?.channel === second.channel && one.session.state.says.length > 0);
    const reply = (await as(person, 'GET', `/api/channels/${second.channel}/messages`)).body.messages.find((one: any) => one.author === `agent:${started.body.name}`);
    assert.ok(reply && reply.body.trim(), `the started agent said nothing as itself: ${JSON.stringify(replied.session.state.says)}`);
    said('the started agent takes the brief as its first turn and replies in the channel as itself');
    await until('its turn over', (one) => one.atWork?.length === 0);
    clearInterval(watching);
    // std/agent-reactions, which Mythwright runs for it; a turn may be over between two looks, so this is only said.
    said(`its own ⏳ is gone as its turn ends (seen on the person’s words meanwhile: ${marked.length ? 'yes' : 'no, the turn was too short'})`);
    // The model menu's two requests (argofab-27), with the panel's own key: the models its program offers, and one set on
    // it, the rest of the slot left as it was.
    const key = readFileSync(keyFile(factory), 'utf8').trim();
    const offers = await as(key, 'GET', '/api/providers/builtin/models');
    assert.ok(offers.status === 200 && Array.isArray(offers.body.models), `the models a program offers: ${offers.status} ${JSON.stringify(offers.body)}`);
    const changed = await as(key, 'POST', '/api/agents', { name: started.body.name, model: 'a-model' });
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
    const now = (await as(person, 'GET', '/api/agents')).body.agents.find((one: any) => one.name === started.body.name);
    assert.deepEqual([now.model, now.project, now.adapter], ['a-model', slot.project, slot.adapter], JSON.stringify(now));
    said(`the panel's key reads the models a program offers (${JSON.stringify(offers.body.models).slice(0, 200)}) and sets one on the agent, its project and program kept`);
  } finally {
    await served.close();
  }
}
