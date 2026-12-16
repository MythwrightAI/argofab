// The build team's checks, what it says of the plan, and the team as Mythwright's settings and routing, with no
// factory.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Board, PlanCard } from '../shared/plan.ts';
import { readToml } from '../shared/toml.ts';
import { agentsOf, checkTeam, mythwrightTeam, readTeam, routing, teamChange, warnings, whoTakes, writeTeam } from '../shared/team.ts';

const rows = [
  { name: 'lead', does: 'lead', program: 'claude', model: 'm1' },
  { name: 'canvas', does: 'work', workstreams: ['canvas', 'masks'], program: 'claude', model: 'm1' },
  { name: 'panels', does: 'work', workstreams: 'ui', program: 'codex', model: 'm2', count: 2 },
  { name: 'review-a', does: 'review', program: 'codex', model: 'm2' },
  { name: 'review-b', does: 'review', program: 'claude', model: 'm1' },
  { name: 'gemini', does: 'work', workstreams: ['extensions'], brought: true },
];
const card = (id: string, labels: string[]): PlanCard => ({ id, title: id, kind: 'task', priority: 'normal', labels, after: [], milestone: '', done: '', status: 'backlog', partOf: '' });

test('a team is held to one lead, a worker the factory runs, programs for those it runs, and seats it can fill', () => {
  const team = checkTeam(rows);
  assert.equal(team.seats, 2, 'two programs review: two seats');
  assert.equal(team.needed, 2, 'both needed, so the other program always approves');
  assert.deepEqual(team.members.find((one) => one.name === 'review-a')!.may, 'read');
  assert.throws(() => checkTeam([{ name: 'one', does: 'lead', program: 'claude', model: 'm1' }, { name: 'two', does: 'lead', program: 'claude', model: 'm1' }, { name: 'w', program: 'claude', model: 'm1' }]), /one lead at most/);
  assert.throws(() => checkTeam([{ name: 'w', does: 'work', brought: true }]), /at least one worker Mythwright runs/);
  assert.throws(() => checkTeam([{ name: 'w', does: 'work' }]), /has no program/);
  assert.throws(() => checkTeam([{ name: 'w', program: 'claude', model: 'm1' }, { name: 'g', does: 'lead', brought: true }]), /the lead is an agent Mythwright starts/);
  assert.throws(() => checkTeam([{ name: 'w', program: 'claude', model: 'm1' }, { name: 'r', does: 'review', program: 'codex', model: 'm2' }], { seats: 2 }), /needs as many reviewers/);
  assert.throws(() => checkTeam([{ name: 'Canvas Team', program: 'claude', model: 'm1' }]), /not a member's name/);
  assert.throws(() => checkTeam([{ name: 'w', program: 'claude' }]), /names no model: say which model of claude it runs on/);
  assert.throws(() => checkTeam([{ name: 'w', program: 'claude', model: 'm1' }], { approves: 'another' }), /add a member that reviews first/);
});

test('cards go to the member that takes their workstream, a card of none to the first worker', () => {
  const team = checkTeam(rows);
  assert.equal(whoTakes(card('a', ['masks']), team)!.name, 'canvas');
  assert.equal(whoTakes(card('b', ['extensions']), team)!.name, 'gemini');
  assert.equal(whoTakes(card('c', ['docs']), team)!.name, 'canvas');
  assert.deepEqual(routing(team, 'p'), { role: 'canvas', givesTo: ['label:canvas=role:canvas', 'label:masks=role:canvas', 'label:ui=role:panels', 'label:extensions=agent:p-gemini'] });
  assert.deepEqual(agentsOf(team, 'p'), ['p-lead-1', 'p-canvas-1', 'p-panels-1', 'p-panels-2', 'p-review-a-1', 'p-review-b-1', 'p-gemini']);
});

test('what is worth saying: a workstream nobody takes, a program not here, a card reviewed by its own program', () => {
  const board: Board = { project: 'p', columns: ['backlog', 'ready', 'done'], kinds: [], cards: [card('a', ['canvas']), card('b', ['library'])] };
  const said = warnings(checkTeam(rows.filter((one) => one.name !== 'review-a')), board, [
    { name: 'claude', title: 'Claude Code', available: true },
    { name: 'codex', title: 'Codex', available: false },
  ]);
  assert.ok(said.some((one) => one.startsWith('No member takes library')));
  assert.ok(said.some((one) => one.startsWith('panels runs on codex, which is not on this machine')));
  assert.ok(said.some((one) => one.startsWith("canvas's cards are reviewed by the program that wrote them (claude)")));
});

test('the team is Mythwright\'s own settings file: a row each it runs, at the version the rows are at', () => {
  const read = readToml(mythwrightTeam(checkTeam(rows), 'p', 3), 'team');
  assert.equal(read.tables['']!.version, 3);
  const agents = read.arrays.agents!;
  assert.deepEqual(agents.map((one) => [one.title, one.role, one.adapter, one.count, one.permission]), [
    ['lead', 'architect', 'claude', 1, 'edit'],
    ['canvas', 'canvas', 'claude', 1, 'edit'],
    ['panels', 'panels', 'codex', 2, 'edit'],
    ['review-a', 'reviewer', 'codex', 1, 'read'],
    ['review-b', 'reviewer', 'claude', 1, 'read'],
  ]);
  assert.equal(agents[0]!.listens, true);
  assert.match(String(agents[1]!.told), /Your workstreams: canvas, masks\./);
});

test('a team written as team.toml reads back the same, and a change of it is said in a few words', () => {
  const team = checkTeam(rows);
  const read = readTeam(writeTeam(team));
  assert.deepEqual(checkTeam(read.rows, read.review), team);
  const changed = checkTeam([...rows.filter((one) => one.name !== 'gemini'), { name: 'docs', does: 'work', workstreams: ['docs'], program: 'claude', model: 'm1' }]);
  assert.equal(teamChange(team, changed), 'added docs (work); took away gemini');
});
