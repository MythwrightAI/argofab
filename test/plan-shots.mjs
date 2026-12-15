// Pictures of the plan's map (argofab-83) on a plan of 30 cards, two milestones and five lanes, as an agent writes one:
// as it opens, whole, with a card open, and in levels. The plan goes through the agent's own door onto the stand-in
// board. For looking at:
//
//   node test/plan-shots.mjs [<folder>]       (target/shots/plan without one)

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, root, settled, until } from './rig.mjs';

const out = process.argv[2] ?? join(root, 'target', 'shots', 'plan');
mkdirSync(out, { recursive: true });
const card = (id, title, label, after = [], milestone = 'First lessons', more = {}) => ({ id, title, kind: 'feature', priority: 'normal', labels: [label], after, milestone, done: `${title}: it can be done from start to finish.`, ...more });
const CARDS = [
  card('bench', 'The bench', 'bench', [], 'First lessons', { kind: 'epic' }),
  card('kernels', 'Kernels on the card', 'kernels', [], 'First lessons', { kind: 'epic' }),
  card('editor', 'Kernel editor with Rust highlighting and errors in place', 'bench', [], 'First lessons', { part_of: 'bench', priority: 'high' }),
  card('run', 'Run a kernel and read what it returned', 'kernels', ['editor'], 'First lessons', { part_of: 'kernels', priority: 'high' }),
  card('grid', 'Grid of threads that lights up as they run', 'bench', ['run'], 'First lessons', { part_of: 'bench' }),
  card('compile', 'Compile Rust to WGSL in the page', 'kernels', [], 'First lessons', { part_of: 'kernels' }),
  card('limits', 'Keep a runaway kernel from freezing the card', 'kernels', ['run', 'compile'], 'First lessons', { part_of: 'kernels' }),
  card('memory', 'Memory under the threads, drawn as it is touched', 'bench', ['grid'], 'First lessons', { part_of: 'bench' }),
  card('lesson', 'A lesson beside its live kernel', 'lessons', ['editor'], 'First lessons'),
  card('order', 'Lessons in order, with where you are', 'lessons', ['lesson'], 'First lessons'),
  card('groups', 'Lesson: threads and work groups', 'lessons', ['lesson', 'grid'], 'First lessons'),
  card('caches', 'Lesson: memory, caches and why strides matter', 'lessons', ['memory', 'groups'], 'First lessons'),
  card('store', 'Keep every run with its numbers', 'data', ['run'], 'First lessons'),
  card('compare', 'Compare two runs side by side', 'data', ['store'], 'First lessons'),
  card('frame', 'The window, its panels and their keys', 'shell', [], 'First lessons', { priority: 'high' }),
  card('looks', 'Warm dark and light looks', 'shell', ['frame'], 'First lessons'),
  card('slow', 'Lesson: why a kernel is slow', 'lessons', ['caches', 'compare'], 'Practise'),
  card('precision', 'Lesson: precision and where it goes', 'lessons', ['slow'], 'Practise'),
  card('timeline', 'Timeline of what the card did', 'bench', ['memory'], 'Practise', { part_of: 'bench' }),
  card('counters', 'Read the card\'s counters where it gives them', 'kernels', ['limits'], 'Practise', { part_of: 'kernels' }),
  card('exercises', 'Exercises that check the answer by running it', 'lessons', ['slow'], 'Practise'),
  card('interviews', 'Practise for interviews: questions against the clock', 'lessons', ['exercises'], 'Practise'),
  card('notes', 'Notes beside a lesson, kept with it', 'data', ['order'], 'Practise'),
  card('export', 'Save a run and its picture to a file', 'data', ['compare'], 'Practise'),
  card('history', 'Go back to how a kernel was', 'data', ['store'], 'Practise'),
  card('palette', 'Every command in a palette and the ? sheet', 'shell', ['frame'], 'Practise'),
  card('touch', 'Touch: pinch, pan and a long press', 'shell', ['palette', 'timeline'], 'Practise'),
  card('webgl', 'Fall back to WebGL2 where there is no WebGPU', 'kernels', ['counters'], 'Practise', { part_of: 'kernels' }),
  card('desktop', 'A window of its own on the desktop', 'shell', ['touch'], 'Practise'),
  card('profile', 'Find the slowest line of a kernel', 'bench', ['timeline', 'counters'], 'Practise', { part_of: 'bench' }),
];

const { url, browser, post, end, fetch } = await rig();
try {
  await post('/api/begin', { text: 'A workspace to learn how GPUs work' });
  const { code } = await post('/api/invitation');
  const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
  const agent = async (what, body) => {
    const response = await fetch(`${url}/api/agent/${what}`, { method: 'POST', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
    return response.json();
  };
  await agent('spec', { text: '# GPU Lab\n\n## What it is\n\nA workspace to learn how GPUs work.' });
  await agent('plan', { cards: CARDS, kinds: [{ name: 'epic', description: 'A larger piece, made of cards', colour: 'accent' }], project: { name: 'gpu-lab', title: 'GPU Lab' } });
  const page = await browser.newPage({ viewport: { width: 1593, height: 870 } });
  await page.goto(url);
  await until(page, async () => ((await window.panelState()).making?.board?.cards.length ?? 0) === 30, null, { timeout: 60_000 });
  await page.waitForSelector('#seg-plan');
  await page.click('#seg-plan');
  await page.waitForSelector('#seg-plan[aria-selected="true"]');
  const shot = async (name) => {
    await settled(page);
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(out, `${name}.png`) });
  };
  await page.locator('.pane:not([hidden]) .spec-title').click();
  await page.keyboard.press('g');
  await page.waitForSelector('.pane:not([hidden]) .plan-graph .plan-node');
  await shot('1-opened');
  const place = await page.locator('.pane:not([hidden]) .plan-node:has-text("Run a kernel") .plan-node-face').boundingBox();
  await page.mouse.click(place.x + place.width / 2, place.y + place.height / 2);
  await page.waitForSelector('.plan-details');
  await shot('2-a-card-open');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  if (await page.locator('.plan-details button[aria-label="Close the card\'s details"]').count()) await page.click('.plan-details button[aria-label="Close the card\'s details"]');
  await page.waitForSelector('.plan-details', { state: 'detached' });
  await page.click('.pane:not([hidden]) .plan-graph-corner button:last-child');
  await shot('3-whole');
  await page.locator('.pane:not([hidden]) .spec-title').click();
  await page.keyboard.press('l');
  await page.waitForSelector('.pane:not([hidden]) .plan-level .plan-node');
  await shot('4-levels');
} finally {
  await end();
}
console.log(`pictures in ${out}`);
