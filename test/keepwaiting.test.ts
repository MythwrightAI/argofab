// How an agent is told to keep listening (argofab-175, decision 0053): in the foreground, a wait at a time, again and
// again in the same turn; in the background only where its program is woken by a command that ends there. Told to
// wait in the background and nothing else, a program that is not woken so answered once and went quiet. Every place
// that says the rule is read here: the line pasted, what `connect` and an empty `wait` print, and both instruction pages.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { keepWaiting, ROOT, waitAgain } from '../shared/brand.ts';
import { pastedLines } from '../server/channelled.ts';

/** A sentence that tells an agent to leave a wait in the background with no condition on its program. */
const UNCONDITIONAL = /keep[^.]*running\s+in\s+the\s+background/i;
/** The condition every mention of the background carries. */
const ONLY_IF = /only if your program wakes you when a (background command|command left running in the background) ends/i;
const AGAIN = /again and again/;
const SAME_TURN = /(without ending|do not end) your turn/;

const page = (name: string) => readFileSync(join(ROOT, name), 'utf8');

test('the rule pasted and printed is to wait again and again in the same turn', () => {
  const pasted = keepWaiting('argofab');
  assert.match(pasted, /^Between messages, run `argofab wait` again and again without ending your turn/);
  assert.match(pasted, ONLY_IF);
  assert.doesNotMatch(pasted, UNCONDITIONAL);
  // The foreground comes first: an agent that reads only the start of the line still waits where it is heard.
  assert.ok(pasted.indexOf('`argofab wait`') < pasted.indexOf('--forever'), 'the wait a turn can hold is named before the one left running');
});

test('a wait that found nothing says to wait again now, in the same turn', () => {
  const said = waitAgain('argofab');
  assert.match(said, /^Run `argofab wait` again now, and do not end your turn/);
  assert.match(said, ONLY_IF);
});

test("the line pasted to an agent of the person's own in a channel says the same", () => {
  const last = pastedLines({ name: 'an-interviewer', invitation: 'enrol_x', factory: 'http://127.0.0.1:7600', page: '@-topics-1', mw: 'mw' }).split('\n').at(-1)!;
  assert.match(last, AGAIN);
  assert.match(last, SAME_TURN);
  assert.match(last, ONLY_IF);
  assert.doesNotMatch(last, UNCONDITIONAL);
});

for (const name of ['AGENT-INSTRUCTIONS.md', 'INTERVIEWER.md']) {
  test(`${name} tells no agent to wait in the background unless its program is woken there`, () => {
    const text = page(name).replace(/\s+/g, ' ');
    assert.match(text, AGAIN, 'it says to wait again and again');
    assert.match(text, SAME_TURN, 'and not to end the turn');
    assert.match(text, ONLY_IF, 'and names the one case for the background');
    assert.doesNotMatch(text, UNCONDITIONAL);
    assert.match(text, /if you are not sure it does, wait in the foreground/, 'an agent that does not know its program waits in the foreground');
  });
}
