// The size a page beside a question is laid out at (argofab-74): played against pages of several kinds, each asked what
// it takes in the room it is given until it is settled, as the frame asks it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Size } from '../shared/fitted.ts';
import { refitted, UNFITTED } from '../shared/fitted.ts';

const BOX = { w: 800, h: 400 };
/** Asks a page until nothing changes; where it ended, how it is scaled, and how many times it was laid out. */
function settled(page: (room: Size) => Size, flows = true, box = BOX) {
  let fit = UNFITTED;
  for (let asked = 1; asked <= 12; asked += 1) {
    const room = fit.size ?? box;
    const next = refitted(fit, page(room), room, flows);
    if (next === fit) return { size: fit.size ?? null, by: fit.size ? Math.min(box.w / fit.size.w, box.h / fit.size.h) : 1, asked, took: page(room), room };
    fit = next;
  }
  throw new Error('never settled');
}

test('a page that fits fills the box, and is not scaled', () => {
  assert.deepEqual(settled((room) => ({ w: room.w, h: room.h })).size, null);
  assert.deepEqual(settled(() => ({ w: 300, h: 200 })).size, null);
});

test('one whose words flow is laid out wider in the box’s own shape, larger than as a narrow column', () => {
  // Words that take the same area at any width, three times the box's.
  const flowing = (room: Size) => ({ w: room.w, h: Math.max(room.h, Math.ceil((3 * 800 * 400) / room.w)) });
  const end = settled(flowing);
  assert.ok(end.took.h <= end.room.h + 1, 'all of it is seen');
  assert.ok(Math.abs(end.size!.w / end.size!.h - 2) < 0.02, 'the box’s shape');
  assert.ok(end.by > 0.55 && end.by > 400 / 1200, `larger than a column scaled to fit (${end.by.toFixed(2)})`);
  assert.ok(end.asked <= 4);
});

test('one of a fixed height is seen whole too, in a few tries', () => {
  const end = settled((room) => ({ w: room.w, h: Math.max(room.h, 1600) }));
  assert.ok(end.size!.h >= 1600 && end.by > 0.24 && end.asked <= 6, JSON.stringify(end));
});

test('one with a width of its own, and a drawing, are laid out at the size they say', () => {
  assert.deepEqual(settled(() => ({ w: 1440, h: 900 })).size, { w: 1440, h: 900 });
  assert.deepEqual(settled(() => ({ w: 800, h: 900 }), false).size, { w: 800, h: 900 });
});

test('one that always takes more than it is given ends at a size, and a late word from before is no news', () => {
  let grew = 0;
  const end = settled((room) => ({ w: room.w, h: grew++ < 8 ? room.h + 100 : room.h }));
  assert.ok(end.asked <= 12);
  const first = refitted(UNFITTED, { w: 800, h: 1600 }, BOX, true);
  assert.equal(refitted(first, { w: 800, h: 1700 }, BOX, true), first);
});

test('one that grows after it is settled is given more', () => {
  const first = refitted(UNFITTED, { w: 800, h: 500 }, BOX, true);
  assert.equal(refitted(first, first.size!, first.size!, true), first);
  const more = refitted(first, { w: first.size!.w, h: first.size!.h * 2 }, first.size!, true);
  assert.ok(more.size!.h > first.size!.h * 1.3);
});
