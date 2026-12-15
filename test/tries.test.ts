// What can be tried in a prototype (argofab-81): the list held to its shape, the must-haves it leaves out, and what the
// agent is told of the controls that do nothing.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deadOf, deadSaid, leftOut, mustHaves, triesIn, TriesRefused } from '../shared/tries.ts';

const SPEC = `# GPU Lab

## Must-haves for a first version

- **Change a kernel** and see it run
- Follow the lessons, in order: each ends in something to change
* See each thread as a cell, and memory as it is touched
1. Compare two runs

Not a must-have.

## Look and feel

- Warm`;

test('a list is its lines, each what works and where it is, or what is only shown and why', () => {
  assert.deepEqual(triesIn('works | Run a kernel | #tab-runs >> #run\n\nshown | Read its counters | A page cannot read them\nWorks | Zoom'), [
    { what: 'Run a kernel', works: true, at: '#tab-runs >> #run' },
    { what: 'Read its counters', works: false, why: 'A page cannot read them' },
    { what: 'Zoom', works: true },
  ]);
  for (const [wrong, why] of [['', /^A list of what can be tried/], ['Run a kernel', /is not a line of it/], ['shown | Read its counters', /say why/], [`works | ${'long '.repeat(40)}`, /too long/]] as const) assert.throws(() => triesIn(wrong), (error: Error) => error instanceof TriesRefused && why.test(error.message), wrong.slice(0, 20));
});

test("the spec's must-haves the list speaks of nowhere are the ones left out", () => {
  assert.deepEqual(mustHaves(SPEC), ['Change a kernel and see it run', 'Follow the lessons, in order: each ends in something to change', 'See each thread as a cell, and memory as it is touched', 'Compare two runs']);
  const tries = triesIn('works | Change the kernel and run it again\nworks | Follow lessons in order\nshown | See threads as cells with the memory touched | drawn once');
  assert.deepEqual(leftOut(SPEC, tries), ['Compare two runs']);
  assert.deepEqual(leftOut('# No list', tries), []);
});

test('a control that does nothing is told to the agent by its name and place; with none, nothing is said', () => {
  assert.deepEqual(deadOf([{ label: ' Save  as ', path: 'header > button#save' }, {}, 'x', null]), [{ label: 'Save as', path: 'header > button#save' }]);
  assert.equal(deadSaid(2, 14, []), '');
  assert.match(deadSaid(2, 14, [{ label: 'Save', path: 'button#save' }]), /^In prototype version 2, 1 of the 14 controls pressed did nothing that can be seen: "Save" \(button#save\)\. Make each do what it says, or take it out/);
});
