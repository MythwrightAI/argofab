// What a prototype keeps (decision 0046): the storage its page is served in place of the one it has not, and the one
// text of it the panel keeps for a session, written by a signed-in page alone and read by nothing but the page.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { EMPTY_STORAGE, keptStorage, MOST_KEPT } from '../server/given.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';

/** The page's script run as a page would: its window, what it posts, and its timers run by hand. */
function opened(script: string, name = '') {
  const posted: { type: string; kept: string; mark?: string; carried?: boolean }[] = [];
  const timers: (() => void)[] = [];
  const going: (() => void)[] = [];
  const context: Record<string, any> = vm.createContext({ TextEncoder, DOMException, document: { currentScript: { remove: () => undefined } }, parent: { postMessage: (said: any) => posted.push(said) }, setTimeout: (run: () => void) => timers.push(run), clearTimeout: () => undefined, addEventListener: (_: string, run: () => void) => going.push(run) });
  context.window = context;
  context.name = name;
  vm.runInContext(script.match(/^<script>([\s\S]*)<\/script>$/)![1]!, context);
  return { localStorage: context.localStorage, sessionStorage: context.sessionStorage, posted, tick: () => timers.splice(0).forEach((one) => one()), leave: () => going.forEach((one) => one()), name: () => String(context.name) };
}
const entries = (said: { kept: string } | undefined) => JSON.parse(said!.kept) as [string, string][];

test('a page is served storage of ours filled with what was kept, and its changes are told together', () => {
  const page = opened(keptStorage(JSON.stringify([['level', '[1,2]'], ['name', 'A </script><b> level \u2028 é']]), 'm1'));
  const { localStorage, sessionStorage } = page;
  assert.deepEqual([localStorage.getItem('level'), localStorage.name, localStorage.getItem('gone'), localStorage.length, localStorage.key(0)], ['[1,2]', 'A </script><b> level \u2028 é', null, 2, 'level']);
  assert.deepEqual(page.posted.splice(0).map((one) => [one.type, one.mark]), [['argofab:kept', 'm1']], 'it says which it opened with');
  localStorage.setItem('level', [3, 4]);
  localStorage.colour = 'red';
  delete localStorage.name;
  assert.equal(page.posted.length, 0, 'not at each write');
  page.tick();
  assert.deepEqual(page.posted.map((one) => [one.type, entries(one)]), [['argofab:keep', [['level', '3,4'], ['colour', 'red']]]]);
  assert.deepEqual([...Object.keys(localStorage)], ['level', 'colour']);
  localStorage.clear();
  page.leave();
  assert.deepEqual(entries(page.posted.at(-1)), [], 'and as the page goes');
  sessionStorage.setItem('a', '1');
  page.tick();
  assert.deepEqual([sessionStorage.getItem('a'), page.posted.length], ['1', 2], 'what lasts only while it is open is told to nobody');
});

test('what a page writes as it opens itself again is carried by its frame to the next page there, and told by it', () => {
  // The page writes and goes in one breath: what it says as it goes is heard by nobody, as when its frame has moved on.
  const one = opened(keptStorage('[["count","2"]]', 'm2'), 'the page’s own');
  one.localStorage.setItem('count', '40');
  one.leave();
  one.leave();
  // The next page in the same frame, served what was kept before (or older still, the server being behind): it opens
  // with the words, tells them, and says so.
  for (const served of ['[["count","2"]]', '[["count","1"]]']) {
    const two = opened(keptStorage(served, 'm'), one.name());
    assert.equal(two.localStorage.getItem('count'), '40');
    assert.deepEqual(two.posted.map((said) => [said.type, said.type === 'argofab:keep' ? entries(said) : said.mark, said.carried]), [['argofab:keep', [['count', '40']], undefined], ['argofab:kept', 'm', true]]);
    assert.equal(two.name(), 'the page’s own', 'the frame’s name is given back as the page had it');
  }
  // Served the very words (they were heard after all), there is nothing to tell.
  const three = opened(keptStorage('[["count","40"]]', 'm40'), one.name());
  assert.deepEqual([three.localStorage.getItem('count'), three.posted.map((said) => [said.type, said.carried])], ['40', [['argofab:kept', undefined]]]);
  assert.equal(three.name(), 'the page’s own');
  // A page that wrote nothing carries nothing, and a copy neither carries nor takes anything up.
  const quiet = opened(keptStorage('[]', 'm0'), 'plain');
  quiet.leave();
  assert.equal(quiet.name(), 'plain');
  const copy = opened(EMPTY_STORAGE, one.name());
  copy.localStorage.setItem('a', '1');
  copy.leave();
  assert.deepEqual([copy.localStorage.getItem('count'), copy.posted.length, copy.name()], [null, 0, 'the page’s own']);
});

test('no name a page chooses reaches what an object inherits', () => {
  const page = opened(keptStorage(JSON.stringify([['__proto__', 'x'], ['constructor', 'y']]), ''));
  assert.deepEqual([page.localStorage.getItem('__proto__'), page.localStorage.constructor, page.localStorage.getItem('hasOwnProperty'), page.localStorage.length], ['x', 'y', null, 2]);
  page.localStorage.setItem('toString', 'z');
  page.tick();
  assert.deepEqual(entries(page.posted.at(-1)), [['__proto__', 'x'], ['constructor', 'y'], ['toString', 'z']]);
});

test('what was kept and cannot be read is as if nothing was, too much is refused, and a copy keeps nothing', () => {
  for (const broken of ['not json', '[1', '{"a":1}', '[["a",1]]', '[[1]]', '']) assert.equal(opened(keptStorage(broken, '')).localStorage.length, 0, broken);
  const page = opened(keptStorage('[["a","1"]]', ''));
  // Counted as it is sent: a letter of two bytes is two, and a quote is written as two.
  for (const big of ['x'.repeat(MOST_KEPT), 'é'.repeat(MOST_KEPT / 2), '"'.repeat(MOST_KEPT / 2)]) assert.throws(() => page.localStorage.setItem('big', big), (error: Error) => error.name === 'QuotaExceededError');
  assert.deepEqual([page.localStorage.getItem('big'), page.localStorage.getItem('a')], [null, '1']);
  page.localStorage.setItem('big', 'x'.repeat(MOST_KEPT - 100));
  page.tick();
  assert.ok(Buffer.byteLength(page.posted.at(-1)!.kept) <= MOST_KEPT, 'what it takes is never more than the server does');
  const copy = opened(EMPTY_STORAGE);
  copy.localStorage.setItem('a', '1');
  copy.tick();
  copy.leave();
  assert.deepEqual([copy.localStorage.getItem('a'), copy.posted.length], ['1', 0]);
});

test('the panel keeps it for that session alone, from a signed-in page alone, and tells nobody what it is', { timeout: 30_000 }, async () => {
  const scratch = mkdtempSync(join(tmpdir(), 'kept-'));
  const data = join(scratch, 'data');
  let served = await serve({ port: 0, data });
  try {
    let url = `http://127.0.0.1:${served.port}`;
    let fetch = await signIn(url, data);
    let credential = '';
    let first = '';
    const post = async (path: string, body: unknown = {}) => (await (await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(path.startsWith('/api/agent/') ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) })).json()) as any;
    const at = () => `${url}/api/prototype-kept/${first}`;
    const keep = (words: string, by: typeof globalThis.fetch = fetch, headers: Record<string, string> = {}) => by(at(), { method: 'POST', headers: { 'content-type': 'application/octet-stream', ...headers }, body: words });
    const kept = async () => ((await (await fetch(at())).json()) as { kept: boolean }).kept;
    const state = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
    await post('/api/begin', { text: 'A level editor' });
    credential = (await post('/api/agent/join', { invitation: (await post('/api/invitation')).code, name: 'A' })).credential;
    first = (await state()).session.id;
    assert.equal((await keep('[]')).status, 404, 'not before there is a prototype');
    await post('/api/agent/spec', { text: '# One' });
    await post('/api/agent/prototype', { html: '<!doctype html><html><head></head><body>one</body></html>' });
    const page = async (query = '?open=1', version = 1) => (await fetch(`${url}/prototype/${first}/${version}${query}`)).text();

    const secret = '[["note","kept-words </script>"]]';
    assert.equal((await keep(secret, globalThis.fetch)).status, 401, 'not without the sign-in');
    assert.equal((await keep(secret, globalThis.fetch, { authorization: `Bearer ${credential}` })).status, 401, "nor with the agent's");
    assert.equal((await keep(secret, fetch, { 'content-type': 'application/json' })).status, 415);
    assert.equal(await kept(), false);
    const before = JSON.stringify(await state());
    // The agent's wait, held open while it is kept, is not answered by it.
    const waiting = fetch(`${url}/api/agent/wait?seconds=1`, { headers: { authorization: `Bearer ${credential}` } }).then((answer) => answer.json() as any);
    assert.equal((await keep(secret)).status, 200);
    assert.equal(await kept(), true);
    const heard = await waiting;
    assert.ok(!JSON.stringify(heard).includes('kept'), 'the agent hears nothing of it');
    assert.equal(JSON.parse(before).session.entries.length, (await state()).session.entries.length);
    assert.ok(!JSON.stringify(await state()).includes('kept-words'));
    assert.ok((await page()).includes('kept-words \\u003c/script\\u003e'), 'no tag in it can end the script it is in');
    for (const copy of ['', '?tour=1', '?press=1']) assert.ok(!(await page(copy)).includes('kept-words'), copy || 'bare');
    await post('/api/agent/prototype', { html: '<p>two</p>' });
    assert.ok((await page('?open=1', 2)).includes('kept-words'), 'the next version opens with it');

    // The size and the pace are the server's to hold, whatever the page says.
    assert.equal((await keep('é'.repeat(MOST_KEPT / 2 + 1))).status, 413);
    const many = await Promise.all(Array.from({ length: 6 }, (_, n) => keep(JSON.stringify([['n', `${n}`.repeat(50_000)]]))));
    assert.ok(many.some((one) => one.status === 429) && many.filter((one) => one.status === 200).length <= 3, many.map((one) => one.status).join());
    assert.match(readFileSync(join(data, 'sessions', first, 'kept.json'), 'utf8'), /^\[\["n","(\d)\1{49999}"\]\]$/, 'two at once leave one of them whole');
    assert.ok(!readdirSync(join(data, 'sessions', first)).some((one) => one.endsWith('.part')));
    await new Promise((done) => setTimeout(done, 1_100));
    assert.equal((await keep(secret)).status, 200);

    // There after the panel starts again; another session's prototype has none of it.
    await served.close();
    served = await serve({ port: 0, data });
    url = `http://127.0.0.1:${served.port}`;
    fetch = await signIn(url, data);
    assert.equal(await kept(), true);
    assert.ok((await page()).includes('kept-words'));
    assert.equal((await keep('')).status, 200, 'Start over');
    assert.deepEqual([await kept(), existsSync(join(data, 'sessions', first, 'kept.json')), (await page()).includes('kept-words')], [false, false, false]);
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
