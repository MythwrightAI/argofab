// The services the person named, a card each (argofab-77): held to their shape, asked as one question whose choices are
// what each could do, and what is written and done on the cards said in words with the answer.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describe } from '../cli/print.ts';
import type { Service } from '../shared/services.ts';
import { servicesOf, ServicesRefused, wordsOfServices } from '../shared/services.ts';
import type { Asked, Entry } from '../shared/session.ts';
import { admit, fold } from '../shared/session.ts';

const SHEETS = { name: 'Google Sheets', line: 'Your run times, where you can chart them', does: ['Keep each solved kernel as a row', 'A chart of your run times'], needs: 'your own OAuth client id', leaves: 'the numbers of each run', icon: 'visual:sheets.svg' };
const given = [SHEETS, { name: 'Notion', line: '', does: ['Notes beside each lesson', 'A page a lesson'] }, { name: 'my calendar', line: '', does: [], which: ['Google Calendar', 'Outlook'] }, { name: 'Zorbly', line: '', does: ['x'], trouble: 'I do not know this one, and will not guess what it can do.' }];

test('the cards are held to their shape, and one that cannot be connected says so with nothing to tick', () => {
  const all = servicesOf(given);
  assert.deepEqual(all.map((one) => [one.name, one.does.length, one.icon ?? '', Boolean(one.trouble)]), [['Google Sheets', 2, 'visual:sheets.svg', false], ['Notion', 2, '', false], ['My calendar', 0, '', false], ['Zorbly', 0, '', true]]);
  assert.deepEqual(['notion', 'eBay', 'n8n', 'my calendar'].map((name) => servicesOf([{ ...SHEETS, name }])[0]!.name), ['Notion', 'eBay', 'n8n', 'My calendar'], 'a capital, but where the name has its own way');
  assert.equal(servicesOf([{ ...SHEETS, icon: 'https://example.com/x.svg' }])[0]!.icon, undefined, 'nothing but a picture that was sent');
  for (const [wrong, why] of [[[], /a list/], [[{ name: 'Notion', does: ['One'] }], /Notion has 1 things it could do/], [[SHEETS, { ...SHEETS, name: 'google sheets' }], /given twice/], [[{ ...SHEETS, name: '' }], /its name/], [[{ name: 'Cal', does: [], which: ['One'] }], /two or more/]] as const) assert.throws(() => servicesOf(wrong), (error: Error) => error instanceof ServicesRefused && why.test(error.message));
});

test('they are one question, several to choose, and the agent hears what was ticked and what was said on each card', () => {
  const entries = [{ kind: 'started', from: 'system', seq: 0, at: 't' }, { kind: 'brief', from: 'person', text: 'A lab', seq: 1, at: 't' }] as Entry[];
  const add = (asked: Asked) => entries.push({ ...admit(fold(entries), asked), seq: entries.length, at: 't' } as Entry);
  add({ kind: 'steps', steps: [{ name: 'Extensions', learn: 'What it connects to' }], by: 'agent' } as Asked);
  add({ kind: 'ask', question: 'What should each of these do?', services: given });
  const open = fold(entries).open!;
  assert.ok(open.multi);
  assert.deepEqual(open.options, ['Google Sheets: Keep each solved kernel as a row', 'Google Sheets: A chart of your run times', 'Notion: Notes beside each lesson', 'Notion: A page a lesson', 'My calendar is Google Calendar', 'My calendar is Outlook']);
  assert.equal(open.services?.length, 4);
  const words = wordsOfServices(open.services as Service[], { 'Google Sheets': ' one sheet a lesson ', Zorbly: 'gone' }, ['Zorbly'], ['Trello']);
  assert.equal(words, 'Google Sheets: one sheet a lesson\nLeave out Zorbly.\nAlso connect Trello.');
  add({ kind: 'answer', question: 'q1', chosen: ['Google Sheets: A chart of your run times', 'My calendar is Outlook'], text: words });
  assert.match(describe(entries.at(-1)!, fold(entries), 'argofab'), /chose: Google Sheets: A chart of your run times; My calendar is Outlook[\s\S]*Also connect Trello\./);
});
