// The plan shown by kind (shared/kinds.ts, argofab-94).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inSight, kindsOf, kindsSaid, pluralOf } from '../shared/kinds.ts';
import type { PlanCard } from '../shared/plan.ts';

const card = (id: string, kind: string, title = id, more: object = {}) => ({ id, kind, title, status: 'backlog', priority: 'normal', labels: [], after: [], partOf: '', milestone: '', done: '', ...more }) as unknown as PlanCard;
const kinds = ['epic', 'feature', 'task', 'bug', 'spike'].map((name) => ({ name, colour: 'grey', description: '' }));
const cards = [card('a', 'feature', 'Tile canvas', { labels: ['canvas'], partOf: 'e' }), card('b', 'feature', 'Minimap'), card('c', 'bug', 'Zoom jumps'), card('e', 'epic', 'Editing levels'), card('x', 'odd')];
const board = { cards, kinds } as never;

test('a kind is named for many of them', () => {
  assert.deepEqual(['epic', 'feature', 'story', 'fix', 'day', 'patch'].map(pluralOf), ['Epics', 'Features', 'Stories', 'Fixes', 'Days', 'Patches']);
});

test("the kinds are the board's, in its order, with how many, those with none left out", () => {
  assert.deepEqual(kindsOf(board).map((one) => [one.name, one.count]), [['Epics', 1], ['Features', 2], ['Bugs', 1], ['Odds', 1]]);
});

test('the button says what is shown', () => {
  const all = kindsOf(board);
  assert.equal(kindsSaid(all, []), 'All cards');
  assert.equal(kindsSaid(all, ['bug', 'feature']), 'Features, Bugs');
  assert.equal(kindsSaid(all, ['bug', 'feature', 'epic', 'odd']), '4 kinds');
  assert.equal(kindsSaid(all, ['gone']), 'All cards');
});

test('cards in sight are of a kind picked and have every word, a workstream and what they are part of among them', () => {
  const ids = (picked: string[], words = '') => inSight(cards, picked, words).map((one) => one.id).join();
  assert.equal(ids([]), 'a,b,c,e,x');
  assert.equal(ids(['feature', 'bug']), 'a,b,c');
  assert.equal(ids(['feature'], 'canvas'), 'a');
  assert.equal(ids([], 'editing levels'), 'a,e');
  assert.equal(ids(['gone']), 'a,b,c,e,x', 'a kind the board no longer has hides nothing');
});
