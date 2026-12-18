// What Build sets going (argofab-130, decision 0052): the whole plan, but what a checkpoint or the end of a milestone holds
// until the person says go on; epics are moved to Done once their parts are, which Mythwright does not do yet
// (mythwright-1661). Pure.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { epicsDone, gatesOf, released, toRelease, waiting } from '../shared/gates.ts';
import type { Board, PlanCard } from '../shared/plan.ts';

const card = (id: string, status = 'backlog', more: Partial<PlanCard> = {}) => ({ id, title: id.toUpperCase(), status, kind: 'feature', priority: 'normal', labels: [], after: [], partOf: '', milestone: '', done: '', ...more }) as PlanCard;
const board = (...cards: PlanCard[]): Board => ({ project: 'one', columns: ['backlog', 'ready', 'doing', 'review', 'done'], kinds: [], cards });
const check = { labels: ['canvas', 'checkpoint'] };

test('Build sets the whole plan going: every card but the epics, each waiting where it is for what it waits on', () => {
  const plan = board(card('epic'), card('a', 'backlog', { partOf: 'epic' }), card('b', 'backlog', { partOf: 'epic', after: ['a'] }), card('c', 'backlog', { after: ['epic'] }));
  assert.deepEqual(toRelease(plan, { passed: [], milestones: false, released: [] }), ['a', 'b', 'c']);
});

test('a checkpoint holds what comes after it, however far down, and through an epic, until the person goes on', () => {
  const plan = board(
    card('a'),
    card('cp', 'backlog', { ...check, after: ['a'] }),
    card('b', 'backlog', { after: ['cp'] }),
    card('c', 'backlog', { after: ['b'] }),
    card('epic', 'backlog', { after: ['cp'] }),
    card('d', 'backlog', { partOf: 'epic' }),
    card('e', 'backlog', { after: ['epic'] }),
    card('f'),
  );
  assert.deepEqual(toRelease(plan, { passed: [], milestones: false, released: [] }), ['a', 'cp', 'f']);
  const [gate] = gatesOf(plan, [], false);
  assert.deepEqual(gate, { id: 'card:cp', kind: 'checkpoint', name: 'CP', done: false, passed: false, holds: ['b', 'c', 'd', 'e'] });
  assert.deepEqual(waiting(plan, [], false), [], 'not done yet: nothing to go on from');
  const done = board(...plan.cards.map((one) => (['a', 'cp'].includes(one.id) ? { ...one, status: 'done' } : one)));
  assert.deepEqual(waiting(done, [], false).map((one) => one.id), ['card:cp']);
  assert.deepEqual(toRelease(done, { passed: [], milestones: false, released: ['a', 'cp', 'f'] }), [], 'done, it still holds them');
  assert.deepEqual(toRelease(done, { passed: ['card:cp'], milestones: false, released: ['a', 'cp', 'f'] }), ['b', 'c', 'd', 'e']);
  assert.deepEqual(waiting(done, ['card:cp'], false), []);
});

test('two checkpoints in a row: going on from the first leaves what the second holds', () => {
  const plan = board(card('one', 'done', check), card('two', 'backlog', { ...check, after: ['one'] }), card('after', 'backlog', { after: ['two'] }));
  assert.deepEqual(toRelease(plan, { passed: ['card:one'], milestones: false, released: ['one'] }), ['two']);
});

test('where the team says so, a milestone holds those after it until its cards are done and the person goes on', () => {
  const plan = board(card('a', 'done', { milestone: 'First' }), card('b', 'review', { milestone: 'First' }), card('c', 'backlog', { milestone: 'Polish' }), card('d', 'backlog', { milestone: 'Later' }), card('loose'));
  assert.deepEqual(toRelease(plan, { passed: [], milestones: true, released: ['a', 'b'] }), ['loose']);
  assert.deepEqual(toRelease(plan, { passed: [], milestones: false, released: ['a', 'b'] }), ['c', 'd', 'loose'], 'a team whose person approves each card is not held');
  assert.deepEqual(waiting(plan, [], true), []);
  const done = board(...plan.cards.map((one) => (one.id === 'b' ? { ...one, status: 'done' } : one)));
  assert.deepEqual(waiting(done, [], true).map((one) => [one.id, one.name, one.holds]), [['milestone:First', 'First', ['c', 'd']]]);
  assert.deepEqual(toRelease(done, { passed: ['milestone:First'], milestones: true, released: ['a', 'b', 'loose'] }), ['c'], 'the next milestone holds what comes after it in turn');
  assert.deepEqual(gatesOf(done, [], true).at(-1), { id: 'milestone:Polish', kind: 'milestone', name: 'Polish', done: false, passed: false, holds: ['d'] }, 'the last holds nothing and is no gate');
});

test('a card the panel moved once is never moved again, so one put back in Backlog by the person stays there', () => {
  const plan = board(card('a'), card('b'));
  assert.deepEqual(toRelease(plan, { passed: [], milestones: false, released: ['a'] }), ['b']);
  assert.deepEqual(released([{ kind: 'building', cards: ['a'] }, { kind: 'released', cards: ['b'] }, { kind: 'say' }]), ['a', 'b']);
});

test('an epic whose parts are all done is moved to Done, so what waits on it starts (mythwright-1661)', () => {
  const plan = board(card('epic'), card('a', 'done', { partOf: 'epic' }), card('b', 'review', { partOf: 'epic' }), card('big', 'ready'), card('p', 'done', { partOf: 'big' }), card('empty'));
  assert.deepEqual(epicsDone(plan), ['big']);
  assert.deepEqual(epicsDone(board(card('outer'), card('inner', 'backlog', { partOf: 'outer' }), card('x', 'done', { partOf: 'inner' }))), ['inner'], 'one level at a time, as the board says it');
});
