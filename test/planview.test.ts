// Where the plan's map opens and how far a card pressed moves it (argofab-83).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlanCard } from '../shared/plan.ts';
import { CARD_H, CARD_W, LANE_NAMES, layout } from '../shared/plan.ts';
import { broughtIn, openingView, OPENS_AT, READS_AT } from '../shared/planview.ts';

const card = (id: string, after: string[] = [], lane = 'core', milestone = ''): PlanCard => ({ id, title: id, status: 'backlog', kind: 'task', priority: 'normal', labels: [lane], milestone, after, done: '', partOf: '' }) as unknown as PlanCard;
const room = { width: 1200, height: 640 };

test('a plan that can be read whole opens whole; a larger one at a size to read, on the most of what can start now', () => {
  const cards = Array.from({ length: 30 }, (_, at) => card(`c${at}`, at >= 5 ? [`c${at - 5}`] : [], `lane${at % 5}`));
  const laid = layout(cards);
  const whole = { x: 0, y: 0, scale: 0.5 };
  assert.equal(openingView(laid, new Set(['c0']), room, { ...whole, scale: READS_AT }).scale, READS_AT, 'the whole, where it can be read');
  const ready = new Set(['c0', 'c1', 'c2', 'c3', 'c4']);
  const view = openingView(laid, ready, room, whole);
  assert.equal(view.scale, OPENS_AT);
  assert.equal(view.x, 0, "with the lanes' names in view");
  const seen = laid.nodes.filter((one) => ready.has(one.id) && one.y >= view.y && one.y + CARD_H <= view.y + room.height / view.scale && one.x + CARD_W <= view.x + room.width / view.scale);
  assert.ok(seen.length >= 4, `${seen.length} of five in view`);
  // Work far along: the map opens where it is, not at the beginning.
  const far = openingView(laid, new Set(['c25', 'c26']), room, whole);
  const at = laid.nodes.find((one) => one.id === 'c25')!;
  assert.ok(at.x >= far.x && at.x + CARD_W <= far.x + room.width / far.scale, 'what can start now is in view');
});

test("a card opened is brought whole into what is left of the room, and moves nothing where it is there already", () => {
  const view = { x: 0, y: 0, scale: 1 };
  assert.deepEqual(broughtIn(view, { x: 200, y: 200 }, room), view);
  assert.equal(broughtIn(view, { x: 1150, y: 200 }, { width: 800, height: 640 }).x, 1150 + CARD_W + 24 - 800);
  assert.equal(broughtIn({ ...view, y: 500 }, { x: 200, y: 400 }, room).y, 376);
});

test("no card stands in the room the lanes' names have", () => {
  const laid = layout([card('a'), card('b', ['a'], 'other', 'M1')]);
  assert.ok(laid.nodes.every((one) => one.x >= LANE_NAMES));
  assert.ok(laid.milestones.every((one) => one.x >= LANE_NAMES - 12));
});
