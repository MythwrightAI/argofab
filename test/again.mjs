// Parts of the browser check played again (argofab-134), as test/again.toml says and nothing else: a part that fails is
// played again by itself, with a server and a folder of its own since each part makes its own (test/rig.mjs), at most
// `again` times more; one that passes on a rerun is flaky, kept here and said at the end of the log, never just passed.
// A guard is never played again after a failure, and always played twice over, both to pass. What is flaky is said as
// the event `argofab.test.flaky` where there is a key for it, as ./build-times says its own.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir, loadavg } from 'node:os';
import { join } from 'node:path';
import { readToml } from '../shared/toml.ts';

const ROOT = join(import.meta.dirname, '..');

/** What test/again.toml says: how many more plays a part may have, the guards, and the leak check's first step's tries. */
export function rules(text = readFileSync(join(import.meta.dirname, 'again.toml'), 'utf8')) {
  const { tables } = readToml(text, 'test/again.toml');
  const count = (value, what) => {
    if (!Number.isInteger(value) || value < 0) throw new Error(`test/again.toml: ${what} is a whole number, 0 or more, not ${JSON.stringify(value)}`);
    return value;
  };
  return { again: count(tables.browser?.again ?? 0, 'again'), guards: [...(tables.browser?.guards ?? [])], listener: count(tables.leaks?.listener ?? 0, 'listener') };
}

/** The parts that were flaky in this run of the check, each once, in the order they were played. */
export const flaky = [];

/** One play of a part: its lines, each [ok, words], what it threw said as a failed line of its own. */
async function play(run) {
  const lines = [];
  try {
    await run((ok, words) => void lines.push([Boolean(ok), String(words)]));
  } catch (error) {
    lines.push([false, `it stopped: ${String(error?.message ?? error).split('\n')[0]}`]);
  }
  return lines;
}

const failing = (lines) => lines.filter(([ok]) => !ok);

/**
 * Plays the part `name`, its lines said with `said` once it is settled: a guard twice over, the lines of the play that
 * failed if one did; any other part again where it fails, the lines of the play that passed, or of the first where none
 * did. What became of it is given back, and kept in `flaky` where it passed on a rerun.
 */
export async function played(name, run, said, { again, guards } = rules()) {
  if (guards.includes(name)) {
    const plays = [await play(run), await play(run)];
    const bad = plays.findIndex((one) => failing(one).length);
    for (const [ok, words] of plays[bad === -1 ? 0 : bad]) said(ok, words);
    said(bad === -1, bad === -1 ? `${name} guards safety, so it was played twice over, and passed both times` : `${name} guards safety, so it was played twice over, and failed on play ${bad + 1} of 2: one failure of a guard is a failure`);
    return { name, plays: 2, failures: plays.filter((one) => failing(one).length).length, end: bad === -1 ? 'passed' : 'failed' };
  }
  const plays = [];
  do plays.push(await play(run));
  while (failing(plays.at(-1)).length && plays.length <= again);
  const failures = plays.filter((one) => failing(one).length).length;
  if (failures === plays.length) {
    for (const [ok, words] of plays[0]) said(ok, words);
    if (plays.length > 1) said(false, `${name} failed each of its ${plays.length} plays, so it failed`);
    return { name, plays: plays.length, failures, end: 'failed' };
  }
  for (const [ok, words] of plays.at(-1)) said(ok, words);
  if (!failures) return { name, plays: 1, failures: 0, end: 'passed' };
  const found = { name, plays: plays.length, failures, end: 'flaky', first: failing(plays[0])[0][1] };
  flaky.push(found);
  return found;
}

/**
 * A step tried again until it holds, at most `more` times more: for the one step the list lets be, the leak check's first,
 * which shows the listener can hear. How many tries it took is given back, and whether it held.
 */
export async function tried(more, attempt) {
  let tries = 0;
  let held = false;
  while (!held && tries <= more) {
    tries += 1;
    held = Boolean(await attempt(tries));
  }
  return { tries, held };
}

/** The last lines of the log for what was flaky: each part, how often it failed, and its first failure's own words. */
export function flakyLines(found = flaky) {
  return found.map((one) => `flaky  ${one.name}: failed ${one.failures} of ${one.plays} plays, then passed by itself; its first failure: ${one.first}`);
}

/** The commit checked, with + where the files are not as it has them. */
function commit() {
  const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  return git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain', '-uno') ? '+' : '');
}

/**
 * Each flaky part said as `argofab.test.flaky` (part, commit, plays, failures, the first failure's words and the machine's
 * load), with the key in the file TEST_FLAKY_KEY_FILE names, else ~/.config/argofab/test-flaky.key, which only its owner
 * may read; handed to mw as that file, never printed. Where there is no key, or Mythwright does not answer, that is said
 * in a line and nothing else comes of it: a count is never the check's failure.
 */
export function countFlaky(found = flaky, { env = process.env, mw = env.MW ?? 'mw' } = {}) {
  if (!found.length) return [];
  const key = env.TEST_FLAKY_KEY_FILE || join(homedir(), '.config', 'argofab', 'test-flaky.key');
  // Said with ~ for the home folder: a log is shown to others.
  const shown = key.startsWith(homedir()) ? `~${key.slice(homedir().length)}` : key;
  if (!existsSync(key)) return [`note   argofab.test.flaky not said: no key at ${shown} (AGENTS.md, Flaky checks, says how to make one)`];
  if (statSync(key).mode & 0o077) return [`note   argofab.test.flaky not said: ${shown} may be read by others; chmod 600 it, or make a new key`];
  const handed = { ...Object.fromEntries(Object.entries(env).filter(([name]) => name !== 'MW_TOKEN' && name !== 'MW_AGENT')), MW_TOKEN_FILE: key };
  const at = commit();
  const load = Math.round(loadavg()[0] * 10) / 10;
  return found.map((one) => {
    const data = { part: one.name, commit: at, plays: one.plays, failures: one.failures, first: one.first.slice(0, 300), load, at: Date.now(), date: new Date().toISOString().slice(0, 10) };
    try {
      execFileSync(mw, ['emit', 'argofab.test.flaky', '--data', JSON.stringify(data), '--from', 'argofab-check'], { env: handed, stdio: ['ignore', 'ignore', 'pipe'], timeout: 15_000 });
      return `note   ${one.name} counted as argofab.test.flaky`;
    } catch (error) {
      return `note   argofab.test.flaky not said for ${one.name}: ${String(error.stderr || error.message).trim().split('\n')[0]}`;
    }
  });
}
