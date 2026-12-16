// What the drawer beside a view lists of the interview (shared/conversation.ts, argofab-88).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conversation } from '../shared/conversation.ts';
import type { Entry } from '../shared/said.ts';

const said = (...all: object[]) => all.map((one, at) => ({ seq: at + 1, at: `2026-12-15T15:4${at}:00Z`, ...one }) as Entry);
const question = (id: string, text: string) => ({ id, question: text }) as never;

test('the conversation is what was said, in order, without the question open now or a message taken back', () => {
  const entries = said(
    { kind: 'started', from: 'person' },
    { kind: 'brief', from: 'person', text: 'A level editor' },
    { kind: 'ask', from: 'agent', id: 'q1', question: 'For what?' },
    { kind: 'answer', from: 'person', question: 'q1', chosen: ['Platformers'], text: 'and puzzles', skipped: false },
    { kind: 'say', from: 'agent', id: 'm1', text: 'Noted.' },
    { kind: 'say', from: 'agent', id: 'm2', text: 'A slip.' },
    { kind: 'message', from: 'person', text: 'Dark, please' },
    { kind: 'ask', from: 'agent', id: 'q2', question: 'Which tiles?' },
  );
  const lines = conversation(entries, { questions: [question('q1', 'What is it for?'), question('q2', 'Which tiles?')], open: question('q2', 'Which tiles?'), unsaid: ['m2'] });
  assert.deepEqual(lines.map((one) => [one.who, one.text]), [['person', 'A level editor'], ['agent', 'What is it for?'], ['person', 'Platformers\n\nand puzzles'], ['agent', 'Noted.'], ['person', 'Dark, please']]);
});

test('changes asked for are one line of it, each a point; a comment says where it is pinned, and a version that came is there to go to', () => {
  const lines = conversation(
    said(
      { kind: 'changes', from: 'person', version: 1, text: '1. a\n2. b', items: ['Larger tiles', 'A minimap'] },
      { kind: 'spec', from: 'agent', version: 2 },
      { kind: 'pin', from: 'person', id: 'p1', target: 'prototype', text: 'This one greener' },
      { kind: 'pin-reply', from: 'agent', pin: 'p1', text: 'Green it is.' },
    ),
    { questions: [], open: null, unsaid: [] },
  );
  assert.deepEqual(lines.map((one) => [one.who, one.text, one.pin ?? one.part ?? '']), [['person', '- Larger tiles\n- A minimap', ''], ['agent', 'The spec is written, version 2.', 'spec'], ['person', 'This one greener', 'p1'], ['agent', 'Green it is.', 'p1']]);
});
