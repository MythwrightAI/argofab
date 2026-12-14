// The project named on the front screen, before the person's first message (the owner, 2026-12-12): the name is kept,
// the project begins with it as the person's, the agent's title is refused, and the agent told of it keeps waiting.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { ROOT } from '../shared/brand.ts';
import { describe } from '../cli/print.ts';

test('a name given before the first message is kept, the project begins with it, and the agent never overwrites it', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'naming-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const post = async (path: string, body: unknown = {}, credential = '') => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  try {
    const agent = (await post('/api/agent/join', { invitation: (await post('/api/invitation')).body.code, name: 'A' })).body.credential;
    assert.equal((await post('/api/title', { text: 'Promo Cutter' })).status, 200, 'the person may name it before anything else');
    const waited = (await (await fetch(`${url}/api/agent/wait?timeout=0`, { headers: { authorization: `Bearer ${agent}` } })).json()) as any;
    const told = waited.entries.map((one: any) => describe(one, waited.state, 'argofab')).join('\n');
    assert.match(told, /named the project "Promo Cutter" themselves[\s\S]*have not written what they want to build yet: ask nothing/);
    const begun = await post('/api/begin', { text: 'A video editor for promos' });
    assert.equal(begun.status, 200);
    const state = ((await (await fetch(`${url}/api/state`)).json()) as any).session.state;
    assert.equal(begun.body.session, ((await (await fetch(`${url}/api/state`)).json()) as any).session.id, 'the first message goes to the project named');
    assert.deepEqual([state.title, state.brief], [{ text: 'Promo Cutter', by: 'person' }, 'A video editor for promos']);
    const refused = await post('/api/agent/title', { text: 'Video Editor' }, agent);
    assert.equal(refused.status, 409);
    assert.match(refused.body.error, /named the project "Promo Cutter" themselves/);
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
