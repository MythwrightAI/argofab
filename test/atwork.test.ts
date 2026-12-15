// The agent seen to take what the person said and to be at work on it (argofab-25, shared/atwork.ts): sent before its
// wait hands it over, at work from then until it answers, waits again or a wait's time passes, then only seen.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentWith, AT_WORK_MS, changesAt, withSaid } from '../shared/atwork.ts';

const T = Date.parse('2026-12-15T10:00:00Z');
const handed = (seq: number, waiting = false) => ({ read: seq, readAt: new Date(T).toISOString(), waiting });

test('what the person said is sent, then at work, then seen; answered, nothing is said', () => {
  const said = { seq: 7, answered: false };
  assert.equal(agentWith(said, { read: 6, readAt: null, waiting: true }, T), 'sent', 'not yet handed to the agent');
  assert.equal(agentWith(said, handed(7), T + 1000), 'working', 'handed, the agent is at work on it');
  assert.equal(agentWith(said, handed(9), T + 1000), 'working', 'handed with what came after it too');
  assert.equal(agentWith(said, handed(7, true), T + 1000), 'seen', 'waiting again: seen, and no longer at work');
  assert.equal(agentWith(said, handed(7), T + AT_WORK_MS + 1), 'seen', 'an agent that never waits again: seen once a wait\'s time has passed');
  assert.equal(agentWith({ seq: 7, answered: true }, handed(7), T + 1000), null, 'answered there: nothing to say');
  assert.equal(changesAt('working', handed(7)), T + AT_WORK_MS, 'at work gives way to seen at a wait\'s time');
  assert.equal(changesAt('seen', handed(7)), null);
});

test('it is said with the agent\'s name', () => {
  assert.equal(withSaid('sent', 'Claude'), 'Sent to Claude');
  assert.equal(withSaid('seen', 'Claude'), 'Seen by Claude');
  assert.equal(withSaid('working', 'Claude'), 'Claude is at work on it');
});
