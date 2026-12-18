// An interview held in a channel, read as a session's entries (decision 0030): the brief, questions in decide and
// choices blocks, their answers kept beside them or replied in their thread, remarks, and the transcript's own
// entries put among them in the order said.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ChannelMessage } from '../shared/fromchannel.ts';
import { askedIn, chosenIn, entriesFromChannel, merged, questionBody, SKIPPED, whenOf } from '../shared/fromchannel.ts';
import type { Entry } from '../shared/session.ts';
import { fold } from '../shared/session.ts';

const ME = 'user:u1';
const AGENT = 'agent:interviewer';
const T = Date.parse('2026-12-13T10:00:00Z');
const message = (id: string, author: string, body: string, second: number, more: Partial<ChannelMessage> = {}): ChannelMessage => ({ id, author, body, created: T + second * 1000, ...more });

test('a question with two to four choices is posted as a decide block and read back whole', () => {
  const body = questionBody('Who will use it most?', ['Me alone', 'A small team', 'Anyone'], { name: 'q1', why: 'So the sign-in fits.' });
  assert.match(body, /```decide\nMe alone \| A small team \| Anyone\nname: q1\n```/);
  assert.deepEqual(askedIn(body), { question: 'Who will use it most?', options: ['Me alone', 'A small team', 'Anyone'], groups: [], multi: false, name: 'q1', why: 'So the sign-in fits.', by: 'decide' });
});

test('a question of any number of choices is a decide block: how many is Mythwright\'s to say (argofab-14)', () => {
  const ten = Array.from({ length: 10 }, (_, at) => `Tool ${at + 1}`);
  const body = questionBody('Which tools first?', ten, { name: 'q2', multi: true });
  assert.match(body, /```decide\nTool 1 \| Tool 2 \| .* \| Tool 10\nname: q2\nmany: yes\n```/);
  assert.deepEqual(askedIn(body), { question: 'Which tools first?', options: ten, groups: [], multi: true, name: 'q2', why: '', by: 'decide' });
  assert.equal(askedIn(questionBody('Which?', Array.from({ length: 101 }, (_, at) => `T${at + 1}`), { name: 'q3' }))!.options.length, 101);
});

test('the choices after a `group:` line stand under its heading, and the line is no choice', () => {
  const groups = [{ name: 'Colour', choices: ['Red', 'Green'] }, { name: 'Size', choices: ['Small', 'Large'] }];
  const body = questionBody('Which?', ['None', 'Red', 'Green', 'Small', 'Large'], { name: 'q1', groups });
  assert.match(body, /```decide\nNone\ngroup: Colour\nRed \| Green\ngroup: Size\nSmall \| Large\nname: q1\n```/);
  assert.deepEqual([askedIn(body)!.options, askedIn(body)!.groups], [['None', 'Red', 'Green', 'Small', 'Large'], groups]);
});

test('said again in the channel, a question takes one or several as it now says, reworded or asked once more', () => {
  const ask = (id: string, multi: boolean, at: number, history: object[] = []) => message(id, AGENT, questionBody('Which?', ['A', 'B'], { name: 'q1', multi }), at, { decided: [{ block: 'q1', history }] });
  const of = (...messages: ChannelMessage[]) => fold(merged([], entriesFromChannel([message('m1', ME, 'An editor', 0), ...messages], ME))).questions[0]!.multi;
  assert.equal(of(ask('m2', false, 5), ask('m3', true, 9)), true);
  assert.equal(of(ask('m2', true, 5, [{ nth: 1, choice: 'A', by: ME, at: T + 7000 }]), ask('m3', false, 9)), false);
});

test('where Mythwright says how it read a question, that is how it is drawn', () => {
  const read = { block: 'q1', choices: ['None', 'Red', 'Green', 'Last'], groups: [{ name: 'Colour', choices: ['Red', 'Green'] }, { name: '', choices: ['Last'] }], many: true };
  const said = entriesFromChannel([message('m1', ME, 'An editor', 0), message('m2', AGENT, 'Which?\n\n```decide\nsomething written another way\nname: q1\n```', 5, { decided: [read] })], ME);
  const asked = said[1] as { options: string[]; groups?: unknown; multi: boolean };
  assert.deepEqual([asked.options, asked.groups, asked.multi], [read.choices, [{ name: 'Colour', choices: ['Red', 'Green'] }], true], 'its group of no heading is of none');
});

test('a choices block, as a channel from before says one, is still read and answered in its thread', () => {
  const options = ['One', 'Two', 'Three', 'Four', 'Five'];
  const body = `Which views?\n\n\`\`\`choices\n${options.join(' | ')}\nname: q2\nmany: yes\n\`\`\``;
  const asked = askedIn(body)!;
  assert.equal(asked.by, 'reply');
  assert.equal(asked.multi, true);
  assert.deepEqual(asked.options, options);
  assert.deepEqual(chosenIn('Chose: Two | Five | Nine\nand a map', options), { chosen: ['Two', 'Five'], text: 'and a map' });
  assert.deepEqual(chosenIn('just words', options), { chosen: [], text: 'just words' });
});

test('a message with no block asks nothing', () => {
  assert.equal(askedIn('Thanks, that settles the layout.'), null);
});

test('times in milliseconds or seconds are read as the same moment', () => {
  assert.equal(whenOf(T), whenOf(T / 1000));
  assert.equal(whenOf(new Date(T).toISOString()), new Date(T).toISOString());
});

test('the channel is read as the brief, questions, answers, changes of them, messages and remarks', () => {
  const said = entriesFromChannel(
    [
      message('m1', ME, 'A photo editor for my shop', 0),
      message('m2', AGENT, questionBody('Who will use it?', ['Me', 'My team'], { name: 'q1' }), 5, {
        decided: [{ block: 'q1', history: [{ nth: 1, choice: 'Me', chosen: ['Me'], comment: null, by: ME, at: T + 9000 }, { nth: 2, choice: 'My team', chosen: ['My team'], comment: 'two of us', by: ME, at: T + 20000 }] }],
      }),
      message('m3', AGENT, 'Good, a small team then.', 21),
      message('m4', ME, 'Also, it should work offline.', 30),
      // A choices block, as a channel from before decide took more than four says one.
      message('m5', AGENT, 'Which tools?\n\n```choices\nCrop | Layers | Text | Filters | Brushes\nname: q2\nmany: yes\n```', 40),
      message('m6', ME, 'Chose: Crop | Layers\nand quick undo', 50, { thread: 'm5' }),
      message('m7', 'user:someone-else', 'hello', 55),
    ],
    ME,
  );
  assert.deepEqual(
    said.map((one) => [one.kind, 'question' in one ? one.question : 'id' in one ? one.id : '', one.message]),
    [
      ['brief', '', 'm1'],
      ['ask', 'Who will use it?', 'm2'],
      ['answer', 'q1', 'm2'],
      ['revise', 'q1', 'm2'],
      ['say', 'm1', 'm3'],
      ['message', '', 'm4'],
      ['ask', 'Which tools?', 'm5'],
      ['answer', 'q2', 'm6'],
    ],
  );
  const answer = said.find((one) => one.kind === 'answer' && one.question === 'q2');
  assert.deepEqual(answer && answer.kind === 'answer' && [answer.chosen, answer.text], [['Crop', 'Layers'], 'and quick undo']);
  const asked = said.find((one) => one.kind === 'ask');
  assert.deepEqual([asked?.block, asked?.by], ['q1', 'decide']);
});

test('an answer by anyone but the person is not read as theirs', () => {
  const said = entriesFromChannel(
    [
      message('m1', ME, 'An editor', 0),
      message('m2', AGENT, questionBody('Dark or light?', ['Dark', 'Light'], { name: 'q1' }), 1, { decided: [{ block: 'q1', history: [{ nth: 1, choice: 'Dark', by: 'user:other', at: T + 2000 }] }] }),
    ],
    ME,
  );
  assert.deepEqual(said.map((one) => one.kind), ['brief', 'ask']);
});

test('a skipped question is said as skipped', () => {
  const said = entriesFromChannel(
    [message('m1', ME, 'An editor', 0), message('m2', AGENT, questionBody('Dark or light?', ['Dark', 'Light'], { name: 'q1' }), 1, { decided: [{ block: 'q1', history: [{ nth: 1, choice: null, comment: SKIPPED, by: ME, at: T + 3000 }] }] })],
    ME,
  );
  const answer = said.at(-1)!;
  assert.deepEqual(answer.kind === 'answer' && [answer.skipped, answer.text], [true, '']);
});

test('the same question asked again is a change of its words, or (answered) asked once more', () => {
  const said = entriesFromChannel(
    [
      message('m1', ME, 'An editor', 0),
      message('m2', AGENT, questionBody('Dark?', ['Yes', 'No'], { name: 'q1' }), 1),
      message('m3', AGENT, questionBody('Dark theme?', ['Yes', 'No'], { name: 'q1' }), 2, { decided: [{ block: 'q1', history: [{ nth: 1, choice: 'Yes', by: ME, at: T + 4000 }] }] }),
      message('m4', AGENT, questionBody('Dark theme, really?', ['Yes', 'No', 'Both'], { name: 'q1' }), 5),
    ],
    ME,
  );
  assert.deepEqual(said.map((one) => one.kind), ['brief', 'ask', 'reword', 'answer', 'reask']);
});

test('the transcript’s own entries go among the channel’s in the order said, numbered again, the files kept with theirs', () => {
  const own: Entry[] = [
    { kind: 'started', from: 'person', seq: 1, at: new Date(T - 1000).toISOString() },
    { kind: 'steps', from: 'system', steps: [], change: 'began', seq: 2, at: new Date(T - 1000).toISOString() },
    { kind: 'note', from: 'agent', id: 'n1', step: 'purpose', text: 'For a shop', replaces: null, seq: 3, at: new Date(T + 6000).toISOString() },
  ];
  const file = { id: 'f1', name: 'mock.png', size: 3, type: 'image/png', path: '/x/mock.png' };
  const heard = entriesFromChannel([message('m1', ME, 'A photo editor', 0), message('m2', AGENT, questionBody('Who?', ['Me', 'Us'], { name: 'q1' }), 5, { decided: [{ block: 'q1', history: [{ nth: 1, choice: 'Me', by: ME, at: T + 7000 }] }] })], ME);
  const all = merged(own, heard, { m1: [file], 'm2#1': [file] });
  assert.deepEqual(all.map((one) => [one.seq, one.kind, one.own ?? null]), [
    [1, 'started', 1],
    [2, 'steps', 2],
    [3, 'brief', null],
    [4, 'ask', null],
    [5, 'note', 3],
    [6, 'answer', null],
  ]);
  assert.deepEqual(all.filter((one) => 'files' in one && one.files).map((one) => one.kind), ['brief', 'answer']);
  const state = fold(all);
  assert.equal(state.brief, 'A photo editor');
  assert.deepEqual(state.questions[0]?.answer?.chosen, ['Me']);
});

test('a project is first named by the first words of what the person wants made, never ending on a small word', async () => {
  const { firstName } = await import('../server/channelled.ts');
  assert.deepEqual(firstName('A tile map editor for my game, with layers'), { id: 'a-tile-map-editor', title: 'A tile map editor' });
  assert.deepEqual(firstName('A photo editor for my shop'), { id: 'a-photo-editor-for-my-shop', title: 'A photo editor for my shop' });
  assert.deepEqual(firstName('   '), { id: 'a-new-application', title: 'A new application' });
});
