// An interview held in a channel (decision 0030) against the real factory test/factory.ts starts, never one in use:
// the first message makes the project with no fleet and a channel in it, said there as the person; an agent brought in
// by an invitation of the project's asks there as itself, by a decide block and by a choices block; the person's
// answers go by the decide and in the thread; and the panel is told each as the factory's events say it. It keeps the
// stand-in's channels (test/standin-channels.mjs) honest.

import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../server/serve.ts';
import { reach } from '../server/mythwright.ts';
import { settings } from '../server/uploads.ts';
import { questionBody } from '../shared/fromchannel.ts';

export async function channelled(factory: string, scratch: string, program: string, said: (line: string) => void): Promise<void> {
  const data = join(scratch, 'channel-data');
  mkdirSync(data, { recursive: true });
  settings(data);
  const file = join(data, 'settings.toml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
  const served = await serve({ port: 0, data, mw: program, mwUrl: factory });
  try {
    const url = `http://127.0.0.1:${served.port}`;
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
    const person = reach(factory).token!;

    const begun = await post('/api/begin', { text: 'A tile map editor for my game' });
    assert.equal(begun.status, 200, JSON.stringify(begun.body));
    const told = await until('the channel', (one) => one.channel && one.session?.state.brief);
    const { project, channel } = told.channel;
    const agents = (await as(person, 'GET', '/api/agents')).body.agents.filter((one: any) => one.project === project);
    assert.deepEqual(agents, [], 'the project has no fleet');
    const first = (await as(person, 'GET', `/api/channels/${channel}/messages`)).body.messages;
    const me = (await as(person, 'GET', '/api/me')).body.actor;
    assert.deepEqual(first.map((one: any) => [one.author, one.body]), [[me, 'A tile map editor for my game']]);
    said(`the first message makes project ${project} with no fleet and its channel, and is said there as the person`);

    // The agent, brought in by an invitation of the project's, asks as itself.
    const invited = await as(person, 'POST', '/api/agent/invite', { name: 'interviewer', project, template: 'helper' });
    assert.equal(invited.status, 200, JSON.stringify(invited.body));
    const joined = await as('', 'POST', '/api/agent/join', { invitation: invited.body.invitation, program: 'check' });
    assert.equal(joined.status, 200, JSON.stringify(joined.body));
    const agent = joined.body.token as string;
    await as(person, 'POST', `/api/channels/${channel}/members`, { actor: `agent:${joined.body.agent}` });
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

    const tools = ['Paint', 'Fill', 'Layers', 'Stamps', 'Rules', 'Export'];
    const many = await as(agent, 'POST', `/api/channels/${channel}/messages`, { body: questionBody('Which tools first?', tools, { name: 'q2', multi: true }) });
    assert.equal(many.status, 200, JSON.stringify(many.body));
    await until('the second question', (one) => one.session.state.open?.id === 'q2');
    assert.equal((await post('/api/answer', { question: 'q2', chosen: ['Paint', 'Export'] })).status, 200);
    const thread = (await as(person, 'GET', `/api/channels/${channel}/messages?thread=${many.body.id}`)).body.messages;
    // (The factory's bot may say under it that the agent has not connected yet: it is the agent's own door, A3.)
    assert.deepEqual(thread.filter((one: any) => one.author === me).map((one: any) => one.body), ['Chose: Paint | Export']);
    await until('the second answer', (one) => one.session.state.questions[1]?.answer?.chosen?.length === 2);
    await as(agent, 'POST', `/api/channels/${channel}/messages`, { body: 'Painting first, then.' });
    await until('the remark', (one) => one.session.state.says.some((each: any) => each.text === 'Painting first, then.'));
    said('a question of more choices is answered in its thread, and a remark is heard, each as the factory says it');
  } finally {
    await served.close();
  }
}
