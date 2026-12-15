// What the stage says while the agent works (argofab-76): the agent's list held to its shape, the line at hand, what it
// last did in words, how long this session's waits are and what is usual of them, and what has been settled.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Progress } from '../server/progress.ts';
import { aboutSaid, atHand, clockSaid, didSaid, isLong, settledIn, tasksIn, TasksRefused, usual, waits } from '../shared/waiting.ts';

test('a list is its lines, each waiting, doing or done, and the one at hand is said with how far along it is', () => {
  const tasks = tasksIn('done | Reading your answer\n doing | Choosing the stack \nwaiting | Drawing the choices\n');
  assert.deepEqual(tasks, [{ words: 'Reading your answer', state: 'done' }, { words: 'Choosing the stack', state: 'doing' }, { words: 'Drawing the choices', state: 'pending' }]);
  assert.deepEqual(atHand(tasks), { words: 'Choosing the stack', nth: 2, of: 3 });
  assert.equal(atHand(tasks.slice(2)), null);
  for (const wrong of ['Choosing the stack', 'nearly | Choosing', 'doing | ', `doing | ${'long '.repeat(30)}`, Array(13).fill('done | a').join('\n')]) assert.throws(() => tasksIn(wrong), TasksRefused, wrong.slice(0, 20));
});

test('what it last did is what came to the door, several in a row counted, and the next question ends it', () => {
  const progress = new Progress();
  progress.took();
  assert.equal(didSaid(progress.told().did!), 'Read what you sent');
  for (const what of ['visual', 'visual', 'model', 'visual']) progress.command(what);
  assert.equal(didSaid(progress.told().did!), 'Drew 3 pictures for the next question', 'what says nothing to a person is passed over');
  progress.command('note');
  assert.equal(progress.told().did!.count, 1);
  progress.list(tasksIn('doing | A thing'));
  assert.ok(progress.told().tasksAt);
  progress.command('ask');
  assert.deepEqual(progress.told(), { did: null, tasks: [], tasksAt: null });
});

test('what is usual is this session’s own waits, and nothing is usual before there are three', () => {
  const at = (s: number) => new Date(Date.UTC(2026, 0, 1) + s * 1000).toISOString();
  const entries = [['brief', 0], ['ask', 30], ['answer', 60], ['message', 70], ['say', 75], ['ask', 100], ['answer', 200], ['spec', 320], ['answer', 400]].map(([kind, s], seq) => ({ kind, at: at(s as number), seq })) as any;
  assert.deepEqual(waits(entries), [30_000, 40_000, 120_000], 'from the first thing sent to what came, the one under way left out');
  assert.equal(usual(waits(entries)), 40_000);
  assert.equal(usual([30_000, 40_000]), null);
  assert.deepEqual([isLong(80_000, 20_000), isLong(100_000, 20_000), isLong(170_000, null), isLong(181_000, null)], [false, true, false, true]);
});

test('a while is said as a clock runs and as what is usual', () => {
  assert.deepEqual([0, 38_400, 60_000, 130_000, 720_000].map(clockSaid), ['0 s', '38 s', '1 min', '2 min 10 s', '12 min']);
  assert.deepEqual([4_000, 22_000, 55_000, 240_000].map(aboutSaid), ['a few seconds', 'about 20 seconds', 'about a minute', 'about 4 minutes']);
});

test('what has been settled is what was answered and noted, the newest first, each with its slide', () => {
  const state = {
    steps: [{ id: 'users', name: 'Who it is for', learn: '' }],
    questions: [{ id: 'q1', step: 'users', answer: { chosen: ['Me'], text: 'and friends', skipped: false, seq: 4 } }, { id: 'q2', step: 'users', answer: { chosen: [], text: '', skipped: true, seq: 6 } }, { id: 'q3', step: 'users', answer: { chosen: ['Daily'], text: 'and at night', skipped: false, seq: 7 } }],
    notes: [{ id: 'n1', step: 'users', text: 'Learns  alone', seq: 5 }],
  } as any;
  // The note of q1's answer says what it came to, and stands for it; q3's has none yet.
  assert.deepEqual(settledIn(state), [{ seq: 7, step: 'Who it is for', words: 'Daily; and at night', slide: 'q-q3' }, { seq: 5, step: 'Who it is for', words: 'Learns alone', slide: 'users' }]);
});
