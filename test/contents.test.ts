// The spec's index on Design (ui/contents.ts, argofab-43): its headings nested by level, the title left out, and the one
// in view as the page scrolls.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexOf, inView, linesOf, plain } from '../ui/contents.ts';

const SPEC = `# Tile Forge

## What it is

A level editor.

## Screens and panels

### The level

A canvas.

### **Tiles**

> #### Inside a quote

## Look and feel
`;

const shape = (entries: ReturnType<typeof indexOf>): unknown => entries.map((one) => [one.text, ...(one.children.length ? [shape(one.children)] : [])]);

test('the index is the headings nested by level, the one title left out', () => {
  assert.deepEqual(shape(indexOf(SPEC)), [['What it is'], ['Screens and panels', [['The level'], ['Tiles', [['Inside a quote']]]]], ['Look and feel']]);
});

test('each line keeps its place among every heading the page draws, the title counted', () => {
  assert.deepEqual(linesOf(indexOf(SPEC)).map((one) => one.at), [1, 2, 3, 4, 5, 6]);
});

test('a spec with no single title lists every heading, and one with none lists nothing', () => {
  assert.deepEqual(shape(indexOf('## One\n\n## Two')), [['One'], ['Two']]);
  assert.deepEqual(shape(indexOf('# One\n\ntext\n\n# Two')), [['One'], ['Two']]);
  assert.deepEqual(shape(indexOf('# Only')), [['Only']]);
  assert.deepEqual(indexOf('no headings at all'), []);
});

test('a heading drops a deeper level that comes before a shallower one into the right place', () => {
  assert.deepEqual(shape(indexOf('# T\n\n### Deep first\n\n## Then\n\n### Under')), [['Deep first'], ['Then', [['Under']]]]);
});

test("a heading's words are read without bold, italic, code or links", () => {
  assert.equal(plain('**The** _quote_ `code` and [a link](https://example.com)'), 'The quote code and a link');
});

test('the line in view is the last heading at or above the top, and the first before any', () => {
  const index = indexOf(SPEC);
  const tops = [-500, 40, 300, 700, 900, 1000, 1400];
  assert.equal(inView(index, tops, 80), 'h1');
  assert.equal(inView(index, tops, 20), 'h1');
  assert.equal(inView(index, tops, 750), 'h3');
  assert.equal(inView(index, tops, 5000), 'h6');
  assert.equal(inView([], [], 80), null);
});
