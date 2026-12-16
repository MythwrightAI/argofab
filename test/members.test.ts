// What a person reads of the team, and what Build does (shared/members.ts, argofab-96), with no Mythwright.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Connected } from '../shared/members.ts';
import { buildSteps, called, connected, lacking, runsOn, saysOf, streams } from '../shared/members.ts';
import type { Board, PlanCard } from '../shared/plan.ts';
import type { Member, Program, Team } from '../shared/team.ts';
import { asRows, checkTeam, doingAs, INTERVIEWER, kept, mythwrightTeam, proposed, resolved, routing, settled, teamOf } from '../shared/team.ts';

const card = (id: string, label: string, more: Partial<PlanCard> = {}): PlanCard => ({ id, title: `The ${id}`, kind: 'task', priority: 'normal', labels: [label], after: [], milestone: '', done: '', status: 'backlog', partOf: '', ...more });
const board: Board = { project: 'p', columns: ['backlog', 'ready', 'done'], kinds: [], cards: [card('canvas', 'x'), card('files', 'x'), card('draw', 'core', { partOf: 'canvas' }), card('zoom', 'core', { partOf: 'canvas', after: ['draw'] }), card('save', 'io', { partOf: 'files' })] };
const programs: Program[] = [
  { name: 'acme', title: 'Acme Code', available: true },
  { name: 'birch', title: 'Birch', available: false },
];
const as: Connected = { name: 'Acme Code', program: 'acme', title: 'Acme Code', model: 'swift-2' };
const worker = { name: 'canvas', does: 'work', workstreams: ['core'], program: 'acme', model: 'swift-2', count: 2 };
const check = (rows: object[], review = {}) => checkTeam(rows as Record<string, unknown>[], review);

test('with nobody added the team is the person and the agent they plan with, who plans, builds and reviews, and that is enough to build', () => {
  const team = teamOf(null);
  assert.deepEqual(team.members.map((one) => [called(one, as), saysOf(one), runsOn(one, as, programs)]), [['Acme Code', 'Plans with you, and builds.', 'Acme Code · swift-2']]);
  assert.deepEqual(lacking(team, as, programs), []);
  const rows = asRows(resolved(team, as));
  assert.deepEqual(rows.members.map((one) => [one.name, one.does, one.program, one.model, one.may]), [['acme-code', 'work', 'acme', 'swift-2', 'edit'], ['acme-code-plans', 'lead', 'acme', 'swift-2', 'edit'], ['acme-code-reviews', 'review', 'acme', 'swift-2', 'read']]);
  assert.match(mythwrightTeam(rows, 'p', 1), /role = "architect"/);
  assert.deepEqual(routing(rows, 'p'), { role: 'acme-code', givesTo: [] });
});

test('what Build cannot start without is said in a sentence, and whose Details it is done in', () => {
  const said = (team: Team, who: Connected | null) => lacking(team, who, programs).map((one) => one.says).join(' ');
  assert.match(said(teamOf(null), null), /No agent is connected/);
  assert.match(said(teamOf(null), connected({ name: 'My own helper', model: 'x' }, programs)), /Mythwright has no way to start My own helper by itself\. Pick a program/);
  assert.match(said(check([INTERVIEWER, { ...worker, program: 'birch' }]), as), /Birch, which 2 workers on Core builds on, is not on this machine/);
  const none = teamOf(check([{ ...INTERVIEWER, does: 'discuss', also: [] }, { ...worker, proposed: true }]));
  assert.match(said(none, as), /Nobody on the team builds yet\. Keep one of those proposed/);
});

test('the agent of the interview is matched to a program by its name, or is what Mythwright started', () => {
  assert.equal(connected({ name: 'Acme Code (big)', model: 'Swift', using: 'swift-2' }, programs)!.model, 'swift-2');
  assert.equal(connected({ name: 'p-acme-interviewer', model: '', program: 'acme' }, programs)!.title, 'Acme Code');
  assert.equal(connected({ name: 'Nobody knows', model: 'x' }, programs)!.program, '');
});

test('what is proposed joins as it is kept; what was kept stays as another proposal comes, and one changed is asked again', () => {
  const first = settled(check(proposed(null, [worker, { name: 'eyes', does: 'review', program: 'acme', model: 'swift-2' }])), teamOf(null));
  assert.deepEqual([first.members.map((one) => Boolean(one.proposed)), first.approves], [[false, true, true], 'milestone']);
  assert.deepEqual(asRows(resolved(first, as)).members.map((one) => one.does), ['work', 'lead', 'review'], 'nobody only proposed is on it');
  const all: Team = { ...first, members: first.members.map((one) => ({ ...one, proposed: undefined })) };
  const taken = settled(all, first);
  assert.equal(taken.approves, 'another', 'one that only reviews is who reviews');
  assert.deepEqual(asRows(resolved(taken, as)).members.filter((one) => one.does === 'review').map((one) => one.name), ['eyes']);
  const again = check(proposed(taken, [{ ...worker, count: 3 }, { name: 'docs', does: 'work', program: 'acme', model: 'swift-2' }]));
  assert.deepEqual(again.members.map((one) => [one.name, Boolean(one.proposed)]), [['interviewer', false], ['eyes', false], ['canvas', true], ['docs', true]]);
  assert.equal(kept(again).length, 2);
});

test('there is one keeper of the plan and somebody to approve, whatever is pressed', () => {
  const team = teamOf(null);
  const lead: Member = { ...INTERVIEWER, name: 'lead', does: 'lead', also: [], interviewer: undefined, program: 'acme', model: 'swift-2' };
  assert.deepEqual(settled({ ...team, members: [...team.members, lead] }, team).members[0]!.also, ['review']);
  const quiet = settled({ ...team, members: [doingAs(team.members[0]!, ['work'])] }, team);
  assert.equal(quiet.approves, 'card', 'with nobody left to review, the person approves each card');
  assert.equal(asRows(quiet).members.some((one) => one.does === 'review'), false);
  assert.throws(() => check([INTERVIEWER], { approves: 'another' }), /add a member that reviews first/);
});

test('a workstream is called by the big item whose parts it is, and Build says what it does as steps', () => {
  assert.deepEqual(streams(board).map((one) => [one.label, one.name, one.cards]), [['core', 'The canvas', 2], ['io', 'The files', 1]]);
  const team = check([INTERVIEWER, worker, { name: 'guest', does: 'discuss', brought: true }]);
  const steps = buildSteps(team, as, board, programs, ['dev', 'Build times']);
  assert.deepEqual(steps.map((one) => [one.id, one.title]), [['setup', 'Set up first'], ['team', 'Who'], ['cards', 'Cards that can start now · 2 of 5']]);
  assert.deepEqual(steps[1]!.lines.map((one) => `${one.says} / ${one.note}`), ['Acme Code · Acme Code · swift-2 / one card at a time', '2 workers on The canvas · Acme Code · swift-2 / 2 cards at a time', 'Guest · Your own agent / joins in the channel']);
  assert.deepEqual(steps[2]!.lines, [{ says: 'The draw', note: '2 workers on The canvas' }, { says: 'The save', note: 'Acme Code' }]);
  assert.deepEqual(buildSteps(null, as, board, programs, []).map((one) => one.id), ['team', 'cards'], 'a step with nothing in it is not one');
});

test('nothing of the panel says "its usual" or "Start building"', () => {
  for (const name of readdirSync('ui').filter((one) => one.endsWith('.tsx'))) assert.doesNotMatch(readFileSync(`ui/${name}`, 'utf8'), /its usual|Start building|must approve|Review seats/, name);
});
