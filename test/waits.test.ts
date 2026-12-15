// No browser check hands waitForFunction a promise (argofab-32): it takes the promise itself as truthy and returns at
// once, so such a wait waits for nothing. `until` of test/rig.mjs waits for an awaited value instead.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../shared/brand.ts';

/** The first argument of the call whose `(` ends at `from`: up to its comma or the call's end, strings passed over. */
function firstArgument(text: string, from: number): string {
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    const one = text[at]!;
    if (one === "'" || one === '"' || one === '`') {
      for (at++; at < text.length && text[at] !== one; at++) if (text[at] === '\\') at++;
      continue;
    }
    if ('([{'.includes(one)) depth++;
    else if (')]}'.includes(one) && --depth < 0) return text.slice(from, at).trim();
    else if (one === ',' && depth === 0) return text.slice(from, at).trim();
  }
  return text.slice(from).trim();
}

/** Each wait in `text` that is handed a promise, by its line. */
function promised(text: string): string[] {
  const found: string[] = [];
  for (const call of text.matchAll(/waitForFunction\(/g)) {
    const given = firstArgument(text, call.index + call[0].length);
    const name = given.match(/^[A-Za-z_$][\w$]*$/)?.[0];
    const named = name && new RegExp(`(?:const|let)\\s+${name.replace(/\$/g, '\\$')}\\s*=\\s*async\\b|async function ${name.replace(/\$/g, '\\$')}\\b`).test(text);
    if (named || /^async\b|\bawait\b|\bpanelState\(|\bfetch\(|\.then\(/.test(given)) found.push(`line ${text.slice(0, call.index).split('\n').length}: ${given.replace(/\s+/g, ' ').slice(0, 100)}`);
  }
  return found;
}

test('no check hands waitForFunction a promise, which would count as done at once', () => {
  // What it must find, and what it must leave alone.
  assert.equal(promised('page.waitForFunction(async () => (await state()).ready)').length, 1);
  assert.equal(promised('page.waitForFunction(() => window.panelState().then((one) => one.ready), null, { timeout: 5 })').length, 1);
  assert.equal(promised('const ready = async () => true;\nawait page.waitForFunction(ready);').length, 1);
  assert.equal(promised('page.waitForFunction((at) => document.querySelector(at)?.textContent === "a, async b", shown)').length, 0);

  const files = readdirSync(join(ROOT, 'test')).filter((name) => /\.(mjs|ts)$/.test(name) && name !== 'waits.test.ts');
  assert.ok(files.length > 20, 'the checks were read');
  for (const name of files) assert.deepEqual(promised(readFileSync(join(ROOT, 'test', name), 'utf8')), [], `test/${name}: use until(page, …) of rig.mjs`);
});
