// The offer of a simulation (argofab-80): what it says of the tour, and once for a version.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Tour } from '../../moonglass/src/core/tour.ts';
import { tourSaid, unoffered } from '../shared/simulation.ts';

const tour = (stops: number, pace?: number): Tour => ({ steps: Array.from({ length: stops }, (_, at) => ({ title: `Stop ${at}`, ...(at % 2 ? { target: '#a', do: 'press' as const } : {}) })), ...(pace ? { pace } : {}) });

test('the offer says about how long the tour takes and how many stops it has', () => {
  assert.equal(tourSaid(tour(11)), 'About a minute, 11 stops.');
  assert.equal(tourSaid(tour(1)), 'A few seconds, 1 stop.');
  assert.equal(tourSaid(tour(7)), 'About half a minute, 7 stops.');
  assert.equal(tourSaid(tour(12, 12_000)), 'About 3 minutes, 12 stops.');
});

test('a simulation is offered once for a version, and never one played already', () => {
  assert.ok(unoffered('s', 1, [], []));
  assert.ok(!unoffered('s', 1, [], ['s/1']), 'answered already');
  assert.ok(unoffered('s', 2, [{ version: 1 }], ['s/1']), 'a new version is asked of afresh');
  assert.ok(!unoffered('s', 2, [{ version: 2 }], []), 'played already');
  assert.ok(unoffered('t', 1, [], ['s/1']), 'another session has its own');
});
