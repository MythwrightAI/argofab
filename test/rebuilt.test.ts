// The panel built again while the server runs (a change to the page alone): the server is told by the system and
// tells the page at once, with the new build, so the page reloads itself rather than at the next thing that happens.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { ROOT } from '../shared/brand.ts';

test('a page built again while the server runs is told to the page at once, with its new build', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'rebuilt-'));
  const dist = join(scratch, 'dist');
  mkdirSync(dist);
  writeFileSync(join(dist, 'main.js'), 'one');
  const served = await serve({ port: 0, data: join(scratch, 'data'), dist });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const events = new AbortController();
  try {
    const before = ((await (await fetch(`${url}/api/state`)).json()) as { build: string }).build;
    const stream = await fetch(`${url}/api/events`, { signal: events.signal });
    const reader = stream.body!.getReader();
    const text = new TextDecoder();
    const builds: string[] = [];
    const heard = (async () => {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        for (const found of text.decode(value).matchAll(/"build":"([^"]+)"/g)) builds.push(found[1]!);
      }
    })().catch(() => {});
    writeFileSync(join(dist, 'main.js'), 'two, a little longer');
    for (let looked = 0; !builds.some((one) => one !== before) && looked < 100; looked++) await new Promise((done) => setTimeout(done, 50));
    assert.ok(builds.some((one) => one !== before), `the page is told of the new build (${builds.join(', ')})`);
    events.abort();
    await heard;
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
