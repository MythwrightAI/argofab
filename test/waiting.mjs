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
  ['Approve the spec', 'Play it back and have it approved'],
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


/** The spec of the workspace, a section at a time, as an agent writes it. */
const SECTIONS = {
  'What it is': 'A workspace to learn how GPUs work by changing real kernels and seeing at once what the card does with them. Each lesson stands beside a live kernel, and every lesson ends in something to change.',
  'Who it is for': 'One person who knows Rust well and is new to GPUs, learning alone and at their own pace.',
  'Screens and panels': '**Lesson and kernel.** The lesson at the left, its kernel beside it.\n\n![The kernel and its threads](threads.svg)\n\n**Threads.** A grid of every thread, lit as it runs, with the memory it touches under it.\n\n![Memory as it is touched](memory.svg)\n\n**Runs.** Each run kept with its numbers, two side by side.\n\n![Two runs compared](runs.svg)',
  'Must-haves for a first version': '- Change a kernel and see it run\n- Follow the lessons in order\n- See each thread as a cell, and memory as it is touched\n- Compare two runs',
  'Look and feel': 'Warm in both looks: paper and amber by day, brown-black and amber by night.',
  'Keys and gestures': '- `Ctrl+Enter` runs the kernel\n- `F` frames the threads chosen\n- `?` lists every key',
  Platform: 'The web, on WebGPU, with WebGL2 beneath it.',
  'Data and files': 'Runs are kept in the browser, and saved to a file when asked.',
  Extensions: 'None for now.',
  'Left for later': 'Counters of the card where a browser gives none.',
  'Recommended stack': 'moon glass for the panels and WebGPU for the kernels, written in WGSL from Rust samples.',
  'Open questions': '- How far back runs are kept.',
};
const part = (...names) => names.map((name) => `## ${name}\n\n${SECTIONS[name]}`).join('\n\n');
const FIGURES = ['threads.svg', 'memory.svg', 'runs.svg'];
const cells = (n, of) => Array.from({ length: n }, (_, at) => `<rect x="${20 + (at % 24) * 24}" y="${50 + Math.floor(at / 24) * 24}" width="20" height="20" fill="${of(at)}"/>`).join('');
const figure = (name) => `<svg xmlns="http://www.w3.org/2000/svg" width="620" height="360"><rect width="620" height="360" fill="#1d1815"/><text x="20" y="32" font-size="16" font-family="sans-serif" fill="#efe3d3">${name.replace('.svg', '')}</text>${cells(288, (at) => ((at * 7 + name.length * 13) % 11 < (name.startsWith('m') ? 4 : 7) ? '#e0a244' : '#3a302a'))}</svg>`;
const PROTOTYPE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>GPU Playground: a prototype</title><style>
  body { margin: 0; height: 100vh; display: grid; grid-template: 44px 1fr 150px / 300px 1fr 1fr; background: #171311; color: #efe3d3; font: 15px/1.6 system-ui, sans-serif; }
  header { grid-column: 1 / 4; display: flex; align-items: center; gap: 16px; padding: 0 18px; background: #211b17; } header b { color: #e0a244; }
  article, pre, main, footer { margin: 0; padding: 18px 20px; overflow: hidden; } article { background: #1d1815; } pre { font: 14px/1.7 ui-monospace, monospace; } i { color: #e0a244; font-style: normal; }
  main { display: grid; grid-template-columns: repeat(16, 1fr); gap: 4px; align-content: start; } main span { aspect-ratio: 1; background: #3a302a; } main span.on { background: #e0a244; } footer { grid-column: 1 / 4; display: flex; gap: 3px; align-items: end; background: #1a1512; }
  footer span { flex: 1; background: #7c5a2a; }
</style></head><body><header><b>GPU Playground</b> Threads and work groups <span>A prototype: not the application</span></header>
<article><h2>One kernel, many threads</h2><p>The same function runs once for every cell of the grid. Change the size of a group and run it again: the order the cells light in changes, and nothing else does.</p></article>
<pre><i>fn</i> main(id: vec3&lt;u32&gt;) {\n  <i>let</i> at = id.y * 16 + id.x;\n  out[at] = step(at);\n}</pre><main></main><footer></footer>
<script>document.querySelector('main').innerHTML = Array.from({ length: 160 }, (_, at) => '<span class="' + (at * 7 % 11 < 7 ? 'on' : '') + '"></span>').join(''); document.querySelector('footer').innerHTML = Array.from({ length: 90 }, (_, at) => '<span style="height:' + (18 + (at * 37) % 80) + '%"></span>').join('');</script></body></html>`;
const CARDS = ['Kernel editor', 'Run a kernel', 'Grid of threads', 'Memory under the threads', 'A lesson beside its kernel', 'Lessons in order', 'Keep every run', 'Compare two runs', 'Warm looks'].map((title, at) => ({ id: `c${at}`, title, kind: 'feature', labels: [['bench', 'lessons', 'data'][at % 3]], after: at > 2 ? [`c${at - 3}`] : [], milestone: 'First lessons' }));

/** Both waits drawn, their pictures in `out`; what each must say is `said`'s, as the browser check's own. */
export async function waitsShown(said, out) {
  mkdirSync(out, { recursive: true });
  const { url, browser, post, end, data, fetch } = await rig({ prepare });
  try {
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus', models: ['Opus', 'Sonnet'] });
    const agent = async (what, body, raw = null) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body || raw ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': raw ? 'application/octet-stream' : 'application/json' }, ...(raw ? { body: raw } : body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    const doing = (...lines) => agent('doing', { tasks: lines.map((line) => ({ state: line.split(' | ')[0], words: line.split(' | ')[1] })) });
    await agent('wait?timeout=0');
    const page = await browser.newPage({ viewport: { width: 1255, height: 870 } });
    await page.clock.install();
    await page.goto(url);
    await page.waitForSelector('.card[aria-labelledby="q-q5"]');
    const composer = () => page.evaluate(() => Math.round(document.querySelector('.pane:not([hidden]) .slides-foot .mg-composer-row').getBoundingClientRect().top));
    const stood = new Set([await composer()]);
    await post('/api/answer', { question: 'q5', chosen: ['Change the light look', 'Change the dark look'], text: 'warmer, less blue' });
    let sent = Date.now();
    await agent('wait?timeout=0');
    const seen = [];
    const moment = async (name, ms, ready, on = '.waiting') => {
      await page.clock.setFixedTime(sent + ms);
      await page.clock.runFor(1_100);
      const there = await page.waitForSelector(ready, { timeout: 10_000 }).then(() => true, () => false);
      await settled(page);
      await page.clock.runFor(1_000);
      await page.screenshot({ path: join(out, `${name}.png`) });
      const words = (await page.locator(`.pane:not([hidden]) ${on}`).first().innerText().catch(() => '')).replace(/\s*\n\s*/g, ' / ');
      if (await page.locator('.pane:not([hidden]) .slides-foot').count()) stood.add(await composer());
      seen.push({ name, there, words });
      return { there, words };
    };
    const first = await moment('1-after-2s', 2_000, '.waiting');
    said(first.there && /Claude has what you sent/.test(first.words) && /warmer, less blue/.test(first.words) && !/settled/.test(first.words), `as it is sent, the stage says it was taken, in the person's words, and no more (${first.words.slice(0, 160)})`);
    await agent('say', { text: 'Noted: both looks change, warmer and with less blue. The light one first.' });
    await doing('done | Reading your answer', 'doing | Warming the light look', 'waiting | Warming the dark look', 'waiting | Asking where it should run');
    const second = await moment('2-after-10s', 10_000, '.wait-hand');
    said(second.there && /Warming the light look/.test(second.words) && /2 of 4/.test(second.words) && /settled/.test(second.words), `then what it is at, how far along and for how long, and what is settled so far (${second.words.slice(0, 260)})`);
    await agent('note', { text: 'Both looks warm: paper and amber by day, brown-black and amber by night.' });
    await doing('done | Reading your answer', 'done | Warming the light look', 'doing | Warming the dark look', 'waiting | Asking where it should run');
    await moment('3-after-45s', 45_000, '.wait-hand:has-text("Warming the dark look")');
    // The line opens to the agent's whole list, each line said to be waiting, being done or done (argofab-73).
    await page.click('.wait-hand .mg-doing-line');
    await page.clock.runFor(800);
    const opened = await page.locator('.wait-hand .mg-doing-step').evaluateAll((all) => all.map((one) => `${one.dataset.state}: ${one.querySelector('.mg-doing-text').textContent}`));
    await page.screenshot({ path: join(out, '3-the-list.png') });
    await page.keyboard.press('Escape');
    await page.clock.runFor(800);
    said(opened.join(' / ') === 'done: Reading your answer / done: Warming the light look / doing: Warming the dark look / waiting: Asking where it should run' && (await page.locator('.wait-hand .mg-doing-step').count()) === 0, `the line opens to the list in the agent's words, each waiting, doing or done, and Esc closes it (${opened.join(' / ')})`);
    const long = await moment('4-after-3min', 180_000, '.wait-choices');
    said(long.there && /longer than is usual/.test(long.words), `past what is usual here it says so, and what the person can do (${long.words.slice(0, 260)})`);
    // Gone quiet: no list any more, and silent for longer than it may be.
    await doing('done | Warming the dark look').catch(() => undefined);
    await agent('doing', { tasks: [] });
    writeFileSync(join(data, 'settings.toml'), 'working_for = "10s"\nnudge_after = "3s"\n');
    await agent('note', { text: 'Amber is the one accent in both.' });
    await post('/api/message', { text: 'Could the light one look like paper?' });
    await new Promise((done) => setTimeout(done, 11_500));
    const quiet = await moment('5-gone-quiet', 12 * 60_000, '.wait-said.unheard');
    said(quiet.there && /isn't listening/.test(quiet.words) && /is kept/.test(quiet.words), `gone quiet, it says so and that what was sent is kept (${quiet.words.slice(0, 200)})`);

    // The longest wait, before approval: the workspace taking shape.
    writeFileSync(join(data, 'settings.toml'), '');
    await agent('wait?timeout=0');
    await agent('ask', { question: 'That is everything I need. Shall I write it up?', options: ['Write it up', 'One thing more'] });
    const open = await page.evaluate(async () => (await window.panelState()).session.state.open.id);
    await post('/api/answer', { question: open, chosen: ['Write it up'], text: '' });
    sent = Date.now();
    await agent('wait?timeout=0');
    await agent('step', { step: 'approve-the-spec' });
    const list = (at) => ['What it is, and who it is for', 'Screens and panels', 'Must-haves, the look and the keys', 'The rest of the spec', 'The prototype', 'The plan'].map((words, nth) => `${nth < at ? 'done' : nth === at ? 'doing' : 'waiting'} | ${words}`);
    await doing(...list(0));
    const begun = await moment('6-begun', 7_000, '.shaping', '.shaping');
    said(begun.there && /Putting your workspace together/.test(begun.words) && /This may take a few minutes/.test(begun.words) && /The spec 0 of 12/.test(begun.words) && /What it is \/ Being made/.test(begun.words), `before approval the stage says what is being put together, and lists it (${begun.words.slice(0, 260)})`);
    await agent('spec-draft', { text: `# GPU Playground\n\n${part('What it is', 'Who it is for')}` });
    await agent('spec-draft', { text: part('Screens and panels', 'Must-haves for a first version') });
    await agent('figure?version=1&name=threads.svg', null, Buffer.from(figure('threads.svg')));
    await doing(...list(2));
    const third = await moment('7-a-third', 95_000, '.shape-item.is-done:has-text("Must-haves")', '.shaping');
    const fits = await page.evaluate(() => {
      const pane = document.querySelector('.pane:not([hidden])');
      const slide = pane.querySelector('.slides-track > [data-place="here"]').getBoundingClientRect();
      const list = pane.querySelector('.shape-list');
      return { list: list.scrollHeight <= list.clientHeight + 1, whole: Math.round(slide.bottom - Math.max(...[...pane.querySelectorAll('.shape-window, .shape-list li')].map((one) => one.getBoundingClientRect().bottom))) };
    });
    said(fits.list && fits.whole >= 0, `the window and its list are whole over the composer at 1255 by 870 (${JSON.stringify(fits)})`);
    said(third.there && /The spec 4 of 12/.test(third.words) && /Its pictures \/ 1 of 3/.test(third.words) && /Look and feel \/ Being made/.test(third.words) && /Platform \/ Waiting/.test(third.words), `what has arrived is ticked, and only that (${third.words.slice(0, 400)})`);
    await page.click('.shape-item:has-text("Screens and panels") button');
    const draft = await page.waitForSelector('#pane-spec:not([hidden]) .shape-draft', { timeout: 5_000 }).then((one) => one.textContent(), () => '');
    const verdict = await page.locator('#pane-spec button:has-text("Approve")').count();
    said(/A draft: 4 sections so far/.test(draft) && verdict === 0 && (await page.locator('#pane-spec .doc [data-section="screens-and-panels"]').count()) === 1, `a section done is read at once, as a draft with nothing to approve (${draft.trim()})`);
    await page.click('#seg-interview');
    // Off the tabs, so no tip of theirs is in the pictures.
    await page.mouse.move(5, 600);
    await agent('spec', { text: `# GPU Playground\n\n${part(...Object.keys(SECTIONS))}`, figures: FIGURES });
    for (const name of FIGURES.slice(0, 2)) await agent(`figure?version=1&name=${name}`, null, Buffer.from(figure(name)));
    await agent('prototype', { html: PROTOTYPE });
    await doing(...list(5));
    const nearly = await moment('8-nearly-done', 215_000, '.shape-item.is-done:has-text("The prototype")', '.shaping');
    said(nearly.there && /The spec \/ 12 sections/.test(nearly.words) && !/Open questions/.test(nearly.words) && /The plan \/ Being made/.test(nearly.words) && (await page.locator('#seg-interview[aria-selected="true"]').count()) === 1, `with the spec written it goes on until the rest is made, and turns no page yet (${nearly.words.slice(-160)})`);
    await agent('figure?version=1&name=runs.svg', null, Buffer.from(figure('runs.svg')));
    await agent('plan', { cards: CARDS, project: { name: 'gpu-playground', title: 'GPU Playground' } });
    await page.evaluate(() => Object.defineProperty(document, 'hasFocus', { value: () => false, configurable: true }));
    void agent('wait?timeout=20').catch(() => undefined);
    const ready = await moment('9-ready', 262_000, '#seg-spec[aria-selected="true"]', '.spec-bar');
    const title = await page.title();
    said(ready.there && /^Ready · GPU Playground$/.test(title), `and once the agent waits again the spec comes forward, the window's title saying Ready where it is not in front (${title})`);
    said(stood.size === 1, `the composer stands in one place through both waits (${[...stood].join(', ')})`);
    return seen;
  } finally {
    await end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] ?? join(root, 'target', 'shots', 'waiting');
  await waitsShown((ok, line) => console.log(`${ok ? 'ok    ' : 'failed'} ${line}`), out);
  console.log(`pictures in ${out}`);
}
