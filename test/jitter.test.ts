// What the bubbles check (test/browser-jitter.mjs) calls a jitter, with paths made for it (argofab-134): the same on a quiet
// machine and on one that draws ten frames a second, however long the bubbles were followed.

import assert from 'node:assert/strict';
import { test } from 'node:test';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { judged, turns } from './browser-jitter.mjs';

/** A bubble's samples at `fps` for `seconds` of its own time, where it is by `x`, beside content (40 px off) unless said. */
const path = (fps: number, seconds: number, x: (t: number) => number, room: (t: number) => number = () => 40) =>
  Array.from({ length: Math.round(fps * seconds) }, (_, at) => ({ t: at / fps, x: x(at / fps), y: 100, room: room(at / fps) }));

test('a turn is a move back by more than 2 px', () => {
  assert.equal(turns([0, 5, 10, 9, 8.5, 12]), 0, 'a px or so back is none');
  assert.equal(turns([0, 5, 10, 5, 0]), 1);
  assert.equal(turns([0, 5, 0, 5, 0]), 3);
});

test('a bubble that shakes is seen on a quiet machine and on a busy one, and when it shakes only once the question is there', () => {
  for (const fps of [60, 10]) {
    const shakes = judged([['a', path(fps, 5, (t) => 300 + 6 * ((Math.round(t * fps)) % 2))]]);
    assert.equal(shakes.still, false, `${fps} frames a second`);
    assert.ok(shakes.worst.x > 1 && shakes.worst.trace.length > 0);
    const late = judged([['a', path(fps, 6, (t) => (t < 4 ? 300 + 10 * t : 340 + 6 * (Math.round(t * fps) % 2)))]]);
    assert.equal(late.still, false, `late, at ${fps} frames a second`);
  }
});

test('one that meanders, going back once in a while, is right however long it is followed', () => {
  // Back and forth every two seconds: three turns and more over ten seconds, one at most in any second and a half.
  for (const fps of [60, 10]) assert.deepEqual([judged([['a', path(fps, 10, (t) => 300 + 20 * Math.sin((Math.PI * t) / 2))]]).still, judged([['a', path(fps, 10, (t) => 300 + 20 * Math.sin((Math.PI * t) / 2))]]).worst.x], [true, 1]);
});

test('a room that comes and goes is a jitter itself, and a bubble far from the content is not judged', () => {
  assert.equal(judged([['a', path(60, 3, () => 300, (t) => (Math.floor(t * 6) % 2 ? 80 : 20))]]).still, false);
  assert.deepEqual(judged([['far', path(60, 3, (t) => 300 + 6 * (Math.round(t * 60) % 2), () => 400)]]), { followed: 0, worst: null, still: false });
});
