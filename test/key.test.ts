// The panel's key for a Mythwright the person connected (Mythwright the only authority, its decision 0043; the panel's own
// engine is engine.test.ts): the person's own sign-in is
// never read, whatever it holds; the key granted for an address is, and only where the person alone may read it; and
// what the panel says where there is none names the command that grants one.

import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { brand, ROOT } from '../shared/brand.ts';
import { Api, connected, connectionTold, keyFile, KEY_SCOPES } from '../server/mythwright.ts';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'key-'));
after(() => rmSync(scratch, { recursive: true, force: true }));
const kept = { ...process.env };
after(() => {
  for (const name of ['XDG_CONFIG_HOME', 'ARGOFAB_CONFIG_DIR', 'MW_TOKEN', 'MW_TOKEN_FILE', 'MW_URL']) {
    if (kept[name] === undefined) delete process.env[name];
    else process.env[name] = kept[name];
  }
});

const reach = (url: string) => connected(() => url).reach();

test('the person’s Mythwright sign-in is never read, and the key granted for the address is', async () => {
  // Nothing in the environment says where to go, or with what.
  Object.assign(process.env, { MW_TOKEN: 'a-token', MW_TOKEN_FILE: join(scratch, 'a-file'), MW_URL: 'http://127.0.0.1:7700' });
  process.env.XDG_CONFIG_HOME = join(scratch, 'home-config');
  process.env.ARGOFAB_CONFIG_DIR = join(scratch, 'argofab');
  // A session the person's mw keeps, for the very address asked: not the panel's to use.
  mkdirSync(join(scratch, 'home-config', 'mythwright'), { recursive: true });
  writeFileSync(join(scratch, 'home-config', 'mythwright', 'session.json'), JSON.stringify({ url: 'http://127.0.0.1:7700', token: 'the-persons-session' }));
  await assert.rejects(reach(''), /has no Mythwright to build with here/);
  await assert.rejects(reach('http://127.0.0.1:7700'), /holds no key for Mythwright at/);
  assert.ok(!readFileSync(join(ROOT, 'server', 'mythwright.ts'), 'utf8').includes('session.json'), 'nothing in the client names the session file');
  const file = keyFile('http://127.0.0.1:7700/');
  assert.equal(file, join(scratch, 'argofab', 'mythwright', 'http-127.0.0.1-7700.key'));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, 'the-panels-key\n', { mode: 0o600 });
  assert.deepEqual(await reach('http://127.0.0.1:7700/'), { url: 'http://127.0.0.1:7700', token: 'the-panels-key' });
});

test('a key others may read is refused, saying how to make it the person’s alone', { skip: process.platform === 'win32' }, async () => {
  const file = keyFile('http://127.0.0.1:7700');
  chmodSync(file, 0o644);
  await assert.rejects(reach('http://127.0.0.1:7700'), /may be read by others on this machine: make it yours alone \(chmod 600 .*\), or grant a new one \(.* grant --factory http:\/\/127\.0\.0\.1:7700\)/);
  chmodSync(file, 0o600);
});

test('with no key, the panel says how to grant one, and asks nothing of the factory', async () => {
  process.env.ARGOFAB_CONFIG_DIR = join(scratch, 'none');
  const api = new Api(connected(() => 'http://127.0.0.1:1'));
  await assert.rejects(api.get('/api/me'), (error: Error) => {
    assert.match(error.message, /holds no key for Mythwright at http:\/\/127\.0\.0\.1:1: grant it one, once, in a terminal \(.* grant --factory http:\/\/127\.0\.0\.1:1\)\./);
    assert.ok(error.message.includes(`Mythwright keeps it as the key ${brand.id}, holding only what ${brand.name} needs; mw keys lists it, and mw key revoke takes it away.`));
    return true;
  });
});

test('the key asks for no admin, shell, secrets, devices or every blueprint', () => {
  for (const wide of ['admin', 'shell', 'secrets:use', 'environments:secrets', 'fleet:write', 'blueprints:run', 'http:send', 'private']) assert.ok(!(KEY_SCOPES as readonly string[]).includes(wide), wide);
  assert.ok(KEY_SCOPES.every((one) => !one.endsWith(':*')));
});

test('a connected Mythwright is said by its address, whether it answers and whether it takes the key, never the key', async () => {
  assert.equal(await connectionTold(connected(() => '')), null);
  const server = createServer((request, response) => {
    response.statusCode = request.url === '/api/me' && request.headers.authorization !== 'Bearer a-good-key' ? 401 : 200;
    response.end('{}');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const at = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  try {
    const told = async (token?: string) => {
      const said = await connectionTold(connected(() => at, token));
      assert.ok(!JSON.stringify(said).includes('a-good-key'));
      return [said!.address, said!.reached, said!.granted];
    };
    assert.deepEqual(await told('a-good-key'), [at, true, true]);
    assert.deepEqual(await told('another'), [at, true, false]);
    assert.deepEqual(await told(), [at, true, false], 'none granted yet');
  } finally {
    server.close();
  }
  assert.deepEqual([(await connectionTold(connected(() => at, 'a-good-key')))!.reached], [false], 'stopped');
});
