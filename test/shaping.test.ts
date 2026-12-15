// The wait before approval (argofab-79): a spec sent a section at a time, what is being made and how it stands, and how
// long the same wait was before.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Draft } from '../server/draft.ts';
import { Progress } from '../server/progress.ts';
import type { Making } from '../shared/shaping.ts';
import { approvalWait, drafted, draftText, figuresIn, itemsOf, sectionsIn } from '../shared/shaping.ts';
import { SPEC_SECTIONS } from '../shared/steps.ts';

const NONE = { title: '', sections: [] };
const making = (more: Partial<Making>): Making => ({ draft: NONE, spec: null, figures: [], prototype: false, cards: null, tasks: [], ...more });
const stands = (more: Partial<Making>) => Object.fromEntries(itemsOf(making(more)).map((one) => [one.id, one.said ? `${one.stands}, ${one.said}` : one.stands]));

test('a piece of the spec is its sections; sent again one takes its own place, and all stand in the spec\'s order', () => {
  const first = sectionsIn('# GPU Lab\n\n## Screens and panels\n\nOne.\n\n```\n## not a heading\n```\n\n## What it is\n\nA lab.');
  assert.deepEqual([first.title, first.sections.map((one) => one.heading)], ['GPU Lab', ['Screens and panels', 'What it is']]);
  const all = drafted(drafted(NONE, first), sectionsIn('## Platform\n\nThe web.\n\n## What it is\n\nA better lab.'));
  assert.deepEqual(all.sections.map((one) => one.heading), ['What it is', 'Screens and panels', 'Platform']);
  assert.equal(all.sections[0]!.text, 'A better lab.');
  assert.deepEqual(sectionsIn(draftText(all)), all, 'one document, read back the same');
  assert.deepEqual(figuresIn('![a](shots/level.png)\n![b](level.png) ![c](https://x.y/z.png)'), ['level.png']);
});

test('only what arrived is done, and only what the agent says it is at is being made', () => {
  const draft = sectionsIn('## What it is\n\nA lab.\n\n## Screens and panels\n\n![Threads](threads.svg)\n![Runs](runs.svg)');
  const now = stands({ draft, figures: ['threads.svg'], tasks: [{ words: 'Writing the look and feel', state: 'doing' }, { words: 'Making the prototype', state: 'done' }] });
  assert.deepEqual([now['what-it-is'], now['screens-and-panels'], now['look-and-feel'], now.platform, now.figures, now.prototype, now.plan], ['done', 'done', 'doing', 'waiting', 'doing, 1 of 2', 'waiting', 'waiting']);
  assert.equal(itemsOf(making({})).filter((one) => one.kind === 'section').length, SPEC_SECTIONS.length, 'with nothing said, what is expected');
  assert.ok(itemsOf(making({})).every((one) => one.stands === 'waiting'));
  const whole = stands({ spec: '# Lab\n\n## What it is\n\nA lab.\n\n## Sound\n\nNone.', prototype: true, cards: 9 });
  assert.deepEqual(whole, { 'what-it-is': 'done', sound: 'done', prototype: 'done', plan: 'done, 9 cards' }, 'the spec as it was written, and no pictures where it has none');
});

test('the draft is a file of the session until the whole is written, and is there after the panel starts again', () => {
  const folder = mkdtempSync(join(tmpdir(), 'draft-'));
  try {
    const at = (session: string) => join(folder, session);
    mkdirSync(at('s'));
    new Draft(at).add('s', '# Lab\n\n## What it is\n\nA lab.');
    const again = new Draft(at);
    assert.equal(again.of('s').sections[0]?.heading, 'What it is');
    again.done('s');
    assert.deepEqual([again.of('s'), new Draft(at).of('s')], [NONE, NONE]);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test('the rest is being made from the first spec until the agent waits, and how long it took is kept from before', () => {
  const progress = new Progress();
  assert.equal(progress.since(8), false, 'nothing is known of a wait before the server began');
  progress.waited(7, false);
  assert.ok(progress.since(8));
  progress.waited(12, true);
  assert.ok(!progress.since(8));
  const at = (s: number) => new Date(s * 1000).toISOString();
  const entries = [{ kind: 'answer', from: 'person', at: at(10) }, { kind: 'spec', from: 'agent', at: at(100) }, { kind: 'prototype', from: 'agent', at: at(190) }, { kind: 'changes', from: 'person', at: at(400) }, { kind: 'prototype', from: 'agent', at: at(500) }] as const;
  assert.equal(approvalWait(entries), 180_000);
  assert.equal(approvalWait(entries.slice(0, 1)), null);
});
