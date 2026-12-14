// An earlier answer changed, what the person began with included: each change an entry of its own with what it said
// before, delivered to the agent's wait; the agent asks again an answer that no longer fits, or drops the open
// question, and what was asked again comes up in its order.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { ROOT } from '../shared/brand.ts';
import { describe } from '../cli/print.ts';

test('a changed answer and a changed beginning are kept beside what they said before, and the agent is told', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'changed-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  let credential = '';
  const post = async (path: string, body: unknown = {}) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(path.startsWith('/api/agent/') ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const ok = async (path: string, body: unknown = {}) => {
    const answer = await post(path, body);
    assert.equal(answer.status, 200, `${path}: ${JSON.stringify(answer.body)}`);
    return answer.body;
  };
  const state = async () => ((await (await fetch(`${url}/api/state`)).json()) as any).session.state;
  const wait = async () => (await (await fetch(`${url}/api/agent/wait?timeout=0`, { headers: { authorization: `Bearer ${credential}` } })).json()) as any;
  try {
    credential = (await ok('/api/agent/join', { invitation: (await ok('/api/invitation')).code, name: 'A' })).credential;
    await ok('/api/begin', { text: 'A photo editor' });
    await ok('/api/agent/objectives', { steps: [{ name: 'Editing' }, { name: 'Users' }, { name: 'Platform' }] });
    const [editing, users, platform] = (await state()).steps.map((one: { id: string }) => one.id);
    await ok('/api/agent/step', { step: editing });
    await ok('/api/agent/ask', { question: 'What will you mostly edit?', options: ['Portraits', 'Landscapes'] });
    await ok('/api/answer', { question: 'q1', chosen: ['Portraits'] });
    await ok('/api/agent/step', { step: users });
    await ok('/api/agent/ask', { question: 'Who uses it?', options: ['Me', 'My team'] });
    await ok('/api/answer', { question: 'q2', chosen: ['Me'] });
    await ok('/api/agent/step', { step: platform });
    await ok('/api/agent/ask', { question: 'Which platform?', options: ['Desktop', 'Web'] });
    assert.ok((await state()).done.includes(users));
    await wait();

    // The first message changed, with a question open: it stays open; the change is an entry of its own.
    const rebrief = await ok('/api/rebrief', { text: 'A video editor' });
    assert.deepEqual([rebrief.entry.kind, rebrief.entry.was, rebrief.entry.text], ['rebrief', 'A photo editor', 'A video editor']);
    let now = await state();
    assert.deepEqual([now.brief, now.briefBefore.map((one: { text: string }) => one.text), now.open.id], ['A video editor', ['A photo editor'], 'q3']);
    let waited = await wait();
    assert.deepEqual(waited.entries.map((one: { kind: string }) => one.kind), ['rebrief']);
    const told = describe(waited.entries[0], waited.state, 'argofab');
    assert.ok(told.includes('Before:\n  > A photo editor') && told.includes('Now:\n  > A video editor') && told.includes('reshape the whole interview') && told.includes('(q1, q2)') && told.includes('drop q3'), told);

    // q1 changed: kept with what it said before, and delivered.
    await ok('/api/revise', { question: 'q1', chosen: ['Landscapes'], text: 'mostly clips' });
    now = await state();
    assert.deepEqual(now.questions[0].answer.chosen, ['Landscapes']);
    assert.deepEqual(now.questions[0].before.map((one: { chosen: string[]; by: string }) => [one.chosen, one.by]), [[['Portraits'], 'person']]);
    waited = await wait();
    assert.equal(waited.entries[0].kind, 'revise');
    assert.deepEqual(waited.entries[0].was.chosen, ['Portraits']);

    // The agent asks q2 again, reworded: it waits behind the open q3, its objective reopened; q1 is left as it is.
    assert.equal((await post('/api/agent/reask', { question: 'q2' })).status, 409, 'a reason is needed');
    await ok('/api/agent/reask', { question: 'q2', why: 'A team edits video together', text: 'Who edits the videos?' });
    now = await state();
    assert.deepEqual([now.open.id, now.queue], ['q3', ['q2']]);
    assert.deepEqual([now.questions[1].answer, now.questions[1].reasked, now.questions[1].question], [null, 'A team edits video together', 'Who edits the videos?']);
    assert.deepEqual(now.questions[1].before.map((one: { chosen: string[]; by: string; why: string }) => [one.chosen, one.by, one.why]), [[['Me'], 'agent', 'A team edits video together']]);
    assert.deepEqual(now.reopened, [users], 'the objective it was asked under is reopened');
    assert.ok(!now.done.includes(users), 'and not done');

    // q3 dropped as moot: q2 comes up; answered, its objective is no longer reopened.
    await ok('/api/agent/drop', { question: 'q3', why: 'Video editing is desktop only' });
    now = await state();
    assert.deepEqual([now.open.id, now.queue, now.questions[2].dropped], ['q2', [], 'Video editing is desktop only']);
    await ok('/api/answer', { question: 'q2', chosen: ['My team'] });
    now = await state();
    assert.deepEqual([now.open, now.reopened, now.questions[1].answer.chosen], [null, [], ['My team']]);
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
