// What each page served here may do, and which address answers for which (server/policies.ts, argofab-97).

import './hermetic.ts';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { request } from 'node:http';
import { test } from 'node:test';
import { alone, around, ENGINE_POLICY, locked, PANEL_POLICY, PROTOTYPE_POLICY } from '../server/policies.ts';
import { envName, ROOT } from '../shared/brand.ts';
import { framedSecret } from '../server/run.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';

test('a framed page has the locks before anything of its own, whatever it says first', () => {
  for (const page of ['<!doctype html><html><head></head><body><p>one</p></body></html>', '<!--> <script>early()</script> <head> --><!DOCTYPE html><head></head>', '<p>no head</p>', '<!-- <head> --><html><head></head></html>']) {
    const held = locked(page);
    assert.match(held, /^(<!doctype html>)?<script>\(function locks\(\)\s*\{\s*for \(const name of \['RTCPeerConnection', 'webkitRTCPeerConnection'/, page);
    assert.equal(held.startsWith('<!doctype html>'), /doctype/i.test(page), page);
  }
  assert.ok(!/shadowrootmode/i.test(locked('<div><template shadowRootMode = "closed"><iframe></iframe></template></div>').replace(/<script>[\s\S]*?<\/script>/, '')));
});

test("the panel and the page around a prototype let a frame show this server's pages and no other's", () => {
  assert.match(PANEL_POLICY, /frame-src 'self'(;|$)/);
  assert.match(PANEL_POLICY, /frame-ancestors 'none'/);
  assert.ok(!/script-src[^;]*unsafe/.test(PANEL_POLICY));
  const { headers, html } = around('/run/a/1/b/page', 'A <b> & "c"');
  assert.match(headers['content-security-policy']!, /^default-src 'none'; script-src 'nonce-[^']+'; style-src 'nonce-[^']+'; frame-src 'self'; frame-ancestors 'none'/);
  assert.equal(headers['x-frame-options'], 'DENY');
  assert.match(html, /<title>A &lt;b&gt; &amp; &quot;c&quot;<\/title>/);
  assert.match(html, /<iframe src="\/run\/a\/1\/b\/page"[^>]*sandbox="allow-scripts"/);
  assert.ok(!/allow-same-origin|connect-src|worker-src|wasm/.test(PROTOTYPE_POLICY));
  assert.match(PROTOTYPE_POLICY, /frame-src 'none'; object-src 'none'/);
  // The one on show may compile and start workers of its own, and nothing else is wider.
  assert.match(ENGINE_POLICY, /script-src 'unsafe-inline' 'wasm-unsafe-eval';.*worker-src blob:;/);
  assert.equal(ENGINE_POLICY.replace(" 'wasm-unsafe-eval'", '').replace(' worker-src blob:;', ''), PROTOTYPE_POLICY);
  assert.equal(alone('document'), true);
  assert.equal(alone('iframe'), false);
  assert.equal(alone(undefined), false);
});

test('the panel answers at 127.0.0.1 alone, and a prototype that runs by itself at localhost alone', async () => {
  const scratch = mkdtempSync(join(tmpdir(), 'policies-'));
  process.env[envName('WINDOW')] = join(ROOT, 'test', 'standin-window.mjs');
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  /** Asked with any host and any of the browser's own words, which fetch does not let a program say. */
  const ask = (path: string, headers: Record<string, string> = {}) =>
    new Promise<{ status: number; headers: Record<string, unknown>; body: string }>((done, failed) => {
      const asking = request({ host: '127.0.0.1', port: served.port, path, headers: { host: `127.0.0.1:${served.port}`, ...headers } }, (answer) => {
        let body = '';
        answer.on('data', (part) => (body += part));
        answer.on('end', () => done({ status: answer.statusCode ?? 0, headers: answer.headers, body }));
      });
      asking.on('error', failed);
      asking.end();
    });
  const local = { host: `localhost:${served.port}` };
  try {
    const person = await signIn(url, join(scratch, 'data'));
    const post = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
      const answer = await person(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
      return (await answer.json()) as Record<string, any>;
    };
    await post('/api/begin', { text: 'An editor' });
    const { code } = await post('/api/invitation', {});
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const asAgent = { authorization: `Bearer ${credential}` };
    await post('/api/agent/spec', { text: '# An editor\n\n## What it is\n\nAn editor.' }, asAgent);
    await post('/api/agent/prototype', { html: '<!doctype html><title>One</title><p>one</p>' }, asAgent);
    const state = (await (await person(`${url}/api/state`)).json()) as any;
    const id = state.session.id as string;
    const page = `/prototype/${id}/1?by=${encodeURIComponent(person.frames)}`;
    const cookie = { cookie: person.cookie };

    const root = await ask('/', local);
    assert.equal(root.status, 421);
    assert.match(root.body, new RegExp(`The panel is at ${url.replaceAll('.', '\\.')}, and only there`));
    assert.equal((await ask('/api/state', { ...local, ...cookie })).status, 421, 'nor its API, with its cookie');
    assert.equal((await ask(page, { ...local, ...cookie })).status, 421, 'nor a prototype as the panel shows it');

    const ran = await post('/api/run', { version: 1 });
    const secret = readFileSync(join(dirname(String(ran.folder)), 'keys', '1'), 'utf8').trim();
    const run = `/run/${id}/1/${secret}`;
    assert.equal((await ask(run)).status, 421, "a run is not at the panel's address");
    const outer = await ask(run, local);
    assert.equal(outer.status, 200);
    assert.match(String(outer.headers['content-security-policy']), /frame-src 'self'/);
    assert.ok(!outer.body.includes(secret), 'the page around says nothing of its secret');
    const inside = `/run/${id}/1/${framedSecret(secret)}/page`;
    assert.ok(outer.body.includes(inside));
    const shown = await ask(inside, { ...local, 'sec-fetch-dest': 'iframe' });
    assert.equal(shown.status, 200);
    assert.equal(shown.headers['content-security-policy'], ENGINE_POLICY);
    assert.match(String(shown.headers['permissions-policy']), /camera=\(\).*clipboard-write=\(\)$/);
    assert.match(shown.body, /<p>one<\/p>/);
    assert.equal((await ask(inside, { ...local, 'sec-fetch-dest': 'document' })).status, 404, 'the page inside is shown in its window only');
    assert.equal((await ask(`/run/${id}/1/${framedSecret(secret)}`, local)).status, 404, 'what opens the page inside opens no window');
    assert.equal((await ask(`${run}/page`, local)).status, 404, "nor the window's secret the page inside");

    // What it keeps is written by the page around it alone: its secret in a header, from its own address.
    const keeps = `/run/${id}/1/kept`;
    const key = { 'x-run-key': secret, 'sec-fetch-site': 'same-origin' };
    for (const [why, headers] of Object.entries({ 'no key': { 'sec-fetch-site': 'same-origin' }, 'the key of the page inside': { ...key, 'x-run-key': framedSecret(secret) }, 'another page of this machine': { ...key, 'sec-fetch-site': 'same-site' }, 'a page of no origin': { ...key, 'sec-fetch-site': 'cross-site' } })) assert.equal((await ask(keeps, { ...local, ...headers })).status, 401, why);
    assert.equal((await ask(keeps, { ...local, ...key })).status, 200);
    assert.equal((await ask(keeps, { ...cookie, ...key })).status, 421, "nor at the panel's address");
    assert.equal((await ask(`/run/${id}/2/kept`, { ...local, ...key })).status, 401, 'the key is that version\'s');
    const write = (headers: Record<string, string>) => fetch(`http://127.0.0.1:${served.port}${keeps}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', ...headers }, body: '[]' });
    assert.equal((await write(key)).status, 421, 'a write is to its own address');

    const framed = await ask(page, { ...cookie, 'sec-fetch-dest': 'iframe' });
    assert.match(framed.body, /<p>one<\/p>/);
    const tab = await ask(page, { ...cookie, 'sec-fetch-dest': 'document' });
    assert.ok(tab.status === 200 && !tab.body.includes('<p>one</p>') && /<iframe src="\/prototype\//.test(tab.body), 'in a tab by itself, a page of ours around it');
  } finally {
    delete process.env[envName('WINDOW')];
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
