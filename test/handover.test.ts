// Switch agent: a new agent connects with a new invitation while the one before is still connected; the one before
// stays until then, and once the new one joins its credential lets nobody in and the wait it held is answered that it
// was replaced, with the new one's name. The new one picks up the session where it stands.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { ROOT } from '../shared/brand.ts';

test('a new agent takes over: the one before is answered that it was replaced, and refused from then on', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'handover-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const post = async (path: string, body: unknown = {}, credential = '') => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  try {
    const first = (await post('/api/agent/join', { invitation: (await post('/api/invitation')).body.code, name: 'Claude' })).body.credential;
    await post('/api/begin', { text: 'A video editor' });
    await post('/api/agent/ask', { question: 'Who edits?', options: ['Me', 'A team'] }, first);
    // A new invitation leaves the first agent connected until the new one joins.
    const code = (await post('/api/invitation')).body.code;
    assert.equal((await post('/api/agent/note', { text: 'Still here' }, first)).status, 200, 'still connected until the new one joins');
    await fetch(`${url}/api/agent/wait?timeout=0`, { headers: { authorization: `Bearer ${first}` } });
    const held = fetch(`${url}/api/agent/wait?timeout=60`, { headers: { authorization: `Bearer ${first}` } }).then((answer) => answer.json());
    await new Promise((done) => setTimeout(done, 200));
    const second = (await post('/api/agent/join', { invitation: code, name: 'Codex' })).body.credential;
    assert.equal(((await held) as { replaced?: string }).replaced, 'Codex', 'the held wait is answered that it was replaced');
    assert.equal((await post('/api/agent/note', { text: 'Me again' }, first)).status, 401, 'the one before is refused from then on');
    const state = (await (await fetch(`${url}/api/state`)).json()) as any;
    assert.deepEqual([state.agent.name, state.agent.tookOver], ['Codex', 'Claude']);
    const seen = (await (await fetch(`${url}/api/agent/session`, { headers: { authorization: `Bearer ${second}` } })).json()) as any;
    assert.equal(seen.session.state.open.question, 'Who edits?', 'the new one picks up the session where it stands');
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
