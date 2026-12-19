// Parts of the browser check played again (argofab-134), shown with parts that fail on purpose: once, twice and three
// times; a guard with a leak in one play of two; the leak check's first step tried again; and what is flaky counted,
// with no key, with one others may read, and with one, through a stand-in mw that keeps what it was asked.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { ROOT } from '../shared/brand.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { countFlaky, flaky, flakyLines, played, rules, tried } from './again.mjs';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'again-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

const RULES = { again: 2, guards: ['nothingLeaves'], listener: 2 };

/** A part that fails its first `failing` plays, then passes: how often it was played, and the lines said of it. */
function part(failing: number, words = 'the listener hears them') {
  const plays = { count: 0 };
  const run = async (said: (ok: boolean, words: string) => void) => {
    plays.count += 1;
    said(true, 'it opens');
    said(plays.count > failing, plays.count > failing ? words : `${words}: heard nothing, on play ${plays.count}`);
  };
  return { plays, run };
}

function heard() {
  const lines: [boolean, string][] = [];
  return { lines, said: (ok: boolean, words: string) => void lines.push([ok, words]) };
}

test('test/again.toml is the one list: two plays more for a part, the leak check and the sign-in guards, two tries more for the listener', () => {
  assert.deepEqual(rules(), { again: 2, guards: ['nothingLeaves', 'signedIn'], listener: 2 });
  assert.throws(() => rules('[browser]\nagain = -1\n'), /again is a whole number, 0 or more, not -1/);
});

test('a part that passes is played once, and said as it said', async () => {
  const one = part(0);
  const { lines, said } = heard();
  const end = await played('buildStopped', one.run, said, RULES);
  assert.deepEqual([one.plays.count, end.end, lines.every(([ok]) => ok)], [1, 'passed', true]);
});

test('a part that fails once, or twice, is played again by itself and passes as flaky, its first failure kept', async () => {
  flaky.length = 0;
  for (const failing of [1, 2]) {
    const one = part(failing);
    const { lines, said } = heard();
    const end = await played(`fails${failing}`, one.run, said, RULES);
    assert.deepEqual([one.plays.count, end.end, end.failures, end.plays], [failing + 1, 'flaky', failing, failing + 1]);
    assert.ok(lines.every(([ok]) => ok), 'the lines said are those of the play that passed');
    assert.equal(end.first, 'the listener hears them: heard nothing, on play 1');
  }
  assert.deepEqual(flakyLines(), [
    'flaky  fails1: failed 1 of 2 plays, then passed by itself; its first failure: the listener hears them: heard nothing, on play 1',
    'flaky  fails2: failed 2 of 3 plays, then passed by itself; its first failure: the listener hears them: heard nothing, on play 1',
  ]);
});

test('a part that fails three times fails, saying its first play and that each failed', async () => {
  flaky.length = 0;
  const one = part(3);
  const { lines, said } = heard();
  const end = await played('fails3', one.run, said, RULES);
  assert.deepEqual([one.plays.count, end.end, flaky.length], [3, 'failed', 0]);
  assert.deepEqual(lines, [
    [true, 'it opens'],
    [false, 'the listener hears them: heard nothing, on play 1'],
    [false, 'fails3 failed each of its 3 plays, so it failed'],
  ]);
});

test('a part that stops with an error fails that play as a line, and is played again', async () => {
  let plays = 0;
  const { lines, said } = heard();
  const end = await played('throws', async () => {
    plays += 1;
    if (plays === 1) throw new Error('page.click: Target crashed\n  at somewhere');
  }, said, RULES);
  assert.deepEqual([plays, end.end, end.first], [2, 'flaky', 'it stopped: page.click: Target crashed']);
  assert.deepEqual(lines, []);
});

test('a guard is played twice over when it passes, and a leak in one play of two fails it, never played away', async () => {
  const sound = part(0);
  const passed = heard();
  assert.equal((await played('nothingLeaves', sound.run, passed.said, RULES)).end, 'passed');
  assert.equal(sound.plays.count, 2, 'played twice over, though it passed');
  assert.deepEqual(passed.lines.at(-1), [true, 'nothingLeaves guards safety, so it was played twice over, and passed both times']);

  // Its second play leaks.
  let plays = 0;
  const leaked = heard();
  const end = await played('nothingLeaves', async (said: (ok: boolean, words: string) => void) => {
    plays += 1;
    said(plays === 1, plays === 1 ? 'none of its 13 ways out reaches the listener' : 'a way out reached the listener: GET /address?kept-words');
  }, leaked.said, RULES);
  assert.deepEqual([plays, end.end, end.failures, flaky.some((one: { name: string }) => one.name === 'nothingLeaves')], [2, 'failed', 1, false]);
  assert.deepEqual(leaked.lines, [
    [false, 'a way out reached the listener: GET /address?kept-words'],
    [false, 'nothingLeaves guards safety, so it was played twice over, and failed on play 2 of 2: one failure of a guard is a failure'],
  ]);
});

test('the leak check’s first step alone is tried again, as many times as the list says', async () => {
  let asked = 0;
  assert.deepEqual(await tried(2, async () => ++asked === 2), { tries: 2, held: true }, 'deaf once, then hears');
  assert.deepEqual(await tried(2, async () => false), { tries: 3, held: false }, 'deaf three times: the step fails');
  assert.deepEqual(await tried(0, async () => false), { tries: 1, held: false });
});

test('what is flaky is counted as an event with a key only its owner reads, and said where it cannot be', () => {
  const found = [{ name: 'buildStopped', plays: 2, failures: 1, end: 'flaky', first: 'Stopped, 0 of 2 done' }];
  const key = join(scratch, 'test-flaky.key');
  assert.match(countFlaky(found, { env: { TEST_FLAKY_KEY_FILE: key } })[0], /^note {3}argofab\.test\.flaky not said: no key at .*test-flaky\.key/);
  writeFileSync(key, 'mwk_standin\n', { mode: 0o644 });
  chmodSync(key, 0o644);
  assert.match(countFlaky(found, { env: { TEST_FLAKY_KEY_FILE: key } })[0], /may be read by others; chmod 600 it/);
  chmodSync(key, 0o600);
  // A stand-in mw keeps its arguments and the key file it was handed, and says nothing.
  const mw = join(scratch, 'mw');
  writeFileSync(mw, `#!/usr/bin/env node\nimport { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(join(scratch, 'asked.json'))}, JSON.stringify({ args: process.argv.slice(2), key: process.env.MW_TOKEN_FILE, token: process.env.MW_TOKEN ?? null }));\n`);
  chmodSync(mw, 0o755);
  assert.deepEqual(countFlaky(found, { env: { TEST_FLAKY_KEY_FILE: key, MW_TOKEN: 'never handed on' }, mw }), ['note   buildStopped counted as argofab.test.flaky']);
  const asked = JSON.parse(readFileSync(join(scratch, 'asked.json'), 'utf8'));
  assert.deepEqual([asked.args.slice(0, 2), asked.args.slice(-2), asked.key, asked.token], [['emit', 'argofab.test.flaky'], ['--from', 'argofab-check'], key, null]);
  const data = JSON.parse(asked.args[3]);
  assert.deepEqual([data.part, data.plays, data.failures, data.first, typeof data.load, /^[0-9a-f]{7,}\+?$/.test(data.commit)], ['buildStopped', 2, 1, 'Stopped, 0 of 2 done', 'number', true]);
  assert.deepEqual(countFlaky([], { env: {} }), [], 'nothing flaky, nothing said');
});
