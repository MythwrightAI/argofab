// The offer of a simulation (argofab-80): what it says of the tour, and once for a version.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tourSaid, unoffered } from '../shared/simulation.ts';

test('the offer says how many stops the tour has, and nothing of how long', () => {
  assert.equal(tourSaid({ steps: Array.from({ length: 11 }, () => ({ title: 'A stop' })) }), '11 stops');
  assert.equal(tourSaid({ steps: [{ title: 'One' }] }), '1 stop');
});

test('a simulation is offered once for a version, and never one played already', () => {
  assert.ok(unoffered('s', 1, [], []));
  assert.ok(!unoffered('s', 1, [], ['s/1']), 'answered already');
  assert.ok(unoffered('s', 2, [{ version: 1 }], ['s/1']), 'a new version is asked of afresh');
  assert.ok(!unoffered('s', 2, [{ version: 2 }], []), 'played already');
  assert.ok(unoffered('t', 1, [], ['s/1']), 'another session has its own');
});
