// The glass field's letters on the line's middle whatever the font (ui/fieldfull.ts): how far a font draws the middle
// of its lower-case letters below the line's middle, in whole pixels, from its ascent, descent and x-height.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { letterShift } from '../ui/fieldfull.ts';

test('a font that sits low in its line is moved up by whole pixels; a centred one is not moved', () => {
  // Segoe UI at 17 px: a tall ascent and a short descent, so its letters sit about 3 px low in a 26 px line.
  assert.equal(letterShift(18.34, 4.27, 8.5), 3);
  // A font whose letters' middle is the line's.
  assert.equal(letterShift(16, 6, 10), 0);
});

test('the pill\'s pane glides to another segment, and on from where it is while it glides; never while still', async () => {
  const { glides, glideTo } = await import('../ui/glide.ts');
  assert.equal(glides({ shown: true, other: true, moving: false, still: false }), true);
  assert.equal(glides({ shown: true, other: false, moving: true, still: false }), true, 'a segment that changes size as it is chosen');
  assert.equal(glides({ shown: false, other: true, moving: false, still: false }), false, 'put in place on first paint');
  assert.equal(glides({ shown: true, other: true, moving: false, still: true }), false, 'at once with animations off');
  assert.deepEqual(glideTo({ left: 110, top: 9, width: 80, height: 28 }, { left: 100, top: 9, width: 400, height: 28, clientLeft: 0, clientTop: 0, scrollLeft: 0 }), { left: 10, top: 0, width: 80, height: 28 });
});
