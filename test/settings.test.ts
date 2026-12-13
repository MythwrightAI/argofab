// The front screen's line and examples are plain values in the data folder's settings.toml (the owner, 2026-12-13:
// not a setting of the panel's): written there with their defaults, read back from the list as written, or edited.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../shared/brand.ts';
import { FRONT_EXAMPLES, FRONT_LINE, settings } from '../server/uploads.ts';

test('the front screen\'s line and examples are written to settings.toml with their defaults, and read back as edited', () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const data = mkdtempSync(join(ROOT, 'target', 'settings-'));
  try {
    const first = settings(data);
    const file = join(data, 'settings.toml');
    const text = readFileSync(file, 'utf8');
    assert.ok(text.includes(`front_line = "${FRONT_LINE}"`) && text.includes(`  "${FRONT_EXAMPLES[0]}",`));
    assert.deepEqual([settings(data).frontLine, settings(data).frontExamples], [first.frontLine, FRONT_EXAMPLES], 'read back as written');
    writeFileSync(file, text.replace(FRONT_LINE, 'What will you make today').replace(/front_examples = \[[\s\S]*?\]/, 'front_examples = [\n  "A map editor",\n  "A sound editor",\n]'));
    assert.deepEqual([settings(data).frontLine, settings(data).frontExamples], ['What will you make today', ['A map editor', 'A sound editor']], 'and as edited');
  } finally {
    rmSync(data, { recursive: true, force: true });
  }
});
