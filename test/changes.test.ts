// What a person asks to have changed (argofab-85): the parts it is about, a list as one text.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aboutParts, changesText, partsSaid } from '../shared/changes.ts';
import type { Asked, Entry } from '../shared/session.ts';
import { admit, fold, Refused } from '../shared/session.ts';

const play = (...asked: Asked[]): Entry[] => {
  const entries = [
    { kind: 'started', from: 'system', seq: 0, at: 't' },
    { kind: 'brief', from: 'person', text: 'An editor', seq: 1, at: 't' },
  ] as Entry[];
  for (const one of asked) entries.push({ ...admit(fold(entries), one), seq: entries.length, at: 't' } as Entry);
  return entries;
};

test('a list of changes is one entry: its items, numbered in its words, and the parts it is about', () => {
  const entries = play({ kind: 'spec', text: '# One' }, { kind: 'prototype', html: '<p>one</p>' }, { kind: 'changes', version: 1, items: ['Larger tiles', ' Add a minimap '], parts: ['prototype', 'spec'] });
  const last = entries.at(-1)!;
  assert.ok(last.kind === 'changes');
  assert.deepEqual([last.text, last.items, last.parts], ['1. Larger tiles\n2. Add a minimap', ['Larger tiles', 'Add a minimap'], ['spec', 'prototype']]);
  assert.equal(changesText(['One alone']), 'One alone');
  assert.equal(partsSaid(['spec', 'prototype', 'plan'], { spec: 2, prototype: 3 }), 'the spec (version 2), the prototype (version 3) and the plan');
  const spec = fold(play({ kind: 'spec', text: '# One' }));
  for (const [parts, why] of [[['prototype'], /no prototype yet/], [['plan'], /no plan yet/], [['moon'], /the spec, the prototype or the plan/]] as const) assert.throws(() => admit(spec, { kind: 'changes', version: 1, items: ['x'], parts: [...parts] }), (error: Error) => error instanceof Refused && why.test(error.message));
  assert.throws(() => admit(spec, { kind: 'changes', version: 1, items: [], parts: ['spec'] }), Refused, 'nothing to change');
});

test('an entry from before its parts were said is about the one word it has', () => {
  assert.deepEqual(aboutParts({ about: 'both' }), ['spec', 'prototype']);
  assert.deepEqual(aboutParts({}), ['spec']);
});
