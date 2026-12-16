// What a prototype may offer to save (decision 0046): kinds on one list, said in words, by a plain name with one ending.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOST_SAVED, offerOf, SAVES } from '../shared/saves.ts';

const named = (given: unknown) => {
  const offer = offerOf(given, 1);
  return 'refused' in offer ? null : offer.name;
};

test('a file of a kind on the list is offered with what it is, in words, and how large', () => {
  assert.deepEqual(offerOf('levels.json', 12_300), { name: 'levels.json', kind: 'a JSON file', size: '12 KB' });
  assert.deepEqual(offerOf('Level 2.PNG', 900), { name: 'Level 2.PNG', kind: 'a picture (PNG)', size: '900 bytes' });
  for (const fine of ['run-1.2.csv', 'v1.0.0.json', 'a_b-c.txt']) assert.equal(named(fine), fine);
});

test('a name in other letters is made plain, and shown so, and never an empty one', () => {
  for (const [given, plain] of [
    ['Niveau 2 (été).png', 'Niveau 2 -ete.png'],
    ['επίπεδα.json', 'export.json'],
    ['地図 v2.json', 'v2.json'],
    ['map 地図 v2.json', 'map - v2.json'],
    ['a,,,b.json', 'a-b.json'],
    ['-rf.json', 'rf.json'],
    ['my-kernel.kernel.txt', 'my-kernel-kernel.txt'],
    ['a.b.c.1.2.json', 'a-b-c.1.2.json'],
  ]) assert.equal(named(given), plain, given);
});

test('one ending is left, and it is the one that counts: what stands before it is no ending any more', () => {
  for (const [given, plain] of [['x.exe.txt', 'x-exe.txt'], ['report.pdf.json', 'report-pdf.json'], ['photo.png.csv', 'photo-png.csv'], ['x.html .txt', 'x-html.txt']]) assert.equal(named(given), plain, given);
  // The kind is the last one's: a program is refused by whatever stands before it, and what is shown is what is saved.
  for (const name of ['x.txt.exe', 'x.json.html', 'photo.png.svg', 'a.csv.zip']) assert.match((offerOf(name, 1) as { refused: string }).refused, /not a kind a prototype may save/, name);
  assert.equal((offerOf('x.exe.txt', 1) as { kind: string }).kind, 'a text file');
});

test('what a system would run or open as a page is not on the list, nor what nobody thought of', () => {
  const runs = ['exe', 'msi', 'bat', 'cmd', 'com', 'ps1', 'vbs', 'js', 'mjs', 'jar', 'lnk', 'url', 'scr', 'reg', 'sh', 'desktop', 'app', 'html', 'htm', 'xhtml', 'svg', 'hta', 'wsf', 'cpl', 'dll', 'py', 'rb', 'pl', 'command', 'dmg', 'pkg', 'deb', 'rpm', 'appimage', 'iso', 'zip', 'docm', 'xlsm', 'pdf', 'xml', 'chm', 'inf', 'webloc', 'action', 'workflow', 'odd'];
  for (const one of runs) {
    assert.ok(!Object.hasOwn(SAVES, one), one);
    assert.match((offerOf(`thing.${one}`, 1) as { refused: string }).refused, /not a kind a prototype may save/, one);
  }
  for (const one of ['constructor', '__proto__', 'toString']) assert.equal(named(`thing.${one}`), null, one);
});

test('a name that hides something is refused: a path, a hidden file, two dots together, words turned round, too much', () => {
  const turned = `lev${String.fromCharCode(0x202e)}nosj.txt`;
  for (const name of ['../x.json', 'a/b.json', 'a\\b.json', 'C:x.json', '.bashrc', '.x.json', 'x.json.', 'x.json ', 'x..json', 'a  b.json', turned, 'x\n.json', '', null, 7, `${'x'.repeat(120)}.json`, 'x']) assert.equal(named(name), null, String(name));
  // Windows' own, and one that only becomes one as it is made plain.
  for (const name of ['CON.json', 'nul.txt', 'Com1.csv', 'lpt9.txt', 'con.1.json', 'CON .txt', '地con.json']) assert.match((offerOf(name, 1) as { refused: string }).refused, /keep for themselves/, name);
  assert.match((offerOf('x.json', MOST_SAVED + 1) as { refused: string }).refused, /at most 20 MB/);
});
