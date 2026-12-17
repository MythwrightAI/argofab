// Design your own (argofab-40): where a question's choices carry pictures, a last choice of the person's own drawing; a
// choice's picture copied in as a start is read from what its page says of its boxes, held to their shape and scaled to
// the slate; and what is drawn goes with the answer as two files the agent reads.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DESIGN_OWN, designable, designFiles, shapesFrom } from '../shared/design.ts';

test('Design your own is offered where the choices carry pictures, and nowhere else', () => {
  const asked = { options: ['One', 'Two'], shows: ['visual:one.html', null], services: null };
  assert.equal(designable(asked), true);
  assert.equal(designable({ ...asked, shows: null }), false, 'no pictures, no slate');
  assert.equal(designable({ ...asked, shows: [null, null] }), false);
  assert.equal(designable({ ...asked, services: [{ name: 'Drive' }] }), false, "the services' cards are their own");
  assert.equal(designable({ ...asked, options: ['One', DESIGN_OWN] }), false, 'an agent that offers one itself is not given a second');
});

test("a choice's boxes, as its page says them, are shapes on the slate: scaled, held to it, at most forty", () => {
  const said = {
    size: [1000, 500],
    boxes: [
      { kind: 'box', x: 0, y: 0, w: 1000, h: 50, fill: '#223344' },
      { kind: 'text', x: 20, y: 10, w: 200, h: 30, text: 'Quote', fill: '#00000000' },
      { kind: 'box', x: 900, y: 400, w: 400, h: 400, fill: 'rgb(255, 0, 0)' },
      { kind: 'nonsense', x: 1, y: 1, w: 1, h: 1 },
      { kind: 'box', x: 'a', y: 1, w: 1, h: 1 },
    ],
  };
  const shapes = shapesFrom(said, { width: 500, height: 250 });
  assert.deepEqual(
    shapes.map((one) => [one.kind, one.x, one.y, one.w, one.h, one.text ?? null]),
    [
      ['box', 0, 0, 500, 25, null],
      ['text', 10, 5, 100, 15, 'Quote'],
      ['box', 450, 200, 50, 50, null],
    ],
    'halved, the last held inside the slate, what is not a box left out',
  );
  assert.equal(shapes[0]!.fill, '#223344');
  assert.equal(shapes[2]!.fill, '#ff0000', "a computed colour written as hex, as moon glass's slate keeps them");
  const many = shapesFrom({ size: [100, 100], boxes: Array.from({ length: 90 }, (_, at) => ({ kind: 'box', x: at % 10, y: 0, w: 5, h: 5, fill: '#fff' })) }, { width: 100, height: 100 });
  assert.equal(many.length, 40);
  assert.deepEqual(shapesFrom('nothing', { width: 10, height: 10 }), []);
});

test('what is drawn goes as its shapes and a picture, with words that say so', () => {
  const shapes = shapesFrom({ size: [10, 10], boxes: [{ kind: 'box', x: 1, y: 1, w: 5, h: 5, fill: '#fff' }] }, { width: 10, height: 10 });
  const made = designFiles(shapes, { width: 10, height: 10 }, 'data:image/png;base64,iVBORw0KGgo=');
  assert.deepEqual(made.files.map((one) => [one.name, one.type]), [['design.json', 'application/json'], ['design.png', 'image/png']]);
  assert.deepEqual(JSON.parse(made.json), { width: 10, height: 10, shapes });
  assert.deepEqual([...made.png], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.match(made.words, /^I drew the layout I want: its shapes are in design\.json and a picture of them in design\.png\.$/);
  assert.throws(() => designFiles([], { width: 10, height: 10 }, ''), /Draw something on the slate first/);
});
