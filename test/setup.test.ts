// What Mythwright sets up for the application: the checks a setup is held to, its commands read and written.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { argv, checkSetup, line, readSetup, request, setupChange, words, writeSetup } from '../shared/setup.ts';

test('a setup runs only the mw commands that make or set something of the project, and never takes anything away', () => {
  const [env] = checkSetup([{ name: 'dev', kind: 'environment', gives: 'Where it runs', run: ['project', 'environment', '{project}', 'dev', 'add'] }]);
  assert.deepEqual(argv(env!, 'tile-forge'), ['project', 'environment', 'tile-forge', 'dev', 'add']);
  assert.equal(env!.keep, true);
  assert.throws(() => checkSetup([{ name: 'x', run: 'secret set token' }]), /runs `mw secret`; a setup makes or sets something of the project/);
  assert.throws(() => checkSetup([{ name: 'x', run: 'project environment {project} dev remove' }]), /says "remove": a setup only makes and sets things/);
  assert.throws(() => checkSetup([{ name: 'x', run: 'page make Notes --url http://elsewhere' }]), /says "--url"/);
  assert.throws(() => checkSetup([{ name: 'x', kind: 'magic', run: 'design init {project}' }]), /kind "magic"; a kind is one of environment/);
  assert.throws(() => checkSetup([{ name: 'x', run: '' }]), /has no command/);
  assert.throws(() => checkSetup([{ name: 'x', run: 'design init {project}' }, { name: 'X', run: 'design init {project}' }]), /Two things are called "X"/);
});

test('a command is read as its words, quotes keeping spaces, and written back the same', () => {
  assert.deepEqual(words('mw page make "Tile Forge: how it is built" --project {project}'), ['page', 'make', 'Tile Forge: how it is built', '--project', '{project}']);
  assert.deepEqual(words(line(['page', 'make', 'A title', '--body', ''])), ['page', 'make', 'A title', '--body', '']);
  assert.throws(() => words('page make "open'), /quote that is never closed/);
});

test('a command whose request is known exactly is sent as it; any other, or a flag not read here, is left to mw', () => {
  assert.deepEqual(request(['project', 'environment', 'tile-forge', 'dev', 'add']), { method: 'POST', path: '/api/projects/tile-forge/environments', body: { name: 'dev' } });
  assert.deepEqual(request(['channel', 'create', 'tile-forge-builds', '--project', 'tile-forge']), { method: 'POST', path: '/api/channels', body: { name: 'tile-forge-builds', project: 'tile-forge' } });
  assert.deepEqual(request(['channel', 'create', 'notes', '--kept', '--topic', 'What is noted']), { method: 'POST', path: '/api/channels', body: { name: 'notes', kept: true, topic: 'What is noted' } });
  assert.deepEqual(request(['page', 'make', 'Tile', 'Forge', '--project', 'tile-forge', '--body', '']), { method: 'POST', path: '/api/pages', body: { title: 'Tile Forge', project: 'tile-forge', body: '' } });
  assert.deepEqual(request(['page', 'make', 'Notes', '--discussion', '--workspace', 'main']), { method: 'POST', path: '/api/pages', body: { title: 'Notes', discussion: true, workspace: 'main' } });
  for (const left of [
    ['project', 'environment', 'tile-forge', 'dev', 'set', 'A=1'],
    ['project', 'environment', 'tile-forge', 'dev', 'add', '--deploy', 'x'],
    ['channel', 'create', 'one', 'two'],
    ['channel', 'create', 'notes', '--member', 'agent:x'],
    ['channel', 'create', 'notes', '--project', 'a', '--workspace', 'b'],
    ['channel', 'create', 'notes', '--project'],
    ['page', 'make', 'Notes', '--under', 'Home'],
    ['page', 'make', 'Notes', '--project', 'a', 'more words'],
    ['page', 'make', 'Notes', '--project', 'a', '--project', 'b'],
    ['page', 'make', '--project', 'a'],
    ['design', 'init', 'tile-forge'],
    ['apply', 'std/design-library', '--project', 'tile-forge'],
    ['pipeline', 'set', 'tile-forge', 'build-times.toml'],
  ])
    assert.equal(request(left), null, left.join(' '));
});

test('a setup written as setup.toml reads back the same, and a change of it is said in a few words', () => {
  const items = checkSetup([
    { name: 'dev', kind: 'environment', gives: 'Where it runs', run: ['project', 'environment', '{project}', 'dev', 'add'] },
    { name: 'Design library', kind: 'design', gives: 'Tokens', run: 'design init {project}', keep: false },
  ]);
  assert.deepEqual(checkSetup(readSetup(writeSetup(items))), items);
  const kept = items.map((one) => ({ ...one, keep: true }));
  assert.equal(setupChange(items, kept), 'kept Design library');
  assert.equal(setupChange(null, items), 'proposed dev, Design library');
});
