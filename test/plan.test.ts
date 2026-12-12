// The build plan's checks and layout, with no factory: a plan the agent writes held to the board as it is, and how
// the board is drawn from start to finish.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Board, PlanCard } from '../shared/plan.ts';
import { checkKinds, checkPlan, columns, criticalPath, cycleIn, depths, partsOf, layout, planChange, PlanRefused, readPlan, readyNow, wouldCircle, writePlan } from '../shared/plan.ts';

const card = (id: string, after: string[] = [], more: Partial<PlanCard> = {}): PlanCard => ({ id, title: id.toUpperCase(), kind: 'task', priority: 'normal', labels: [], after, milestone: '', done: '', status: 'backlog', partOf: '', ...more });
const board = (cards: PlanCard[]): Board => ({ project: 'p', columns: ['backlog', 'ready', 'doing', 'review', 'done'], kinds: [], cards });

test('a plan is read from plan.toml, each card given an id, a kind and a priority where it says none', () => {
  const { cards: rows } = readPlan('[[card]]\ntitle = "Canvas"\nkind = "feature"\npriority = "medium"\nlabels = ["Canvas Work"]\n\n[[card]]\ntitle = "Canvas"\nafter = ["canvas"]\nremove = false\n');
  const plan = checkPlan(rows, []);
  assert.deepEqual(
    plan.map(({ id, kind, priority, labels, after }) => ({ id, kind, priority, labels, after })),
    [
      { id: 'canvas', kind: 'feature', priority: 'normal', labels: ['canvas-work'], after: [] },
      { id: 'canvas-2', kind: 'task', priority: 'normal', labels: [], after: ['canvas'] },
    ],
  );
  assert.throws(() => readPlan('title = "no card"\n'), /has no \[\[card\]\]/);
  assert.throws(() => readPlan('[[card]]\ntitle = Canvas\n'), /line 2/);
});

test('a plan is refused whole for a card it waits on that is nowhere, a kind it does not know, or a circle', () => {
  assert.throws(() => checkPlan([{ title: 'A', after: 'zzz' }], []), (error: Error) => error instanceof PlanRefused && /waits on "zzz", which is no card/.test(error.message));
  assert.throws(() => checkPlan([{ title: 'A', kind: 'epic' }], []), /kind "epic"; it is one of feature, task, bug/);
  assert.throws(() => checkPlan([{ id: 'a', title: 'A', after: ['b'] }, { id: 'b', title: 'B', after: ['a'] }], []), /in a circle, so none could start: "A" waits on "B" waits on "A"/);
  // A circle through a card already on the board, which the plan does not name, is found too.
  assert.throws(() => checkPlan([{ id: 'p-1', title: 'One', after: ['p-2'] }], [card('p-1'), card('p-2', ['p-1'])]), /circle/);
  // A card of the board taken away may not be waited on.
  assert.throws(() => checkPlan([{ id: 'p-1', title: 'One', remove: true }, { title: 'Two', after: ['p-1'] }], [card('p-1')]), /waits on "p-1"/);
});

test('a card with the board\'s id is that card; what a plan does to the board is said in a few words', () => {
  const there = [card('p-1', [], { title: 'One' }), card('p-2', [], { title: 'Two' })];
  const plan = checkPlan([{ id: 'p-1', title: 'One', priority: 'high' }, { id: 'p-2', title: 'Two', remove: true }, { title: 'Three', after: ['p-1'] }], there);
  assert.deepEqual(plan.map((one) => one.there), [true, true, false]);
  assert.equal(planChange(plan, there), 'added 1 card; changed "One"; took away "Two"');
});

test('the board is laid out by depth, its longest chain found, and the cards that can start now marked', () => {
  const cards = [card('a', [], { labels: ['canvas'] }), card('b', ['a'], { labels: ['canvas'] }), card('c', ['a'], { labels: ['files'], milestone: 'M1' }), card('d', ['b', 'c'], { labels: ['files'], milestone: 'M1' }), card('e')];
  assert.deepEqual([...depths(cards)], [['a', 0], ['b', 1], ['c', 1], ['d', 2], ['e', 0]]);
  assert.deepEqual(criticalPath(cards), ['a', 'b', 'd']);
  assert.deepEqual(readyNow(board(cards)), ['a', 'e']);
  const done = board(cards.map((one) => (one.id === 'a' ? { ...one, status: 'done' } : one)));
  assert.deepEqual(readyNow(done), ['b', 'c', 'e']);
  const laid = layout(cards);
  assert.deepEqual(laid.lanes.map((one) => one.name), ['canvas', 'files', 'other']);
  const at = (id: string) => laid.nodes.find((one) => one.id === id)!;
  assert.ok(at('a').x < at('b').x && at('b').x < at('d').x, 'left to right by what waits on what');
  assert.equal(at('b').x, at('c').x, 'cards of one depth stand in one column');
  assert.ok(at('c').y > at('b').y, 'each lane below the one before');
  assert.equal(laid.milestones.length, 1);
  assert.ok(laid.milestones[0]!.x <= at('c').x && laid.milestones[0]!.x + laid.milestones[0]!.width >= at('d').x, 'the milestone spans its cards');
});

test('a dependency that would close a circle is found before it is asked of the board', () => {
  const cards = [card('a'), card('b', ['a']), card('c', ['b'])];
  assert.deepEqual(wouldCircle(cards, 'a', 'c'), ['a', 'c', 'b', 'a']);
  assert.equal(wouldCircle(cards, 'c', 'a'), null);
  assert.equal(cycleIn(cards), null);
});

test('the board written as plan.toml reads back as the same plan', () => {
  const cards = [card('p-1', [], { title: 'Say "hi"', labels: ['core'], milestone: 'First', done: 'Line one\nline two' }), card('p-2', ['p-1'])];
  const plan = checkPlan(readPlan(writePlan(board(cards))).cards, cards);
  assert.deepEqual(plan.map((one) => [one.id, one.title, one.after, one.done, one.there]), [
    ['p-1', 'Say "hi"', [], 'Line one\nline two', true],
    ['p-2', 'P-2', ['p-1'], '', true],
  ]);
  assert.equal(planChange(plan, cards), 'nothing that changes the board');
});

test('each milestone\'s cards stand in columns of their own, after the milestone before', () => {
  const cards = [card('a', [], { milestone: 'First' }), card('b', ['a'], { milestone: 'First' }), card('c', [], { milestone: 'Polish' }), card('d', ['c'], { milestone: 'Polish' }), card('e', ['a'])];
  assert.deepEqual([...columns(cards)], [['a', 0], ['b', 1], ['c', 2], ['d', 3], ['e', 1]]);
  const laid = layout(cards);
  const [first, polish] = laid.milestones;
  assert.ok(first!.x + first!.width <= polish!.x + 12, 'the bands do not overlap');
});

test('a plan adds the kinds it needs (an epic), and an epic\'s parts are cards part of it, never in a circle', () => {
  const kinds = checkKinds([{ name: 'Epic', description: 'A larger piece made of cards', colour: 'accent' }, { name: 'feature' }], [{ name: 'feature', description: '', colour: 'purple' }]);
  assert.deepEqual(kinds.added, [{ name: 'epic', description: 'A larger piece made of cards', colour: 'accent' }]);
  assert.deepEqual(kinds.known, ['feature', 'epic']);
  assert.throws(() => checkKinds([{ name: 'spike', colour: 'teal' }], []), /colour "teal"; a kind is drawn in one of grey, accent/);
  const plan = checkPlan([{ id: 'editing', title: 'Editing', kind: 'epic' }, { id: 'crop', title: 'Crop', kind: 'feature', part_of: 'editing' }], [], kinds.known);
  assert.equal(plan[1]!.partOf, 'editing');
  assert.throws(() => checkPlan([{ id: 'x', title: 'X', kind: 'spike' }], [], kinds.known), /kind "spike"; it is one of feature, epic/);
  assert.throws(() => checkPlan([{ id: 'a', title: 'A', part_of: 'b' }, { id: 'b', title: 'B', part_of: 'a' }], []), /parts of each other in a circle: "A" is part of "B" is part of "A"/);
  assert.throws(() => checkPlan([{ id: 'a', title: 'A', part_of: 'zzz' }], []), /is part of "zzz", which is no card/);
  assert.deepEqual([...partsOf([card('e'), card('a', [], { partOf: 'e' }), card('b', [], { partOf: 'e' }), card('c', [], { partOf: 'gone' })])], [['e', ['a', 'b']]]);
});
