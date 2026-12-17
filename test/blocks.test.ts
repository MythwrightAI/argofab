// The plan's top layer (argofab-116, decision 0049): the person's setting of how many building blocks, a block's state in
// words, a plan written with none shown by workstream, and what the agent is told where its plan has another number.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLOCKS_USUAL, blockState, blocksNote, blocksShown, isWorkstream, readBlocks, workstreamTitle } from '../shared/blocks.ts';
import type { PlanCard } from '../shared/plan.ts';

const COLUMNS = ['backlog', 'ready', 'doing', 'review', 'done'];
const card = (id: string, more: Partial<PlanCard> = {}): PlanCard => ({ id, title: id, kind: 'task', priority: 'normal', labels: [], after: [], milestone: '', done: '', status: 'backlog', partOf: '', ...more });

test('the setting is the least and the most, or off, and anything else is refused in a sentence', () => {
  assert.deepEqual(readBlocks(BLOCKS_USUAL), { least: 3, most: 9 });
  assert.deepEqual(readBlocks(' 2 - 12 '), { least: 2, most: 12 });
  assert.equal(readBlocks('OFF'), null);
  for (const wrong of ['9-3', 'three to nine', '0-4', '5']) assert.throws(() => readBlocks(wrong), /write it as two numbers, the least and the most, as "3-9", or "off"/, wrong);
});

test('a block is said by where its parts stand: not begun, being built, in review, done', () => {
  assert.equal(blockState(['backlog', 'ready'], COLUMNS), 'Not begun');
  assert.equal(blockState(['ready', 'doing'], COLUMNS), 'Being built');
  assert.equal(blockState(['done', 'backlog'], COLUMNS), 'Being built', 'some done and some not begun is under way');
  assert.equal(blockState(['doing', 'review'], COLUMNS), 'In review');
  assert.equal(blockState(['done', 'done'], COLUMNS), 'Done');
  assert.equal(blockState([], COLUMNS), 'Not begun');
});

test('a plan with no blocks and more cards than the most is shown one block a workstream, and otherwise as it is', () => {
  const range = { least: 3, most: 9 };
  const flat = Array.from({ length: 12 }, (_, at) => card(`c${at}`, { labels: [at % 2 ? 'level-editing' : 'export'], status: at < 2 ? 'done' : 'backlog' }));
  const { cards, grouped } = blocksShown(flat, range);
  assert.equal(grouped, true);
  const blocks = cards.filter((one) => isWorkstream(one.id));
  assert.deepEqual(blocks.map((one) => one.title), ['Export', 'Level editing']);
  assert.ok(cards.filter((one) => !isWorkstream(one.id)).every((one) => isWorkstream(one.partOf)), 'every card a part of its workstream');
  assert.equal(workstreamTitle('other'), 'Everything else');
  // Few enough, blocks of its own, one workstream, or the setting off: as it is.
  for (const [cards, range2] of [[flat.slice(0, 9), range], [flat.map((one, at) => (at ? { ...one, partOf: 'c0' } : one)), range], [flat.map((one) => ({ ...one, labels: ['one'] })), range], [flat, null]] as const) assert.equal(blocksShown(cards, range2).grouped, false);
});

test('the agent is told where its plan has another number at its top, and the plan is kept', () => {
  const range = { least: 3, most: 9 };
  const top = (count: number, parts = 0) => [...Array.from({ length: count }, (_, at) => card(`b${at}`)), ...Array.from({ length: parts }, (_, at) => card(`p${at}`, { partOf: 'b0' }))];
  assert.equal(blocksNote(top(3, 20), range), null);
  assert.equal(blocksNote(top(9), range), null);
  assert.match(blocksNote(top(14), range)!, /^The plan has 14 cards at its top; the person's setting asks for 3 to 9 building blocks there/);
  assert.match(blocksNote(top(1, 4), range)!, /^The plan has 1 card at its top/);
  assert.equal(blocksNote(top(14), null), null, 'off');
});
