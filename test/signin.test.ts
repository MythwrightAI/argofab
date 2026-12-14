// The panel's own credential (decision 0036): a request with the right Host but no cookie and page key is refused, so
// no other process of this machine is lent the factory's key the panel holds; a link signs a browser in once; and
// what the browser fetches by itself says `by`, each value opening only its own kind of address.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { brand, CLI, ROOT } from '../shared/brand.ts';
import { makeLink, LINK_LASTS_MS } from '../server/signin.ts';
import { linkCode, signIn } from './signed.ts';

test('the panel answers only a page signed in by a link, its cookie and its key together; a link works once', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'signin-'));
  const data = join(scratch, 'data');
  let clock = Date.now();
  const served = await serve({ port: 0, data, now: () => new Date(clock) });
  const url = `http://127.0.0.1:${served.port}`;
  // Node's own client, so the Host and the headers are exactly what is said here, as any local process may send them.
  const asked = (path: string, headers: Record<string, string> = {}, method = 'GET', body = '') =>
    new Promise<number>((resolve, reject) => {
      const sent = request({ port: served.port, host: '127.0.0.1', path, method, headers: { host: `127.0.0.1:${served.port}`, ...(body ? { 'content-type': 'application/json' } : {}), ...headers } }, (answer) => {
        resolve(answer.statusCode ?? 0);
        answer.destroy();
      });
      sent.on('error', reject);
      sent.end(body);
    });
  const open = (code: string) => fetch(`${url}/api/open`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
  try {
    // The page itself is served to anybody (here none is built): it says how to sign in and holds nothing of the interview.
    assert.notEqual(await asked('/'), 401);
    // The right Host and nothing else, as any local process may send: refused, the sentence naming the command.
    for (const path of ['/api/state', '/api/meta', '/api/events', '/api/sessions', '/api/instructions']) assert.equal(await asked(path), 401, path);
    assert.equal(await asked('/api/begin', {}, 'POST', '{"text":"x"}'), 401);
    const said = (await (await fetch(`${url}/api/state`)).json()) as { error: string };
    assert.match(said.error, /not signed in.*open.*prints a link that signs a browser in, once, within two minutes/);

    // A link: once.
    const code = linkCode(url, data);
    const first = await open(code);
    assert.equal(first.status, 200);
    const cookie = (first.headers.get('set-cookie') ?? '').split(';')[0]!;
    assert.match(first.headers.get('set-cookie') ?? '', new RegExp(`^${brand.id}-${served.port}=[^;]+; Path=/; HttpOnly; SameSite=Strict; Max-Age=\\d+$`));
    const given = (await first.json()) as { key: string; shows: string; frames: string };
    const again = await open(code);
    assert.equal(again.status, 401, 'a link signs a browser in once only');
    assert.match(((await again.json()) as { error: string }).error, /used already/);
    assert.equal((await open('not-a-code-of-any-link-made-here')).status, 401);

    // The cookie and the key together, and neither alone.
    assert.equal(await asked('/api/state', { cookie, 'x-page-key': given.key }), 200);
    assert.equal(await asked('/api/state', { cookie }), 401, 'the cookie alone, which the browser hands every port of this machine');
    assert.equal(await asked('/api/state', { 'x-page-key': given.key }), 401, 'the key alone');
    assert.equal(await asked('/api/state', { cookie: `${brand.id}-1=${cookie.split('=')[1]}`, 'x-page-key': given.key }), 401, 'a cookie of another port');
    assert.equal(await asked('/api/state', { cookie, 'x-page-key': given.shows }), 401, 'what an address says is not the key');

    // What the browser fetches by itself says `by`: the stream with `shows`, a frame with `frames`, and no further.
    assert.equal(await asked(`/api/events?by=${given.shows}`, { cookie }), 200);
    assert.equal(await asked(`/api/events?by=${given.frames}`, { cookie }), 401, 'a frame, which can read its own address, opens no stream');
    assert.equal(await asked(`/api/events?by=${given.shows}`), 401, 'nor without the cookie');
    assert.equal(await asked(`/api/state?by=${given.shows}`, { cookie }), 401, 'an address opens only what the browser fetches by itself');
    assert.equal(await asked(`/prototype/20261213-000000-abcd/1?by=${given.frames}`, { cookie }), 404, 'a frame let in, and there is none');
    assert.equal(await asked(`/prototype/20261213-000000-abcd/1?by=${given.shows}`, { cookie }), 401);
    assert.equal(await asked('/prototype/20261213-000000-abcd/1'), 401);

    // The agent's door is its own: it is refused for want of its credential, never asked for the page's.
    assert.equal(await asked('/api/agent/session'), 401);

    // A link past its two minutes signs nobody in.
    const late = new URL(makeLink(data, served.port, new Date(clock))).hash.slice('#open='.length);
    clock += LINK_LASTS_MS + 1000;
    assert.equal((await open(late)).status, 401, 'a link older than two minutes');
    clock = Date.now();

    // `open` in a terminal prints a link to this panel that works, once; with nothing serving it says so. (Run apart
    // and waited for, so this process's server answers it meanwhile.)
    const ran = (args: string[]) => new Promise<{ status: number; stdout: string; stderr: string }>((done) => execFile(process.execPath, [CLI, ...args], { encoding: 'utf8' }, (error, stdout, stderr) => done({ status: error ? Number(error.code ?? 1) : 0, stdout, stderr })));
    const printed = await ran(['open', '--port', String(served.port), '--data', data]);
    assert.equal(printed.status, 0, printed.stderr);
    const printedLink = printed.stdout.match(/http:\/\/127\.0\.0\.1:\d+\/#open=([A-Za-z0-9_-]+)/);
    assert.ok(printedLink && printedLink[0].startsWith(`${url}/#open=`), printed.stdout);
    assert.equal((await open(printedLink![1]!)).status, 200);
    assert.equal((await open(printedLink![1]!)).status, 401);
    const nobody = await ran(['open', '--port', '1', '--data', data]);
    assert.ok(nobody.status !== 0 && /Nothing serves the panel on port 1/.test(nobody.stderr), nobody.stderr);

    // Signed out, the page's cookie and key open nothing.
    const person = await signIn(url, data);
    assert.equal((await person(`${url}/api/state`)).status, 200);
    assert.equal((await person(`${url}/api/signout`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 200);
    assert.equal((await person(`${url}/api/state`)).status, 401);
    assert.equal(await asked('/api/state', { cookie, 'x-page-key': given.key }), 200, 'another page stays signed in');
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
