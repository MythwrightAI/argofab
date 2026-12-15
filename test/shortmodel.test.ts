// A model's name beside its agent says no word twice (the owner, 2026-12-14: "we already say claude code ... just fable").
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shortModel } from '../shared/shortmodel.ts';

test('a model sharing the first word of its agent name is shown without it, and kept whole otherwise', () => {
  assert.equal(shortModel('Acme Code', 'Acme Swift 2'), 'Swift 2');
  assert.equal(shortModel('Stand-in agent', 'Stand-in 2.0'), '2.0');
  assert.equal(shortModel('Acme Code', 'Other 3'), 'Other 3');
  assert.equal(shortModel('Acme Code', 'Acme'), 'Acme');
  assert.equal(shortModel('acme code', 'Acme Swift 2'), 'Swift 2');
});
