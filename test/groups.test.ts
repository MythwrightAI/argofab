// The left column's groups as data (shared/groups.ts): Initial setup and Build setup by default, any other an objective
// names after them; how far each has come; and the group kept in the session's steps file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countOf, groupsOf } from '../shared/groups.ts';
import { DEFAULT_STEPS, FIXED_STEPS } from '../shared/steps.ts';
import { readSteps, writeSteps } from '../server/stepsfile.ts';

test('by default the objectives stand in Initial setup, with the initial instructions and Edit objectives, and those every interview ends with in Build setup', () => {
  const groups = groupsOf([...DEFAULT_STEPS, ...FIXED_STEPS], true);
  assert.deepEqual(
    groups.map((one) => [one.name, one.lines.join(',')]),
    [
      ['Initial setup', `start,${DEFAULT_STEPS.map((one) => one.id).join(',')},edit`],
      ['Build setup', FIXED_STEPS.map((one) => one.id).join(',')],
    ],
  );
  assert.deepEqual(groupsOf(DEFAULT_STEPS, false)[0]!.lines[0], 'purpose', 'no initial instructions where there are none to show');
});

test('an objective that names a group stands in it: one of the two by its name, any other after them', () => {
  const steps = [
    { id: 'a', name: 'A', learn: '' },
    { id: 'b', name: 'B', learn: '', group: 'Research' },
    { id: 'c', name: 'C', learn: '', group: 'build setup' },
    { id: 'd', name: 'D', learn: '', group: 'Research' },
  ];
  assert.deepEqual(
    groupsOf(steps, true).map((one) => [one.id, one.name, one.lines.join(',')]),
    [
      ['setup', 'Initial setup', 'start,a,edit'],
      ['build', 'Build setup', 'c'],
      ['research', 'Research', 'b,d'],
    ],
  );
});

test('a group counts its lines done, Edit objectives aside', () => {
  const [setup] = groupsOf(DEFAULT_STEPS.slice(0, 3), true);
  assert.deepEqual(countOf(setup!, (line) => line === 'start' || line === 'purpose'), { done: 2, of: 4 });
});

test('the steps file keeps an objective\'s group', () => {
  const steps = [{ id: 'a', name: 'A', learn: 'x' }, { id: 'b', name: 'B', learn: 'y', group: 'Research' }];
  assert.deepEqual(readSteps(writeSteps(steps)), steps);
});
