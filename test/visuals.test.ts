// A question shows rather than describes (decision 0026): a visual the agent sent beside its choices, or the
// prototype at an anchor, and a visual for each choice; each served as a prototype is, a page of no origin that
// fetches nothing.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { BOXES, SHOWN_SIZED } from '../server/framed.ts';
import { locked } from '../server/policies.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { ROOT } from '../shared/brand.ts';

test('a question carries a visual and one for each choice, sent first and served sandboxed, given one when reworded or asked again; what is not there is refused', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'visuals-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  let credential = '';
  const post = async (path: string, body: unknown = {}) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(path.startsWith('/api/agent/') ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const send = (name: string, text: string) => fetch(`${url}/api/agent/visual?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/octet-stream' }, body: text });
  try {
    credential = (await post('/api/agent/join', { invitation: (await post('/api/invitation')).body.code, name: 'A' })).body.credential;
    await post('/api/begin', { text: 'A video editor' });
    assert.equal((await send('layout.html', '<!doctype html><p>The layout</p>')).status, 200);
    assert.equal((await send('ripple.html', '<p>Ripple</p>')).status, 200);
    assert.equal((await send('../escape.html', 'x')).status, 409, 'a visual is a plain file name');

    assert.equal((await post('/api/agent/ask', { question: 'Tracks?', options: ['Ripple', 'Free'], show: 'visual:missing.html' })).status, 409, 'a visual not sent is refused');
    assert.equal((await post('/api/agent/ask', { question: 'Tracks?', options: ['Ripple', 'Free'], show: 'prototype#timeline' })).status, 409, 'and the prototype before there is one');
    assert.equal((await post('/api/agent/ask', { question: 'Tracks?', options: ['Ripple', 'Free'], shows: ['visual:ripple.html'] })).status, 409, 'one visual for each choice, or none');
    const asked = await post('/api/agent/ask', { question: 'Tracks?', options: ['Ripple', 'Free'], show: 'visual:layout.html', shows: ['visual:ripple.html', null] });
    assert.equal(asked.status, 200, JSON.stringify(asked.body));
    const state = ((await (await fetch(`${url}/api/state`)).json()) as any).session.state;
    assert.deepEqual([state.open.show, state.open.shows], ['visual:layout.html', ['visual:ripple.html', null]]);

    // A question already open is given a visual by rewording it; re-asking an answered one may give it one too.
    assert.equal((await send('later.html', '<p>Later</p>')).status, 200);
    assert.equal((await post('/api/agent/reword', { question: 'q1', text: 'Which tracks?', show: 'visual:missing.html' })).status, 409, 'not one that was not sent');
    const reworded = await post('/api/agent/reword', { question: 'q1', text: 'Which tracks?', show: 'visual:later.html', shows: ['visual:ripple.html', 'visual:layout.html'] });
    assert.equal(reworded.status, 200, JSON.stringify(reworded.body));
    const now = ((await (await fetch(`${url}/api/state`)).json()) as any).session.state.open;
    assert.deepEqual([now.question, now.show, now.shows], ['Which tracks?', 'visual:later.html', ['visual:ripple.html', 'visual:layout.html']]);
    await post('/api/answer', { question: 'q1', chosen: ['Ripple'] });
    const reasked = await post('/api/agent/reask', { question: 'q1', why: 'Shown better', show: 'visual:layout.html' });
    assert.equal(reasked.status, 200, JSON.stringify(reasked.body));
    assert.equal(((await (await fetch(`${url}/api/state`)).json()) as any).session.state.open.show, 'visual:layout.html');

    const page = await fetch(`${url}/visual/${((await (await fetch(`${url}/api/state`)).json()) as any).session.id}/layout.html`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type') ?? '', /text\/html/);
    assert.match(page.headers.get('content-security-policy') ?? '', /default-src 'none'.*sandbox allow-scripts/);
    // As it was sent, with the one line that tells the panel it loaded (argofab-18) and its natural size, its own
    // scrolling off (argofab-41), the lines that say its boxes when asked (argofab-40), and the locks before it all (argofab-97), and nothing else; opened alone (`whole`), it scrolls as a page does.
    const text = await page.text();
    assert.equal(text, locked(`<!doctype html><p>The layout</p>${SHOWN_SIZED}${BOXES}`));
    assert.match(text, /d\.style\.overflow='hidden'.*type:'argofab:shown'.*height:h,room:\[W,H\]/);
    const whole = await fetch(`${url}/visual/${((await (await fetch(`${url}/api/state`)).json()) as any).session.id}/layout.html?whole=1`);
    assert.equal(await whole.text(), locked(`<!doctype html><p>The layout</p><script>addEventListener('load',()=>parent.postMessage({type:'argofab:shown',screen:!!window.moonglassTemplate},'*'))</script>${BOXES}`));
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
