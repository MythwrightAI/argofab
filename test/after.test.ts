// What Chat's stage says once the spec is approved and no question is open (argofab-128): where the build stands, counted
// from the board and promising nothing.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { afterApproval } from '../shared/after.ts';
import type { Board, PlanCard } from '../shared/plan.ts';

const card = (id: string, status: string, more: Partial<PlanCard> = {}) => ({ id, title: id, status, kind: 'feature', priority: 'normal', labels: [], after: [], partOf: '', milestone: '', done: '', ...more }) as unknown as PlanCard;
const board = (...cards: PlanCard[]): Board => ({ project: 'gpu', columns: ['backlog', 'ready', 'doing', 'review', 'done'], kinds: [], cards });
const said = (given: Partial<Parameters<typeof afterApproval>[0]>) => afterApproval({ board: null, error: null, building: false, work: null, ...given });

test('before Build: the plan is there, how many cards can start, and that Build starts them', () => {
  const now = said({ board: board(card('a', 'backlog'), card('b', 'backlog'), card('c', 'backlog', { after: ['a'] })) });
  assert.deepEqual(now, { title: 'Approved.', sub: 'The plan is on its board, and 2 cards can start now. Nothing starts until you press Build.', build: true, plan: true });
  assert.match(said({ board: board(card('a', 'backlog'), card('b', 'backlog', { after: ['a'] })) }).sub, /and 1 card can start now/);
});

test('with no plan yet that is what comes next, and where its board cannot be read the Plan says why', () => {
  assert.deepEqual(said({}), { title: 'Approved.', sub: 'The plan comes next: cards on a board, for you to look over before anything is built.', build: false, plan: false });
  assert.deepEqual(said({ board: board() }), { title: 'Approved.', sub: 'The plan comes next: cards on a board, for you to look over before anything is built.', build: false, plan: false });
  assert.deepEqual(said({ error: 'Mythwright does not answer.' }), { title: 'Approved.', sub: 'The plan cannot be read just now. The Plan says why, and what to do.', build: false, plan: true });
});

test('after Build: how many are done and under way, an epic counted by its parts alone, and nothing said to move that does not', () => {
  const cards = [card('epic', 'backlog'), card('a', 'done', { partOf: 'epic' }), card('b', 'doing', { partOf: 'epic' }), card('c', 'review'), card('d', 'ready')];
  assert.deepEqual(said({ building: true, board: board(...cards) }), { title: 'The build has started.', sub: '1 of 4 cards is done, and 2 are under way.', build: false, plan: true });
  assert.equal(said({ building: true, board: board(card('a', 'ready'), card('b', 'backlog')) }).sub, 'None of its 2 cards is done yet, and none is under way.');
  assert.equal(said({ building: true, board: board(card('a', 'done'), card('b', 'done'), card('c', 'doing')) }).sub, '2 of 3 cards are done, and 1 is under way.');
  assert.match(said({ building: true, board: board(...cards.map((one) => ({ ...one, status: 'done' }))) }).sub, /4 cards completed, counting each epic by its parts/);
  assert.deepEqual(said({ building: true, board: board(card('a', 'done'), card('b', 'done')) }), { title: 'Every card is done.', sub: 'Ask your agent for changes.', build: false, plan: true });
  assert.deepEqual(said({ building: true, error: 'gone' }), { title: 'The build has started.', sub: 'Its board cannot be read just now. The Plan says why, and what to do.', build: false, plan: true });
  assert.equal(said({ building: true }).sub, 'Reading its board…');
});

test('where a checkpoint or a milestone is done and holds cards, Chat says it waits for the person and offers Go on (argofab-130)', () => {
  const cards = board(card('a', 'done'), card('b', 'backlog'));
  const running = { stopped: false, ending: false, atWork: 0 };
  assert.deepEqual(said({ building: true, board: cards, work: running, waits: { id: 'card:a', kind: 'checkpoint', name: 'A', done: true, passed: false, holds: ['b'] } }), { title: 'Waiting for you: A.', sub: 'The checkpoint is done, and 1 card waits for you. Look at what was made, then go on.', build: true, plan: true, goOn: true });
  assert.match(said({ building: true, board: cards, waits: { id: 'milestone:First', kind: 'milestone', name: 'First', done: true, passed: false, holds: ['b', 'c'] } }).sub, /^Every card of First is done, and 2 cards wait for you\./);
});

test('where Mythwright can pause it, Stop is offered while it builds and Start once it is stopped (argofab-101)', () => {
  const cards = board(card('a', 'done'), card('b', 'doing'), card('c', 'ready'));
  const running = { stopped: false, ending: false, atWork: 1 };
  assert.deepEqual(said({ building: true, board: cards, work: running }), { title: 'The build has started.', sub: '1 of 3 cards is done, and 1 is under way.', build: true, plan: true });
  assert.deepEqual(said({ building: true, board: cards, work: { ...running, stopped: true, atWork: 0 } }), { title: 'The build is stopped.', sub: '1 of 3 cards is done. Start goes on from where it was.', build: true, plan: true });
  assert.deepEqual(said({ building: true, work: { ...running, stopped: true, atWork: 0 } }), { title: 'The build is stopped.', sub: 'Reading its board…', build: true, plan: true });
  assert.equal(said({ building: true, board: board(card('a', 'done')), work: running }).build, false, 'with every card done there is nothing to stop');
});
