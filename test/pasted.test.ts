// What is put into the lines the person pastes to their agent, held in a channel (argofab-67): the agent's name, its
// invitation, the page and Mythwright's address are plain names, quoted where a shell reads them, and anything else is
// refused in a sentence before a line is made.

import assert from 'node:assert/strict';
import test from 'node:test';
import { appWay, pastedLines } from '../server/channelled.ts';

const plain = { name: 'a-sound-editor-interviewer', invitation: 'enrol_standin_a-sound-editor-interviewer', factory: 'http://127.0.0.1:7600', page: '@-topics-12', mw: 'mw' };

test('the lines are made of plain names, each quoted where a shell reads it', () => {
  const lines = pastedLines(plain).split('\n');
  assert.equal(lines.length, 5);
  assert.equal(lines[2], "Join the project as the agent a-sound-editor-interviewer (the invitation works once): printf '%s' 'enrol_standin_a-sound-editor-interviewer' | mw agent join --url 'http://127.0.0.1:7600' --program \"<the program you are>\"");
  assert.equal(lines[3], "Then read everything you are told: mw --as 'a-sound-editor-interviewer' page show '@-topics-12' --url 'http://127.0.0.1:7600'");
  // The wait is in the foreground, again and again; in the background only for a program woken by it (argofab-175).
  assert.equal(lines[4], "Between messages run mw --as 'a-sound-editor-interviewer' agent connect --wait 110 --url 'http://127.0.0.1:7600' again and again without ending your turn, so that I am heard; leave it running in the background instead only if your program wakes you when a background command ends.");
  // An mw of its own, at a path with a space: quoted as one word, and named as the one to run.
  assert.match(pastedLines({ ...plain, mw: '/opt/a b/engine/mw' }), /run '\/opt\/a b\/engine\/mw': no other mw reaches this project/);
});

test('a name, an invitation, a page or an address that is not plain makes no lines', () => {
  const refusals: [string, Partial<typeof plain>][] = [
    ['name', { name: 'x; touch /tmp/owned' }],
    ['name', { name: "it's" }],
    ['invitation', { invitation: "a'$(id)'" }],
    ['invitation', { invitation: '' }],
    ['page', { page: 'p 1 && id' }],
    ['page', { page: '@' }],
    ['page', { page: 'topics@elsewhere' }],
    ['address', { factory: 'http://127.0.0.1:7600/$(id)' }],
    ['address', { factory: 'file:///etc/passwd' }],
    ['address', { factory: 'http://127.0.0.1:7600 --as root' }],
  ];
  for (const [what, changed] of refusals) {
    assert.throws(() => pastedLines({ ...plain, ...changed }), (error: Error) => error.message.includes(what) && /plain/.test(error.message), `${what}: ${JSON.stringify(changed)}`);
    assert.throws(() => appWay(changed.name ?? plain.name, changed.invitation ?? plain.invitation, changed.factory ?? plain.factory, changed.page ?? plain.page), /plain/, `the app's way too: ${JSON.stringify(changed)}`);
  }
});

test('an address with a path, a port or a bracketed loopback is plain', () => {
  for (const factory of ['https://mythwright.example.org', 'http://[::1]:7600', 'http://127.0.0.1:7600/base/'])
    assert.ok(pastedLines({ ...plain, factory }).includes(`--url '${factory}'`), factory);
});

test("the app's way quotes what its terminal line reads", () => {
  const way = appWay(plain.name, plain.invitation, plain.factory, plain.page);
  assert.equal(way.join, "printf '%s' 'enrol_standin_a-sound-editor-interviewer' | mw agent join --url 'http://127.0.0.1:7600' --program \"<the app's name>\"");
  assert.deepEqual(JSON.parse(way.config).mcpServers.mythwright.args, ['mcp', '--as', plain.name, '--url', plain.factory]);
});
