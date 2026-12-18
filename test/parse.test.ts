// How the agent's command line reads what it is asked, what it prints, and the spec's Markdown read into blocks.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe, extensionsSection, standing, stepsTable } from '../cli/print.ts';
import { COMMANDS, help, Misread, optionsOf, parse, secondsOf } from '../cli/parse.ts';
import type { Entry } from '../shared/session.ts';
import { groupedOf } from '../shared/choices.ts';
import { fold } from '../shared/session.ts';
import { blocks } from '../ui/blocks.ts';

const misread = (argv: string[], says: RegExp) => assert.throws(() => parse(argv, 'cli'), (error: unknown) => error instanceof Misread && says.test(error.message));

test('nothing, --help and help ask for the list of commands', () => {
  assert.equal(parse([]).command, 'help');
  assert.equal(parse(['--help']).command, 'help');
  assert.deepEqual(parse(['help', 'ask']), { command: 'help', words: 'ask', flags: {} });
  assert.deepEqual(parse(['ask', '--help']), { command: 'help', words: 'ask', flags: {} });
});

test('a question with its choices, why and several to choose', () => {
  const asked = parse(['ask', 'Who will use it?', '--options', 'Me|My team', '--why=It decides sharing', '--multi']);
  assert.deepEqual(asked, { command: 'ask', words: 'Who will use it?', flags: { options: 'Me|My team', why: 'It decides sharing', multi: true } });
  assert.deepEqual(optionsOf(asked.flags.options), ['Me', 'My team']);
  assert.deepEqual(optionsOf(' a | |b '), ['a', 'b']);
  assert.deepEqual(optionsOf(undefined), []);
});

test('choices are said under headings as Mythwright\'s decide takes them, and how is in the command\'s help (argofab-14)', () => {
  assert.deepEqual(groupedOf(optionsOf('None|group: Colour|Red|Green|group: Size|Small')), { options: ['None', 'Red', 'Green', 'Small'], groups: [{ name: 'Colour', choices: ['Red', 'Green'] }, { name: 'Size', choices: ['Small'] }] });
  assert.match(COMMANDS.ask!.usage, /group: Colour\|/);
});

test('words not quoted are joined, and -- ends the flags', () => {
  assert.equal(parse(['note', 'A', 'level', 'editor']).words, 'A level editor');
  assert.equal(parse(['say', '--', '--not-a-flag', 'said']).words, '--not-a-flag said');
  assert.equal(parse(['note', '-', 'dash']).words, '- dash');
});

test('every command takes --url', () => {
  assert.deepEqual(parse(['session', '--url', 'http://127.0.0.1:1']).flags, { url: 'http://127.0.0.1:1' });
});

test('what cannot be read is said, with where to look', () => {
  misread(['nope'], /"nope" is not a command; run cli help/);
  misread(['ask'], /ask needs words after it/);
  misread(['session', 'extra'], /takes no words/);
  misread(['wait', '--options', 'a'], /wait takes no --options; run cli help wait/);
  misread(['ask', 'Q', '--why'], /--why needs a value/);
  misread(['ask', 'Q', '--multi=yes'], /takes no value/);
});

test('a timeout is a number of seconds, held to the most', () => {
  assert.equal(secondsOf(undefined, 110, 280), 110);
  assert.equal(secondsOf('5', 110, 280), 5);
  assert.equal(secondsOf('9999', 110, 280), 280);
  assert.throws(() => secondsOf('soon', 110, 280), Misread);
});

test('help lists every command, and says one in full', () => {
  const all = help('cli');
  for (const name of Object.keys(COMMANDS)) assert.match(all, new RegExp(`^  ${name} `, 'm'));
  assert.match(help('cli', 'spec'), /^cli spec write \[--figures <folder>\] < spec.md/);
  assert.throws(() => help('cli', 'nope'), Misread);
});

test('what the person said is printed as a sentence with what to do next', () => {
  const entries: Entry[] = [
    { kind: 'started', from: 'system', seq: 1, at: 't' },
    { kind: 'ask', from: 'agent', id: 'q1', question: 'Who?', options: ['Me', 'Team'], why: '', multi: false, seq: 2, at: 't' },
    { kind: 'answer', from: 'person', question: 'q1', chosen: ['Me'], text: 'and later\nmy team', skipped: false, seq: 3, at: 't' },
  ];
  const state = fold(entries);
  assert.equal(describe(entries[2]!, state, 'cli'), 'The person answered q1 (Who?):\n  chose: Me\n  in their own words:\n  > and later\n  > my team');
  const beside = describe({ kind: 'message', from: 'person', text: 'Larger tiles', where: 'the prototype, version 1', seq: 4, at: 't' }, { ...state, phase: 'spec' }, 'cli');
  assert.match(beside, /wrote to you, looking at the prototype, version 1:\n  > Larger tiles\n/);
  assert.match(beside, /Where it asks for a change, make it now and write again what it is about: the spec \(cli spec write < spec\.md\), the prototype/);
  assert.match(describe({ kind: 'message', from: 'person', text: 'Offline?', seq: 4, at: 't' }, state, 'cli'), /wrote to you, in the Chat view:\n  > Offline\?\nAnswer them with cli say "\.\.\." before anything else, then go on: one short line that shows what you understood and what you will do with it/);
  assert.match(describe({ kind: 'approved', from: 'person', version: 2, seq: 4, at: 't' }, state, 'cli'), /approved version 2.*the interview goes on at the agent fleet. First write the plan to the project's board.*Next: propose the team.*team diagram/);
  const said = standing({ agent: { name: 'Stand-in', joined: 't' }, session: { id: 's1', entries, state }, unread: 0 }, 'cli');
  assert.match(said, /^Session s1: objective Purpose \(1 of 7\), interviewing\./);
  assert.match(said, /Questions: 1 asked, 1 answered\./);
  assert.match(said, /Next: cli ask the next question/);
});

test('the spec is read into headings, paragraphs, nested lists, tables, quotes and code', () => {
  const read = blocks('# Tile Forge\n\nA level\neditor.\n\n- one\n  - deeper\n- two\n\n1. first\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n> quoted\n\n```\ncode | here\n```\n\n---');
  assert.deepEqual(
    read.map((one) => one.kind),
    ['heading', 'paragraph', 'list', 'list', 'table', 'quote', 'code', 'rule'],
  );
  assert.deepEqual(read[1], { kind: 'paragraph', text: 'A level editor.' });
  const list = read[2] as Extract<(typeof read)[number], { kind: 'list' }>;
  assert.equal(list.items.length, 2);
  assert.equal(list.items[0]!.children[0]!.kind, 'list');
  assert.deepEqual(read[4], { kind: 'table', head: ['a', 'b'], rows: [['1', '2']] });
  assert.deepEqual(read[6], { kind: 'code', text: 'code | here' });
});

test("the agent reads the session's steps as a table, and is told plainly when the person changes them", () => {
  const steps = [
    { id: 'purpose', name: 'Purpose', learn: 'Why it exists' },
    { id: 'budget', name: 'Budget', learn: 'How much it may cost' },
    { id: 'confirm', name: 'Confirm', learn: '' },
  ];
  const entries: Entry[] = [
    { kind: 'started', from: 'system', seq: 1, at: 't' },
    { kind: 'steps', from: 'person', steps, change: 'added "Budget" (to learn: How much it may cost)', seq: 2, at: 't' },
    { kind: 'step', from: 'agent', step: 'budget', seq: 3, at: 't' },
  ];
  const state = fold(entries);
  const table = stepsTable(state);
  assert.match(table, / 1\. Purpose  done     Why it exists/);
  assert.match(table, / 2\. Budget   current  How much it may cost/);
  assert.match(table, / 3\. Confirm  to do    \(nothing said; find out what matters here\)/);
  assert.match(describe(entries[1]!, state, 'cli'), /^The person changed the objectives: added "Budget" \(to learn: How much it may cost\)\.\nRun cli objectives/);
  assert.match(standing({ agent: null, session: { id: 's', entries, state }, unread: 0 }, 'cli'), /objective Budget \(2 of 3\)/);
});

test('the spec\'s Extensions section is printed from the extensions recorded, each off until connected', () => {
  const entries: Entry[] = [
    { kind: 'started', from: 'system', seq: 1, at: 't' },
    { kind: 'extensions', from: 'agent', extensions: [{ name: 'Google Drive', does: 'open and save', supply: 'their own OAuth client id' }, { name: 'Sign in with GitHub', does: 'sign in', supply: '' }], seq: 2, at: 't' },
  ];
  const section = extensionsSection(fold(entries));
  assert.match(section, /^## Extensions\n\n- \*\*Google Drive\*\*: open and save\. The person supplies their own OAuth client id, never kept in the repository; it is off until they connect it\./);
  assert.match(section, /- \*\*Sign in with GitHub\*\*: sign in\. The person supplies what connecting it needs/);
  assert.match(extensionsSection(fold(entries.slice(0, 1))), /None for now\./);
});
