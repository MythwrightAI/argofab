// How the panel looks and feels, as <data>/look.toml sets it (shared/look.ts): written once with every key commented
// out, each value checked, and taken up by the page as the file changes; a value that is not one keeps the last good.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Told } from '../server/serve.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { ROOT } from '../shared/brand.ts';
import { cssLengthRefusal, KIT_TOKENS } from '../../moonglass/src/core/tokens.ts';
import { LOOK_DEFAULTS, LOOK_KEYS, lookToml, lookTokens, OWN_TOKENS, readLook } from '../shared/look.ts';

test('look.toml as first written sets nothing, and says every key with its default', () => {
  const text = lookToml();
  assert.deepEqual(readLook(text), {}, 'every line commented out');
  for (const one of LOOK_KEYS) assert.match(text, new RegExp(`^# ${one.key} = `, 'm'), `${one.key} is in it`);
  // Each line taken in turn: its default as written reads back as the default.
  const uncommented = text.replace(/^# ([a-z_]+ = .*)$/gm, '$1').replace(/^#( {3}".*",)$/gm, '$1').replace(/^# \]$/gm, ']');
  assert.deepEqual(readLook(uncommented), LOOK_DEFAULTS);
});

test('a value of look.toml is checked: its kind, its range, the keys there are', () => {
  const cases: [string, string | null][] = [
    ['wide = 900', null],
    ['slide_ms = 0', null],
    ['nudge_after = "2m"', null],
    ['backdrop = "flowers"', null],
    ['front_examples = ["A, b", "C"]', null],
    ['page_margin = 24', null],
    ['page_margin = "min(5vw, 48px)"', null],
    ['page_margin = "var(--x)"', 'look.toml: page_margin is a number of pixels, or a length written in CSS as "clamp(18px, 3vw, 40px)", from 0 to 400 (by default "clamp(18px, 3vw, 40px)"), not "var(--x)": A length takes only numbers with their units, clamp, min, max and calc, and + - * /; "var(--x)" is not one of them.'],
    ['wide = 100', 'look.toml: wide is a number of pixels from 480 to 2400 (by default 1080), not 100.'],
    ['backdrop = "snow"', null],
    ['backdrop = "rain"', null],
    ['backdrop = "hail"', 'look.toml: backdrop is one of "bubbles", "flowers", "snow", "rain", "none" (by default "bubbles"), not "hail".'],
    ['nudge_after = "soon"', 'look.toml: nudge_after is a duration as "45s" or "2m" (by default "45s"), not "soon".'],
    ['front_line = ""', 'look.toml: front_line is a "string" (by default "Describe your next workspace"), not "".'],
    ['colour = 3', 'look.toml: there is no setting "colour"; each one it may set is in it, commented out.'],
  ];
  for (const [line, problem] of cases) {
    if (problem === null) assert.doesNotThrow(() => readLook(line), line);
    else assert.throws(() => readLook(line), { message: problem }, line);
  }
});

test("look.toml's values are moon glass's layout tokens, each a token there is, a backdrop's for the scene drawn", () => {
  const tokens = lookTokens({ ...LOOK_DEFAULTS, wide: 900, slide_ms: 300, bubbles_density: 2, flowers_density: 0.5, nudge_after: '2m' }, 'bubbles');
  assert.equal(tokens['content-width'], 900);
  assert.equal(tokens['slide-ms'], 300);
  assert.equal(tokens['stage-first-share'], 0, "the first line's share of the window (the kit's, with firstLine)");
  assert.equal(tokens['backdrop'], 'bubbles');
  assert.equal(tokens['front-line'], 'Describe your next workspace');
  assert.equal(tokens['backdrop-density'], 2, "the bubbles' density while they are drawn");
  assert.equal(tokens['backdrop-pops'], 0.5);
  assert.equal(tokens['nudge-after'], 120_000);
  const petals = lookTokens({ ...LOOK_DEFAULTS, flowers_density: 0.5 }, 'flowers', { nudgeAfterMs: 30_000, front: { line: 'Make a thing', examples: ['One'] } });
  assert.equal(petals['backdrop-density'], 0.5, "the petals' density while they are drawn");
  assert.equal(petals['backdrop-pops'], undefined, 'petals do not pop');
  assert.equal(petals['nudge-after'], 30_000, 'the wait the server says, settings.toml under look.toml');
  assert.equal(petals['front-line'], 'Make a thing', "the front screen's line as the server says it");
  assert.deepEqual(petals['front-examples'], ['One']);
  const known = new Set([...KIT_TOKENS, ...OWN_TOKENS].map((one) => one.id));
  for (const id of Object.keys(lookTokens(LOOK_DEFAULTS, 'bubbles'))) assert.ok(known.has(id), `${id} is a token`);
  // Every default of look.toml is one its token takes.
  for (const one of LOOK_KEYS.filter((key) => key.token && ['px', 'number', 'ms'].includes(key.kind))) {
    const token = [...KIT_TOKENS, ...OWN_TOKENS].find((each) => each.id === one.token) as { id: string; least: number; most: number; lengths?: boolean };
    if (typeof one.fallback === 'string') {
      assert.ok(token.lengths && one.lengths, `${one.key}'s default is a length, which ${token.id} takes`);
      assert.equal(cssLengthRefusal(one.fallback), null, `${one.key}'s default is a length moon glass takes`);
    } else assert.ok(Number(one.fallback) >= token.least && Number(one.fallback) <= token.most, `${one.key}'s default is within ${token.id}'s range`);
  }
  // The page's margin is moon glass's, a length that follows the window, never the panel's own (card argofab-1).
  assert.equal(lookTokens(LOOK_DEFAULTS, 'bubbles')['page-margin'], 'clamp(18px, 3vw, 40px)');
  assert.equal(lookTokens({ ...LOOK_DEFAULTS, page_margin: 24 }, 'bubbles')['page-margin'], 24);
});

test('the page is told what look.toml sets as the file changes, and the last good while it cannot be read', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'look-'));
  const data = join(scratch, 'data');
  let served = await serve({ port: 0, data });
  let url = `http://127.0.0.1:${served.port}`;
  let person = await signIn(url, data);
  const state = async () => (await (await person(`${url}/api/state`)).json()) as Told;
  const toldUntil = async (ok: (told: Told) => boolean) => {
    for (let looked = 0; looked < 100; looked++) {
      const now = await state();
      if (ok(now)) return now;
      await new Promise((done) => setTimeout(done, 50));
    }
    return state();
  };
  try {
    const file = join(data, 'look.toml');
    assert.equal(readFileSync(file, 'utf8'), lookToml(), 'written once as the server starts, every key commented out');
    // One that sets nothing is written again as the server starts, so its comments say the keys there are now.
    writeFileSync(file, '# column = 720\n');
    await served.close();
    served = await serve({ port: 0, data });
    url = `http://127.0.0.1:${served.port}`;
    person = await signIn(url, data);
    assert.equal(readFileSync(file, 'utf8'), lookToml(), 'an old file that set nothing is written with today\'s keys');
    assert.deepEqual((await state()).look, { set: {}, file: 'look.toml', problem: '' });
    writeFileSync(file, 'wide = 900\nfront_line = "What shall we make?"\nnudge_after = "2m"\n');
    const set = await toldUntil((told) => told.look.set.wide === 900);
    assert.deepEqual(set.look.set, { wide: 900, front_line: 'What shall we make?', nudge_after: '2m' });
    assert.deepEqual([set.front.line, set.nudgeAfterMs], ['What shall we make?', 120_000], 'over settings.toml where it says them');
    const refused = await person(`${url}/api/settings`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nudge_after: '30s' }) });
    assert.equal(refused.status, 409, 'Help and settings does not set a wait look.toml overrides');
    writeFileSync(file, 'wide = 900\nfirst_line_gap = "far"\n');
    const kept = await toldUntil((told) => Boolean(told.look.problem));
    assert.equal(kept.look.set.wide, 900, 'a value that is not one keeps the last good file');
    assert.equal(kept.look.problem, 'look.toml: first_line_gap is a number of pixels from 0 to 400 (by default 28), not "far". The last good look.toml is kept until it is fixed.');
    writeFileSync(file, lookToml());
    assert.deepEqual((await toldUntil((told) => told.look.set.wide === undefined && !told.look.problem)).look.set, {}, 'back to the defaults');
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
