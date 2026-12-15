// The agent seen to take what the person said and to be at work on it (argofab-25, shared/atwork.ts): sent before its
// wait hands it over, at work while the server says it is (argofab-39, server/listening.ts), then only seen.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Marks } from '../server/marks.ts';
import type { Heard } from '../server/mythwright.ts';
import { agentWith, withSaid } from '../shared/atwork.ts';

test('what the person said is sent, then at work while the agent is, then seen; answered, nothing is said', () => {
  const said = { seq: 7, answered: false };
  assert.equal(agentWith(said, { read: 6, working: true }), 'sent', 'not yet handed to the agent, whatever it is at work on');
  assert.equal(agentWith(said, { read: 7, working: true }), 'working', 'handed, the agent is at work on it');
  assert.equal(agentWith(said, { read: 9, working: true }), 'working', 'handed with what came after it too');
  assert.equal(agentWith(said, { read: 7, working: false }), 'seen', 'waiting again, or silent too long: seen');
  assert.equal(agentWith({ seq: 7, answered: true }, { read: 7, working: true }), null, 'answered there: nothing to say');
});

test('in a channel the ⏳ of the agent says it: at work on just what it is on, then sent or seen', () => {
  const channel = (atWork: number[], read = 0) => ({ read, working: atWork.length > 0, atWork });
  const said = { seq: 7, answered: false };
  assert.equal(agentWith(said, channel([7])), 'working');
  assert.equal(agentWith(said, channel([5])), 'sent', 'at work on something else');
  assert.equal(agentWith(said, channel([], 9)), 'seen', 'its turn over, it spoke elsewhere since');
  assert.equal(agentWith({ seq: 7, answered: true }, channel([7])), null);
});

test('what an event said of a mark is kept over an older answer still coming', () => {
  const marks = new Marks();
  const by = (did: string, actor = 'agent:one') => ({ topic: 'channel.reaction', data: { id: 'msg_1', emoji: '⏳', did, by: actor } }) as unknown as Heard;
  const there = [{ emoji: '⏳', by: [{ actor: 'agent:one' }] }];
  marks.read('msg_1', there, Date.now());
  assert.ok(marks.has('msg_1', 'one') && !marks.has('msg_1', 'two'));
  const asked = Date.now() - 10;
  assert.equal(marks.heard(by('removed')), true);
  assert.equal(marks.heard(by('removed')), false, 'said again, nothing changes');
  marks.read('msg_1', there, asked);
  assert.equal(marks.has('msg_1', 'one'), false, 'asked before it was taken back: older, and left');
  marks.read('msg_1', there, Date.now() + 1);
  assert.equal(marks.has('msg_1', 'one'), true);
});

test('it is said with the agent\'s name', () => {
  assert.equal(withSaid('sent', 'Claude'), 'Sent to Claude');
  assert.equal(withSaid('seen', 'Claude'), 'Seen by Claude');
  assert.equal(withSaid('working', 'Claude'), 'Claude is at work on it');
});
