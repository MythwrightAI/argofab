// What became of what the person wrote (argofab-73): waiting for an answer until the agent says or does something after
// it, and how long that has been, in words.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unanswered, whileSaid } from '../shared/taken.ts';

test('the last thing written waits until the agent says or does something after it', () => {
  const entries = (...kinds: [string, string][]) => kinds.map(([from, kind], nth) => ({ seq: nth + 1, at: '', from, kind })) as any;
  const of = (...kinds: [string, string][]) => unanswered(entries(...kinds))?.seq ?? null;
  assert.equal(of(['agent', 'ask'], ['person', 'message']), 2);
  assert.equal(of(['person', 'message'], ['person', 'message']), 2, 'the last of several');
  assert.equal(of(['person', 'message'], ['agent', 'note'], ['agent', 'step']), 1, 'a note is not an answer');
  assert.equal(of(['person', 'message'], ['agent', 'say']), null);
  assert.equal(of(['person', 'answer']), null, 'only what was written, not what was pressed');
});

test('a while is said in seconds under two minutes, then in minutes', () => {
  assert.deepEqual([400, 61_000, 119_999, 120_000, 605_000].map(whileSaid), ['a second', '61 seconds', '119 seconds', '2 minutes', '10 minutes']);
});
