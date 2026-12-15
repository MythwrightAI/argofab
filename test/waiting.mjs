// Pictures of the stage while the agent works (argofab-76), at five moments of one wait: 2 s, 10 s, 45 s, 3 min and gone
// quiet, at 1255 by 870, in a session written as an interview leaves one (a workspace to learn how GPUs work). The
// agent is played here through its own door; the page's clock is moved, so each moment is drawn at once. For looking at:
//
//   node test/waiting.mjs [<folder>]       (target/shots/waiting without one)

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rig, settled } from './rig.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] ?? join(root, 'target', 'shots', 'waiting');
mkdirSync(out, { recursive: true });
const { Store } = await import(pathToFileURL(join(root, 'server', 'store.ts')).href);

const STEPS = [
  ['Who it is for', 'Who learns with it, and what they know already'],
  ['What to learn first', 'The ideas it has to make plain'],
  ['How you work in it', 'Reading, changing and running a kernel'],
  ['What you see', 'The views of memory, threads and time'],
  ['Look and feel', 'Its colours and its calm'],
  ['Platform', 'Where it runs, and on which cards'],
  ['Data and files', 'What it keeps of each run'],
  ['Extensions', 'What it connects to'],
];
const ASKED = [
  ['Who is it for, and what do they know already?', ['Me, new to GPUs', 'Students in a course', 'Engineers who know the CPU'], ['Me, new to GPUs'], 'I know Rust well', 41, 'Learns alone, at their own pace; fluent in Rust, so samples are in Rust and explained from the CPU side.'],
  ['What should it make plain first?', ['Threads and groups', 'Memory and caches', 'Why a kernel is slow', 'Precision'], ['Threads and groups', 'Memory and caches'], '', 52, 'Begins with work groups, then memory: the two that explain most slow kernels.'],
  ['How do you want to work in it?', ['Change a kernel and see it run', 'Follow lessons in order', 'Both'], ['Both'], 'lessons first, then I play', 66, 'A lesson on the left, its kernel live beside it; every lesson ends in something to change.'],
  ['What do you want to see as a kernel runs?', ['Each thread as a cell', 'A timeline', 'Memory as it is touched', 'Only the result'], ['Each thread as a cell', 'Memory as it is touched'], '', 58, 'A grid of threads that lights up as they run, with the memory they touch under it.'],
];

const prepare = (data) => {
  let at = Date.now() - 22 * 60_000;
  const store = new Store(data, () => new Date(at));
  const later = (seconds) => (at += seconds * 1000);
  const session = store.create('person');
  const say = (asked) => store.add(session, asked);
  say({ kind: 'brief', text: 'A workspace to learn how GPUs work, by changing real kernels and seeing what happens' });
  later(38);
  say({ kind: 'title', text: 'GPU Playground', by: 'agent' });
  say({ kind: 'steps', steps: STEPS.map(([name, learn]) => ({ name, learn })), by: 'agent' });
  const ids = session.state.steps.map((one) => one.id);
  ASKED.forEach(([question, options, chosen, text, wait, note], nth) => {
    say({ kind: 'step', step: ids[nth] });
    say({ kind: 'ask', question, options, multi: true });
    later(45 + nth * 7);
    say({ kind: 'answer', question: `q${nth + 1}`, chosen, text });
    later(Math.round(wait / 3));
    say({ kind: 'note', text: note, step: ids[nth] });
    later(Math.round((wait * 2) / 3));
  });
  say({ kind: 'step', step: ids[4] });
  say({ kind: 'ask', question: 'It ships with a dark and a light look. What would you change?', options: ['Keep both as they are', 'Change the light look', 'Change the dark look', 'A theme of my own'], multi: true, alone: ['Keep both as they are'] });
};

const { url, browser, post, end, data, fetch } = await rig({ prepare });
try {
  const { code } = await post('/api/invitation');
  const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus', models: ['Opus', 'Sonnet'] });
  const agent = async (what, body) => {
    const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
    return response.json();
  };
  await agent('wait?timeout=0');
  const page = await browser.newPage({ viewport: { width: 1255, height: 870 } });
  await page.clock.install();
  await page.goto(url);
  await page.waitForSelector('.card[aria-labelledby="q-q5"]');
  await post('/api/answer', { question: 'q5', chosen: ['Change the light look', 'Change the dark look'], text: 'warmer, less blue' });
  const sent = Date.now();
  await agent('wait?timeout=0');
  const moment = async (name, ms, ready) => {
    await page.clock.setFixedTime(sent + ms);
    await page.clock.runFor(1_100);
    await page.waitForSelector(ready, { timeout: 10_000 });
    await settled(page);
    await page.clock.runFor(1_000);
    await page.screenshot({ path: join(out, `${name}.png`) });
    console.log(`${name}: ${(await page.locator('.pane:not([hidden]) .waiting').innerText()).replace(/\s*\n\s*/g, ' / ').slice(0, 600)}`);
  };
  await moment('1-after-2s', 2_000, '.waiting');
  await agent('say', { text: 'Noted: both looks change, warmer and with less blue. The light one first.' });
  await agent('doing', { tasks: [{ words: 'Reading your answer', state: 'done' }, { words: 'Warming the light look', state: 'doing' }, { words: 'Warming the dark look', state: 'waiting' }, { words: 'Asking where it should run', state: 'waiting' }] });
  await moment('2-after-10s', 10_000, '.wait-hand');
  await agent('note', { text: 'Both looks warm: paper and amber by day, brown-black and amber by night.', step: 'look-and-feel' }).catch(() => agent('note', { text: 'Both looks warm: paper and amber by day, brown-black and amber by night.' }));
  await agent('doing', { tasks: [{ words: 'Reading your answer', state: 'done' }, { words: 'Warming the light look', state: 'done' }, { words: 'Warming the dark look', state: 'doing' }, { words: 'Asking where it should run', state: 'waiting' }] });
  await moment('3-after-45s', 45_000, '.wait-hand:has-text("Warming the dark look")');
  await moment('4-after-3min', 180_000, '.wait-choices');
  // Gone quiet: no list any more, and silent for longer than it may be.
  await agent('doing', { tasks: [] });
  writeFileSync(join(data, 'settings.toml'), 'working_for = "10s"\nnudge_after = "3s"\n');
  await agent('note', { text: 'Amber is the one accent in both.' });
  await post('/api/message', { text: 'Could the light one look like paper?' });
  await new Promise((done) => setTimeout(done, 11_500));
  await moment('5-gone-quiet', 12 * 60_000, '.wait-said.unheard');
} finally {
  await end();
}
console.log(`pictures in ${out}`);
