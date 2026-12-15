// Things that hold things, laid out with the links between them (shared/frames.ts, argofab-89).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Box, FrameLink, FrameThing, Laid } from '../shared/frames.ts';
import { inOrder, layAlone, layLevel, levelsOf, treeOf } from '../shared/frames.ts';

const thing = (id: string, of = '', kind = 'card'): FrameThing => ({ id, of, kind });
const link = (from: string, to: string, kind = 'waits'): FrameLink => ({ from, to, kind });
const sizes = { big: () => ({ width: 270, height: 190 }), card: () => ({ width: 150, height: 44 }), small: { width: 176, height: 96 }, head: 48 };

// Three big ones; the bench and the kernels wait on each other through their parts, two one way and one the other.
const THINGS = [thing('bench'), thing('kernels'), thing('lessons'), thing('b1', 'bench'), thing('b2', 'bench'), thing('b3', 'bench'), thing('k1', 'kernels'), thing('k2', 'kernels'), thing('k3', 'kernels'), thing('l1', 'lessons'), thing('l2', 'lessons'), thing('l3', 'lessons')];
const LINKS = [link('k1', 'b1'), link('k2', 'b2'), link('b3', 'k3'), link('b1', 'b2'), link('b1', 'b3'), link('k1', 'k2'), link('b2', 'l1'), link('k1', 'l2'), link('l1', 'l2'), link('l2', 'l3', 'teaches')];

const apart = (laid: Laid) => {
  const over: string[] = [];
  const holds = (a: Box, b: Box): boolean => {
    for (let at: Box | undefined = b; at; at = laid.boxes.find((one) => one.id === at!.of)) if (at.of === a.id) return true;
    return false;
  };
  laid.boxes.forEach((a, at) =>
    laid.boxes.slice(at + 1).forEach((b) => {
      const crosses = a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
      if (crosses && !holds(a, b) && !holds(b, a)) over.push(`${a.id}/${b.id}`);
    }),
  );
  return over;
};

test('the first level is the biggest alone, one arrow for all that waits between two, and the lighter way of two goes back', () => {
  const laid = layLevel(THINGS, LINKS, 1, sizes);
  assert.deepEqual(laid.boxes.map((one) => [one.id, one.as]).sort(), [['bench', 'big'], ['kernels', 'big'], ['lessons', 'big']]);
  const said = laid.links.map((one) => [one.from, one.to, one.pairs.length, one.back, one.implied]);
  assert.deepEqual(said.sort(), [['bench', 'kernels', 1, true, false], ['bench', 'lessons', 1, false, false], ['kernels', 'bench', 2, false, false], ['kernels', 'lessons', 1, false, true]]);
  assert.deepEqual(apart(laid), []);
});

test('the next opens each into a frame with its parts whole inside it, over nothing else', () => {
  const laid = layLevel(THINGS, LINKS, 2, sizes);
  assert.equal(laid.boxes.length, THINGS.length);
  assert.deepEqual(apart(laid), []);
  for (const one of laid.boxes.filter((each) => each.of)) {
    const frame = laid.boxes.find((each) => each.id === one.of)!;
    assert.equal(frame.as, 'frame');
    assert.ok(one.x >= frame.x && one.y >= frame.y + sizes.head - 1 && one.x + one.width <= frame.x + frame.width && one.y + one.height <= frame.y + frame.height, `${one.id} in ${frame.id}`);
  }
  // At rest the links inside a frame, and one line from frame to frame as on the level over it; each part's own to
  // another frame is there to be lit with it.
  const named = (as: string) => laid.links.filter((one) => one.as === as).map((one) => `${one.from}>${one.to}`).sort();
  assert.deepEqual(named('inside'), ['b1>b2', 'b1>b3', 'k1>k2', 'l1>l2', 'l2>l3']);
  assert.deepEqual(named('sum'), layLevel(THINGS, LINKS, 1, sizes).links.map((one) => `${one.from}>${one.to}`).sort());
  assert.deepEqual(named('across'), ['b2>l1', 'b3>k3', 'k1>b1', 'k1>l2', 'k2>b2']);
  assert.ok(laid.links.every((one) => one.as !== 'across' || one.implied));
  assert.equal(laid.links.find((one) => one.to === 'l3')!.pairs[0]!.kind, 'teaches', "a link keeps the kind the app gave it");
});

/** The straight stretches of a path made of them, its round corners as their two ends. */
const stretches = (path: string) => {
  const points = [...path.matchAll(/([MLQHV])([^A-Z]*)/g)].reduce<[number, number][]>((all, [, way, said]) => {
    const at = said!.trim().split(/\s+/).map(Number);
    const [x, y] = all.at(-1) ?? [0, 0];
    all.push(way === 'H' ? [at[0]!, y] : way === 'V' ? [x, at[0]!] : [at.at(-2)!, at.at(-1)!]);
    return all;
  }, []);
  return points.slice(1).map((to, at) => [points[at]!, to] as const);
};

/** Every line begins and ends at the edge of the box it joins, within it. */
const ended = (laid: Laid) => {
  const at = new Map(laid.boxes.map((one) => [one.id, one]));
  for (const one of laid.links) {
    const numbers = one.path.replace(/([HV])([^A-Z]*)/g, '').match(/-?[\d.]+/g)!.map(Number);
    const on = (box: Box, x: number, y: number) => x >= box.x - 2 && x <= box.x + box.width + 2 && y >= box.y - 2 && y <= box.y + box.height + 2;
    assert.ok(on(at.get(one.from)!, numbers[0]!, numbers[1]!), `${one.key} begins at ${one.from}`);
    if (!/[HV][^A-Z]*$/.test(one.path)) assert.ok(on(at.get(one.to)!, numbers.at(-2)!, numbers.at(-1)!), `${one.key} ends at ${one.to}: ${numbers.slice(-2)} in ${JSON.stringify(at.get(one.to))}`);
  }
};

test('many parts with many links in a frame stand in rows there, each line from edge to edge of what it joins, nothing over anything', () => {
  const things = Array.from({ length: 6 }, (_, at) => thing(`g${at}`)).concat(Array.from({ length: 50 }, (_, at) => thing(`p${at}`, `g${at % 6}`)));
  const links = Array.from({ length: 70 }, (_, at) => [at % 43, (at % 43) + [6, 12, 6, 1, 18][at % 5]!] as const).filter(([, to]) => to < 50).map(([from, to]) => link(`p${from}`, `p${to}`));
  for (const room of [{ width: 1919, height: 940 }, { width: 1280, height: 660 }]) {
    const laid = layLevel(things, links, 2, { ...sizes, room });
    assert.deepEqual(apart(laid), []);
    ended(laid);
    // Each big one opened where it stood on the level over it.
    const order = (one: Laid) => [...one.boxes].filter((box) => !box.of).sort((a, b) => a.y - b.y || a.x - b.x).map((box) => box.id);
    assert.deepEqual(order(laid), order(layLevel(things, links, 1, { ...sizes, room })));
  }
  for (const id of ['g0', 'g3']) ended(layAlone(things, links, id, { ...sizes, room: { width: 1919, height: 940 } }));
});

test('a chain too long for one line is set in rows, drawn larger, read left to right and down, no line under a box or through what another says', () => {
  const things = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((id) => thing(id));
  const links = [...things.slice(1).map((one, at) => link(things[at]!.id, one.id)), link('b', 'a'), link('d', 'b'), link('a', 'h'), link('i', 'b')];
  for (const room of [{ width: 1880, height: 880 }, { width: 1280, height: 620 }, { width: 700, height: 900 }]) {
    const laid = layLevel(things, links, 1, { ...sizes, room });
    const at = new Map(laid.boxes.map((one) => [one.id, one]));
    const rows = [...new Set(laid.boxes.map((one) => one.y))].sort((a, b) => a - b);
    assert.ok(rows.length > 1 && (room.width - 56) / laid.width > 0.6, `${rows.length} rows, ${laid.width} wide in ${room.width}`);
    const read = [...laid.boxes].sort((a, b) => a.y - b.y || a.x - b.x).map((one) => one.id).join('');
    assert.equal(read, 'abcdefghi');
    assert.deepEqual(apart(laid), []);
    for (const one of laid.links)
      for (const [from, to] of stretches(one.path)) {
        const [left, right, top, foot] = [Math.min(from[0], to[0]), Math.max(from[0], to[0]), Math.min(from[1], to[1]), Math.max(from[1], to[1])];
        for (const box of at.values()) assert.ok(right <= box.x + 1 || left >= box.x + box.width - 1 || foot <= box.y + 1 || top >= box.y + box.height - 1, `${one.key} under ${box.id} at ${room.width}`);
      }
    ended(laid);
    const words = laid.links.filter((one) => !one.implied).map((one) => one.at);
    words.forEach((a, n) => words.slice(n + 1).forEach((b) => assert.ok(Math.abs(a[0] - b[0]) >= 84 || Math.abs(a[1] - b[1]) >= 18, `${a} and ${b}`)));
  }
});

test('one opened alone stands between what it waits on and the rest, small', () => {
  const laid = layAlone(THINGS, LINKS, 'bench', sizes);
  const at = new Map(laid.boxes.map((one) => [one.id, one]));
  assert.equal(at.get('bench')!.as, 'frame');
  assert.ok(at.get('kernels')!.x < at.get('bench')!.x && at.get('lessons')!.x > at.get('bench')!.x);
  assert.equal(at.get('kernels')!.as, 'small');
  assert.ok(at.has('b1') && !at.has('k1'));
  // What an arrow says stands in the room between, over no box, and no two of them on one spot.
  const words = laid.links.filter((one) => one.as === 'sum').map((one) => one.at);
  for (const [x, y] of words) assert.ok(!laid.boxes.some((one) => x + 41 > one.x && x - 41 < one.x + one.width && y + 9 > one.y && y - 9 < one.y + one.height), `${x},${y}`);
  words.forEach((a, n) => words.slice(n + 1).forEach((b) => assert.ok(Math.abs(a[0] - b[0]) > 80 || Math.abs(a[1] - b[1]) >= 18, `${a} and ${b}`)));
  assert.deepEqual(apart(laid), []);
});

test('a circle of links, of things inside each other, or a link to nothing is borne, and the same things always lay out the same', () => {
  const things = [thing('a'), thing('b'), thing('c'), thing('x', 'y'), thing('y', 'x'), thing('z', 'gone')];
  const links = [link('a', 'b'), link('b', 'c'), link('c', 'a'), link('a', 'a'), link('a', 'nowhere')];
  const laid = layLevel(things, links, 3, sizes);
  assert.equal(laid.boxes.length, 6);
  assert.equal(laid.links.filter((one) => one.back).length, 1);
  assert.deepEqual(laid, layLevel(things, links, 3, sizes));
  assert.deepEqual(levelsOf(things), [6]);
  assert.deepEqual(treeOf([thing('p'), thing('q', 'p'), thing('r', 'q')]).path('r'), ['p', 'q', 'r']);
});

test('what a longer way says already is marked so, and a heavier link is never the one that goes back', () => {
  const held = (from: string, to: string, count: number) => ({ from, to, pairs: Array.from({ length: count }, () => link(from, to)) });
  const { forward, back, implied } = inOrder([held('a', 'b', 1), held('b', 'a', 3), held('b', 'c', 1), held('a', 'c', 1)]);
  assert.deepEqual(back.map((one) => `${one.from}${one.to}`), ['ab']);
  assert.deepEqual([...implied].map((one) => `${one.from}${one.to}`), ['bc']);
  assert.equal(forward.length, 3);
});

test('three hundred things lay out in a moment', () => {
  const things = Array.from({ length: 300 }, (_, at) => thing(`t${at}`, at < 12 ? '' : `t${at % 12}`));
  const links = Array.from({ length: 420 }, (_, at) => link(`t${12 + ((at * 37) % 288)}`, `t${12 + ((at * 91 + 5) % 288)}`));
  const began = performance.now();
  const laid = layLevel(things, links, 2, sizes);
  const took = performance.now() - began;
  assert.equal(laid.boxes.length, 300);
  assert.ok(took < 1500, `${Math.round(took)} ms`);
  console.log(`300 things and 420 links: ${Math.round(took)} ms`);
});
