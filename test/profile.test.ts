// The person's profile (Help and settings, Profile): kept in <data>/profile.toml, in use as the file changes with no
// reload, a file that cannot be read keeping the last good one with a sentence why, and read by the agent at the start
// of every new interview, as the real command line's `wait` prints it.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Told } from '../server/serve.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { CLI, envName, ROOT } from '../shared/brand.ts';

/** The real command line, run as the agent with its credential in the test's own folder; what it printed. */
const run = (args: string[], config: string, input = '') =>
  new Promise<string>((done, failed) => {
    const child = spawn(process.execPath, [CLI, ...args], { env: { ...process.env, [envName('CONFIG_DIR')]: config } });
    let out = '';
    child.stdout.on('data', (part) => (out += part));
    child.stderr.on('data', (part) => (out += part));
    child.once('exit', (code) => (code === 0 ? done(out) : failed(new Error(`${args[0]}: ${out}`))));
    child.stdin.end(input);
  });

test('the profile is kept in profile.toml, followed as the file changes, and read by the agent as a new interview begins', { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'profile-'));
  const data = join(scratch, 'data');
  const served = await serve({ port: 0, data });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { ok: response.ok, answer: (await response.json()) as any };
  };
  const state = async () => (await (await fetch(`${url}/api/state`)).json()) as Told;
  // The page is told as the file changes: asked again until it says so, within a few seconds.
  const toldUntil = async (ok: (told: Told) => boolean) => {
    for (let looked = 0; looked < 100; looked++) {
      const now = await state();
      if (ok(now)) return now;
      await new Promise((done) => setTimeout(done, 50));
    }
    return state();
  };
  try {
    assert.deepEqual((await state()).profile, { name: '', about: '', developer: false, problem: '' }, 'none written: an empty profile');
    const saved = await post('/api/profile', { name: '  Ada ', about: 'Solo creator, new to video editing' });
    assert.ok(saved.ok, JSON.stringify(saved.answer));
    assert.deepEqual((await state()).profile, { name: 'Ada', about: 'Solo creator, new to video editing', developer: false, problem: '' }, 'kept as written, trimmed');
    // Developer tools (argofab-36): a switch kept in the same file, what else it holds left as it was.
    assert.equal((await post('/api/profile', { developer: true })).ok, true);
    assert.deepEqual((await state()).profile, { name: 'Ada', about: 'Solo creator, new to video editing', developer: true, problem: '' }, 'turned on, the rest kept');
    assert.match(readFileSync(join(data, 'profile.toml'), 'utf8'), /^developer_tools = true$/m);
    assert.equal((await post('/api/profile', { developer: false })).ok, true);
    const file = join(data, 'profile.toml');
    assert.match(readFileSync(file, 'utf8'), /^# How the panel and your agent address you/m, 'the file says what each key is for');
    assert.equal((await post('/api/profile', { about: 'x'.repeat(601) })).ok, false, 'a profile too long is refused with a sentence');

    writeFileSync(file, 'name = "Ada"\nabout = "Solo creator who edits video every week"\n');
    const followed = await toldUntil((told) => told.profile.about.includes('every week'));
    assert.equal(followed.profile.about, 'Solo creator who edits video every week', 'the file changed by hand is in use with no reload');
    writeFileSync(file, 'name = "Ada"\nabout = 5\n');
    const kept = await toldUntil((told) => Boolean(told.profile.problem));
    assert.equal(kept.profile.about, 'Solo creator who edits video every week', 'a file that cannot be read keeps the last good profile');
    assert.match(kept.profile.problem, /about is a "string"\. The last good profile\.toml is kept/, 'and says why in one sentence');
    writeFileSync(file, 'name = "Ada"\nabout = "Solo creator, new to video editing"\n');
    assert.equal((await toldUntil((told) => !told.profile.problem)).profile.problem, '', 'fixed, it is in use again');

    // A new interview: its agent reads the profile first, as `wait` prints it.
    const config = join(scratch, 'config');
    const { answer } = await post('/api/invitation');
    await run(['connect', '--url', url, '--name', 'Stand-in'], config, answer.code);
    assert.ok((await post('/api/begin', { text: 'A video editor for my channel' })).ok);
    const printed = await run(['wait', '--url', url, '--timeout', '5'], config);
    assert.match(printed, /The person's profile \(written in the panel for every interview, not for this one\): Their name: Ada\. About them, in their words: Solo creator, new to video editing/, printed);
    assert.match(printed, /Do not ask what it already answers; confirm anything about it that is particular to this project\./);
    assert.match(await run(['session', '--url', url], config), /About them, in their words: Solo creator/, 'and `session` says it again');
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
