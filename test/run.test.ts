// ▶ Run's plain parts (server/run.ts, argofab-44): the folder's and the window's names, and the page as it is written
// out, held to the prototype's policy in its own head whatever shape the agent wrote it in.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { brand, envName, ROOT } from '../shared/brand.ts';
import { inCheck, openWindow, windowProgram } from '../cli/window.ts';
import { iconOf, opensRun, runId, runPage, slugOf, writeRun } from '../server/run.ts';
import type { Session } from '../server/store.ts';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'run-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

test('a name becomes a word of small letters, digits and dashes, and a window id within the 64 the window takes', () => {
  assert.equal(slugOf('Roofing Quote Builder'), 'roofing-quote-builder');
  assert.equal(slugOf('Café — “Ölmühle” 2'), 'cafe-olmuhle-2');
  assert.equal(slugOf('***'), 'prototype');
  assert.equal(runId('Roofing Quote Builder', 3), `${brand.id}-roofing-quote-builder-v3`);
  const long = runId('a'.repeat(30) + ' ' + 'b'.repeat(30), 12);
  assert.ok(long.length <= 64 && long.endsWith('-v12') && /^[a-z0-9][a-z0-9._-]*$/.test(long), long);
});

test('the page written out says its policy and title first in its head, in every shape a page comes in', () => {
  const policy = /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; [^"]*">/;
  for (const page of ['<!doctype html><html><head><title>Old</title></head><body>x</body></html>', '<html lang="en"><body>x</body></html>', '<p>x</p>']) {
    const out = runPage(page, 'Shop, prototype v1');
    assert.match(out, policy, page);
    assert.ok(!/frame-ancestors|sandbox/.test(out.match(policy)![0]), 'only what a page may say of itself');
    assert.equal(out.match(/<title>/g)?.length, 1);
    assert.match(out, /<title>Shop, prototype v1<\/title>/);
    assert.ok(out.indexOf('Content-Security-Policy') < out.indexOf('x</'), 'before anything of the page');
  }
  assert.match(runPage('<head></head>', 'A <b> & "c"'), /<title>A &lt;b&gt; &amp; &quot;c&quot;<\/title>/);
  const svg = runPage('<html><head><title>Old</title></head><body><header>h</header><svg><title>A tile</title></svg></body></html>', 'Shop, prototype v1');
  assert.match(svg, /<svg><title>A tile<\/title><\/svg>/, "an SVG's title in the body is its own");
  assert.match(svg, /<header>h<\/header>/);
  assert.ok(!svg.includes('Old'));
});

test('a run is written to its folder, and its address opens that version alone, the same each time', () => {
  const session = { id: '20261215-000000-abcd', state: { title: { text: 'Tile Forge' } } } as unknown as Session;
  const folder = join(scratch, 'session');
  const first = writeRun(folder, session, 2, '<html><head></head><body>v2</body></html>');
  assert.equal(first.folder, join(folder, 'run', 'tile-forge-v2'));
  assert.match(readFileSync(first.page, 'utf8'), /v2<\/body>/);
  assert.equal(first.title, 'Tile Forge, prototype v2');
  assert.ok(opensRun(folder, 2, first.secret));
  assert.ok(!opensRun(folder, 1, first.secret), 'not another version');
  assert.ok(!opensRun(folder, 2, first.secret.slice(0, -1) + (first.secret.endsWith('x') ? 'y' : 'x')), 'not another secret');
  assert.equal(writeRun(folder, session, 2, '<html><head></head><body>v2</body></html>').secret, first.secret);
});

test("a check that names no stand-in opens no window, whatever the machine has", () => {
  const was = process.env[envName('WINDOW')];
  delete process.env[envName('WINDOW')];
  try {
    assert.equal(inCheck(), true);
    assert.equal(windowProgram(), null);
    const opened = openWindow('http://127.0.0.1:1/');
    assert.match('missing' in opened ? opened.missing : '', /^This is a check, and a check opens no window: name its stand-in in ARGOFAB_WINDOW\./);
  } finally {
    if (was !== undefined) process.env[envName('WINDOW')] = was;
  }
});

test("the window's icon is the PNG the page's head carries, taken by its own bytes and by no word of the page", () => {
  const chunk = (kind: string, data: Buffer) => Buffer.concat([Buffer.from([0, 0, 0, data.length]), Buffer.from(kind, 'latin1'), data, Buffer.alloc(4)]);
  const png = (width: number, height: number, more = Buffer.alloc(0)) => {
    const head = Buffer.alloc(13);
    head.writeUInt32BE(width, 0);
    head.writeUInt32BE(height, 4);
    return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', Buffer.alloc(12)), chunk('IEND', Buffer.alloc(0)), more]);
  };
  const page = (bytes: Buffer, link = (at: string) => `<link rel="icon" href="${at}">`) => `<html><head>${link(`data:image/png;base64,${bytes.toString('base64')}`)}</head><body></body></html>`;
  const good = png(256, 256);
  assert.deepEqual(iconOf(page(good)), good);
  assert.deepEqual(iconOf(page(good, (at) => `<link href='${at}' rel='shortcut icon'>`)), good);
  for (const [why, html] of Object.entries({
    'too wide': page(png(513, 10)),
    'of no size': page(png(0, 10)),
    'more than its end': page(png(16, 16, Buffer.from('MZ and more'))),
    'another kind': page(Buffer.from('GIF89a'.padEnd(80, 'x'))),
    'too large': page(Buffer.concat([png(16, 16).subarray(0, -12), Buffer.alloc(70_000), png(16, 16).subarray(-12)])),
    'in its body': `<html><head></head><body>${page(good)}</body></html>`,
    'an address': '<html><head><link rel="icon" href="https://example.com/a.png"></head></html>',
    none: '<p>x</p>',
  })) assert.equal(iconOf(html), null, why);
});
