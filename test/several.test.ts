// More than one choice wherever they go together (argofab-75): what a press makes of what is chosen, the choice that
// stands alone, several taken where one was asked and the agent told so, and the word `ask` gives where choices look alike.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe } from '../cli/print.ts';
import type { Asked, Entry } from '../shared/session.ts';
import { admit, fold, Refused } from '../shared/session.ts';
import { alike, apart, pressed } from '../shared/several.ts';

const KEEP = 'Keep both as they are';

test('a press takes one, or several where several may be, and a choice that stands alone is alone', () => {
  assert.deepEqual(pressed(['a'], 'b', false), ['b']);
  assert.deepEqual(pressed(['a'], 'a', false), []);
  assert.deepEqual(pressed(['a'], 'b', true), ['a', 'b']);
  assert.deepEqual(pressed(['a', 'b'], KEEP, true, [KEEP]), [KEEP]);
  assert.deepEqual(pressed([KEEP], 'b', true, [KEEP]), ['b']);
  assert.equal(apart([KEEP], [KEEP]), null);
  assert.match(apart([KEEP, 'b'], [KEEP]) ?? '', /^"Keep both as they are" stands alone/);
});

test('choices that begin alike are pointed out, small words and single words aside', () => {
  assert.equal(alike([KEEP, 'Change the light look', 'Change the dark look', 'A theme of my own']), 'Change');
  assert.equal(alike(['The web', 'The desktop', 'Both']), null);
  assert.equal(alike(['Solo creators', 'A small team']), null);
  assert.equal(alike(['Small', 'Small', 'Large']), null);
});

test('several may be answered where one was asked, never with one that stands alone, and the agent is told', () => {
  const entries: Entry[] = [];
  const say = (asked: Asked) => {
    const said = admit(fold(entries), asked);
    entries.push({ ...said, seq: entries.length + 1, at: '2026-12-15T12:00:00.000Z' } as Entry);
  };
  say({ kind: 'brief', text: 'A level editor' });
  assert.throws(() => say({ kind: 'ask', question: 'What would you change?', options: ['Light', 'Dark'], alone: ['Both'] }), Refused);
  say({ kind: 'ask', question: 'What would you change?', options: [KEEP, 'Change the light look', 'Change the dark look'], alone: [KEEP] });
  assert.throws(() => say({ kind: 'answer', question: 'q1', chosen: [KEEP, 'Change the dark look'] }), /stands alone/);
  say({ kind: 'answer', question: 'q1', chosen: ['Change the light look', 'Change the dark look'] });
  assert.match(describe(entries.at(-1)!, fold(entries), 'cli'), /chose: Change the light look; Change the dark look\n {2}\(they took 2 where you asked for one: do all of them\)/);
  say({ kind: 'ask', question: 'And where?', options: ['Web', 'Desktop'] });
  say({ kind: 'reword', question: 'q2', text: 'Where will it run?', multi: true });
  assert.deepEqual([fold(entries).open!.multi, fold(entries).open!.alone], [true, []]);
  say({ kind: 'answer', question: 'q2', chosen: ['Web', 'Desktop'] });
  assert.ok(!describe(entries.at(-1)!, fold(entries), 'cli').includes('they took'));
});
