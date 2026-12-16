// Words the person types under an open question with no choice pressed are words, not its answer: the question stays
// open until the agent takes them as its answer, and the step with it (card argofab-29).

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { describe, next } from '../cli/print.ts';
import { serve } from '../server/serve.ts';
import { ROOT } from '../shared/brand.ts';
import { signIn } from './signed.ts';
import type { Asked, Entry } from '../shared/session.ts';
import { admit, fold, Refused } from '../shared/session.ts';

function play(...asked: Asked[]): Entry[] {
  const entries: Entry[] = [
    { kind: 'started', from: 'system', seq: 0, at: 't' },
    { kind: 'brief', from: 'person', text: 'An editor', seq: 1, at: 't' },
  ];
  for (const one of asked) entries.push({ ...admit(fold(entries), one), seq: entries.length, at: 't' } as Entry);
  return entries;
}

const refused = (entries: Entry[], asked: Asked, says: RegExp) => assert.throws(() => admit(fold(entries), asked), (error: unknown) => error instanceof Refused && says.test(error.message));
const look: Asked = { kind: 'ask', question: 'A dark, calm look?', options: ['Yes', 'Change it'] };

test('words under the open question leave it open, kept for the agent to judge, and printed so', () => {
  const entries = play(look, { kind: 'message', text: 'build me an azure themed editor', during: 'q1' });
  const state = fold(entries);
  assert.equal(state.open?.id, 'q1', 'the question stays open');
  assert.equal(state.open?.answer, null);
  assert.deepEqual(state.open?.words, { text: 'build me an azure themed editor', seq: 3 });
  const said = describe(entries.at(-1)!, state, 'argofab');
  assert.match(said, /^The person wrote to you under q1 \(A dark, calm look\?\), with no choice pressed:/);
  assert.match(said, /argofab take q1, --chose/);
  assert.match(said, /A request to change something: do it, show it, then ask q1 again/);
  assert.match(next(entries.slice(-1), state, 'argofab'), /judge what they wrote under it first/);
  // Words with no question named, or under one no longer open, are words with nothing to judge against.
  const plain = play(look, { kind: 'message', text: 'Can it run offline?' }, { kind: 'message', text: 'and this', during: 'q9' });
  assert.equal(fold(plain).open?.words ?? null, null);
  assert.ok(!('during' in plain.at(-1)!), 'a question that is not open is not named');
  assert.match(describe(plain.at(-1)!, fold(plain), 'argofab'), /^The person wrote to you, in the Chat view:/);
});

test('the agent takes the words as the answer, with a choice they name: the question is answered and the next comes', () => {
  const entries = play(look, { kind: 'message', text: 'yes, keep it like that', during: 'q1' }, { kind: 'taken', question: 'q1', chosen: ['Yes'] });
  const state = fold(entries);
  assert.equal(state.open, null);
  assert.deepEqual(state.questions[0]?.answer, { chosen: ['Yes'], text: 'yes, keep it like that', skipped: false, seq: 4 });
  assert.equal(state.questions[0]?.words, null);
  assert.deepEqual(entries.at(-1), { kind: 'taken', from: 'agent', question: 'q1', message: 3, text: 'yes, keep it like that', chosen: ['Yes'], seq: 4, at: 't' });
});

test('nothing is taken that was not written, nor a choice the question does not offer, nor another question', () => {
  refused(play(look), { kind: 'taken', question: 'q1' }, /written nothing under q1/);
  const written = play(look, { kind: 'message', text: 'the blue one', during: 'q1' });
  refused(written, { kind: 'taken', question: 'q1', chosen: ['Blue'] }, /"Blue" is not one of q1's choices/);
  // Several may be taken where one was asked (argofab-75): the words may name two.
  assert.deepEqual((admit(fold(written), { kind: 'taken', question: 'q1', chosen: ['Yes', 'Change it'] }) as { chosen: string[] }).chosen, ['Yes', 'Change it']);
  refused(written, { kind: 'taken', question: 'q2' }, /the open one is q1/);
  // Reworded after a request, the words stay to be judged; answered with a choice, they are gone.
  const reworded = play(look, { kind: 'message', text: 'make it azure', during: 'q1' }, { kind: 'reword', question: 'q1', text: 'Azure, as asked: is that right?' });
  assert.equal(fold(reworded).open?.words?.text, 'make it azure');
  const answered = play(look, { kind: 'message', text: 'make it azure', during: 'q1' }, { kind: 'answer', question: 'q1', chosen: ['Yes'] });
  assert.equal(fold(answered).questions[0]?.words, null);
});

test('through the server: words under the open question go as a message, and the agent takes them', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'words-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  try {
    const { code } = (await post('/api/invitation')).body;
    const credential = (await post('/api/agent/join', { invitation: code, name: 'Stand-in' })).body.credential;
    await post('/api/begin', { text: 'A level editor' });
    await post('/api/agent/ask', { question: 'A dark, calm look?', options: ['Yes', 'Change it'] }, credential);
    const sent = await post('/api/message', { text: 'Yes, keep it like that', during: 'q1' });
    assert.equal(sent.status, 200, JSON.stringify(sent.body));
    assert.equal(sent.body.entry.during, 'q1');
    const taken = await post('/api/agent/take', { question: 'q1', chosen: ['Yes'] }, credential);
    assert.equal(taken.status, 200, JSON.stringify(taken.body));
    assert.deepEqual(taken.body.state.questions[0].answer, { chosen: ['Yes'], text: 'Yes, keep it like that', skipped: false, seq: taken.body.entry.seq });
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
