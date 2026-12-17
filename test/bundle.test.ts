// The panel's bundle holds one preact (argofab-124): moon glass keeps a node_modules of its own beside this repository,
// and a second copy of preact in the page breaks every hook at once ("reading '__H'"), so ./build names ours for both.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { envName, ROOT } from '../shared/brand.ts';

test('the panel is built with one preact, this repository’s own', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'bundle-'));
  try {
    const meta = join(scratch, 'meta.json');
    const built = spawnSync(join(ROOT, 'build'), { env: { ...process.env, [envName('DIST')]: join(scratch, 'dist'), [envName('METAFILE')]: meta }, encoding: 'utf8' });
    assert.equal(built.status, 0, built.stderr);
    const inputs = Object.keys((JSON.parse(readFileSync(meta, 'utf8')) as { inputs: Record<string, unknown> }).inputs);
    const copies = [...new Set(inputs.filter((one) => one.includes('node_modules/preact/')).map((one) => one.replace(/node_modules\/preact\/.*/, 'node_modules/preact')))];
    assert.deepEqual(copies, ['node_modules/preact'], `preact is bundled from ${copies.join(' and ')}`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
