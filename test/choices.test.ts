// A question of many choices, in groups (argofab-14): read from an agent's words, held to what a question may offer, and
// when it is drawn as a long list.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { settings } from '../server/uploads.ts';
import { brand, envName, ROOT } from '../shared/brand.ts';
import { chosenSaid, groupedOf, isLong } from '../shared/choices.ts';
import type { Asked, Entry } from '../shared/session.ts';
import { admit, fold, Refused } from '../shared/session.ts';
import { signIn } from './signed.ts';

const play = (...asked: Asked[]): Entry[] => {
  const entries: Entry[] = [{ kind: 'brief', from: 'person', text: 'An editor', seq: 1, at: 't' }];
  for (const one of asked) entries.push({ ...admit(fold(entries), one), seq: entries.length + 1, at: 't' } as Entry);
  return entries;
};
const refused = (entries: Entry[], asked: Asked, says: RegExp, most?: number) => assert.throws(() => admit(fold(entries), asked, most), (error: unknown) => error instanceof Refused && says.test(error.message));
const many = (count: number, word = 'C') => Array.from({ length: count }, (_, at) => `${word}${at + 1}`);

test('a `group:` puts the choices after it under its heading, and is no choice itself', () => {
  assert.deepEqual(groupedOf(['None', 'group: Colour', 'Red', 'Green', 'group: Size', 'Small']), {
    options: ['None', 'Red', 'Green', 'Small'],
    groups: [
      { name: 'Colour', choices: ['Red', 'Green'] },
      { name: 'Size', choices: ['Small'] },
    ],
  });
  assert.deepEqual(groupedOf(['A', 'B']), { options: ['A', 'B'], groups: [] });
  // One with no heading ends the group before it; a heading said twice goes on with the first.
  assert.deepEqual(groupedOf(['group: A', 'one', 'group:', 'two', 'group: A', 'three']), { options: ['one', 'two', 'three'], groups: [{ name: 'A', choices: ['one', 'three'] }] });
});

test('a question takes up to a hundred choices, in groups, and keeps them through its answer', () => {
  const colours = { name: 'Colour', choices: many(20, 'Colour ') };
  const sizes = { name: 'Size', choices: many(10, 'Size ') };
  const state = fold(play({ kind: 'ask', question: 'Which?', options: [...colours.choices, ...sizes.choices], groups: [colours, sizes], multi: true }, { kind: 'answer', question: 'q1', chosen: ['Colour 17', 'Size 2'] }));
  assert.equal(state.questions[0]!.options.length, 30);
  assert.deepEqual(state.questions[0]!.groups, [colours, sizes]);
  assert.deepEqual(state.questions[0]!.answer?.chosen, ['Colour 17', 'Size 2']);
  assert.equal(fold(play({ kind: 'ask', question: 'Which?', options: many(100) })).open?.options.length, 100);
});

test('past the most, a question is refused with what to do instead; the most is the person’s to set', () => {
  refused(play(), { kind: 'ask', question: 'Which?', options: many(101) }, /101 choices.*at most 100.*most_choices.*narrow/);
  refused(play(), { kind: 'ask', question: 'Which?', options: many(21) }, /21 choices.*at most 20/, 20);
  refused(play({ kind: 'ask', question: 'Which?', options: ['A', 'B'] }), { kind: 'reword', question: 'q1', text: 'Which?', options: many(101) }, /at most 100/);
});

test('a group holds choices of the question, each once, under a heading', () => {
  const ask = (groups: { name: string; choices: string[] }[]): Asked => ({ kind: 'ask', question: 'Which?', options: ['A', 'B', 'C'], groups });
  refused(play(), ask([{ name: 'One', choices: ['Z'] }]), /"Z".*"One".*not one of the choices/);
  refused(play(), ask([{ name: 'One', choices: ['A'] }, { name: 'Two', choices: ['A'] }]), /"A" is in two groups/);
  refused(play(), ask([{ name: ' ', choices: ['A'] }]), /heading/);
});

test('reworded or asked again with other choices, the groups are those said with them; with none said they stay', () => {
  const groups = [{ name: 'One', choices: ['A', 'B'] }];
  const asked: Asked = { kind: 'ask', question: 'Which?', options: ['A', 'B', 'C'], groups };
  assert.deepEqual(fold(play(asked, { kind: 'reword', question: 'q1', text: 'Which one?' })).open?.groups, groups);
  assert.deepEqual(fold(play(asked, { kind: 'reword', question: 'q1', text: 'Which?', options: ['D', 'E'] })).open?.groups, null);
  const again = fold(play(asked, { kind: 'answer', question: 'q1', chosen: ['A'] }, { kind: 'reask', question: 'q1', why: 'it changed', options: ['D', 'E'], groups: [{ name: 'Two', choices: ['E'] }] }));
  assert.deepEqual(again.open?.groups, [{ name: 'Two', choices: ['E'] }]);
});

test('a question with pictures keeps to twelve choices in no groups, its choices standing beside the picture', () => {
  refused(play(), { kind: 'ask', question: 'Which?', options: many(13), show: 'visual:a.svg' }, /picture.*at most 12/);
  refused(play(), { kind: 'ask', question: 'Which?', options: ['A', 'B'], shows: ['visual:a.svg', null], groups: [{ name: 'One', choices: ['A'] }] }, /picture.*no groups/);
  refused(play({ kind: 'ask', question: 'Which?', options: ['A', 'B'], show: 'visual:a.svg' }), { kind: 'reword', question: 'q1', text: 'Which?', options: many(13) }, /picture.*at most 12/);
});

test('past twelve choices, or in groups, a question is a long list; with pictures or services never', () => {
  assert.equal(isLong({ options: many(12) }), false);
  assert.equal(isLong({ options: many(13) }), true);
  assert.equal(isLong({ options: ['A', 'B'], groups: [{ name: 'One', choices: ['A'] }] }), true);
  assert.equal(isLong({ options: many(13), show: 'visual:a.svg' }), false);
  assert.equal(isLong({ options: many(13), shows: [null, 'visual:a.svg'] }), false);
  assert.equal(isLong({ options: many(13), services: [] }), false);
});

test('what is chosen of many is said in a line, in the order they are offered, how many first', () => {
  const question = { options: many(30) };
  assert.equal(chosenSaid(question, []), '');
  assert.equal(chosenSaid(question, ['C3']), 'Chosen: C3');
  assert.equal(chosenSaid(question, ['C17', 'C3']), '2 chosen: C3, C17');
});

test('the most choices is a line of settings.toml, a hundred where nothing usable is said', () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const data = mkdtempSync(join(ROOT, 'target', 'choices-'));
  try {
    assert.equal(settings(data).mostChoices, 100);
    const file = join(data, 'settings.toml');
    const text = readFileSync(file, 'utf8');
    assert.match(text, /^most_choices = 100$/m);
    assert.equal(settings(data).mostChoices, 100, 'read back as written');
    for (const [said, held] of [['40', 40], ['1', 100], ['5000', 100], ['lots', 100]] as const) {
      writeFileSync(file, text.replace('most_choices = 100', `most_choices = ${said}`));
      assert.equal(settings(data).mostChoices, held, said);
    }
    writeFileSync(file, text.replace('most_choices = 100\n', ''));
    assert.equal(settings(data).mostChoices, 100, 'a file from before says nothing of it');
  } finally {
    rmSync(data, { recursive: true, force: true });
  }
});

test('the agent asks under headings with the real command line, is told headings would help, and what to do past the most', async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'choices-'));
  const data = join(scratch, 'data');
  const served = await serve({ port: 0, data });
  const url = `http://127.0.0.1:${served.port}`;
  try {
    const fetch = await signIn(url, data);
    const post = async (path: string, body: unknown = {}) => (await (await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json()) as any;
    const cli = (args: string[], input = '') =>
      new Promise<{ code: number | null; said: string }>((done) => {
        const ran = spawn(process.execPath, [join(ROOT, brand.id), ...args, '--url', url], { env: { ...process.env, [envName('CONFIG_DIR')]: join(scratch, 'config') } });
        let said = '';
        for (const from of [ran.stdout, ran.stderr]) from.on('data', (part: Buffer) => (said += part.toString()));
        ran.on('close', (code) => done({ code, said }));
        ran.stdin.end(input);
      });
    const open = async () => ((await (await fetch(`${url}/api/state`)).json()) as any).session.state.open;
    await post('/api/begin', { text: 'A tile map editor' });
    const joined = await cli(['connect', '--name', 'Check'], (await post('/api/invitation')).code);
    assert.equal(joined.code, 0, joined.said);
    const asked = await cli(['ask', 'Which?', '--multi', '--options', `None|group: Colour|${many(9, 'Colour ').join('|')}|group: Size|Small|Large`]);
    assert.equal(asked.code, 0, asked.said);
    assert.match(asked.said, /with 12 choices/);
    assert.doesNotMatch(asked.said, /under headings/);
    assert.deepEqual([(await open()).options.length, (await open()).groups], [12, [{ name: 'Colour', choices: many(9, 'Colour ') }, { name: 'Size', choices: ['Small', 'Large'] }]]);
    const over = await cli(['reword', 'q1', 'Which?', '--options', many(101).join('|')]);
    assert.notEqual(over.code, 0);
    assert.match(over.said, /101 choices; a question offers at most 100.*narrow/);
    await post('/api/answer', { question: 'q1', chosen: ['Colour 4', 'Large'] });
    assert.match((await cli(['ask', 'And?', '--options', many(11).join('|')])).said, /11 choices are many to read in one list.*group: Colour/);
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
