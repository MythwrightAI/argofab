// Layout: Usual beside Golden ratio (decision 0039, card argofab-21), for the owner to compare: an interview at its look
// question (a preview beside its choices), shot in both layouts at 1920×1080, 1440×900 and 1280×800 into
// docs/shots/golden/<layout>-<width>.jpg, the backdrop off so only the layout differs; and Golden ratio's proportions
// read from its boxes at each size, as test/browser.mjs reads them (test/browser-golden.mjs), printed as a table.
//
//   node test/golden.mjs
//
// Like test/shots.mjs, it starts a server of its own with the stand-in agent and plays the person through the panel's
// API; it never touches the server on 7794 or its sessions.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, root } from './rig.mjs';
import { chosenInSettings, held, measure, opened, SIZES } from './browser-golden.mjs';

const out = join(root, 'docs', 'shots', 'golden');
mkdirSync(out, { recursive: true });
const failed = [];
const said = (ok, line) => {
  console.log(`${ok ? 'ok    ' : 'failed'} ${line}`);
  if (!ok) failed.push(line);
};
const { url, browser, standin, post, end, fetch } = await rig();
try {
  await post('/api/begin', { text: 'A level editor for a 2D platformer, with a few hundred levels' });
  const desk = await browser.newPage();
  await desk.goto(url);
  await desk.waitForFunction(() => /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/.test(document.querySelector('code.code')?.textContent ?? ''));
  standin(await desk.locator('code.code').textContent());
  const open = async (id) => {
    await desk.waitForSelector(`.card[aria-labelledby="q-${id}"]`);
    return (await (await fetch(`${url}/api/state`)).json()).session.state.open;
  };
  await post('/api/answer', { question: 'q1', chosen: [(await open('q1')).options[0]] });
  await post('/api/answer', { question: 'q2', chosen: (await open('q2')).options.slice(0, 3) });
  await open('q3');
  await desk.close();
  const rows = [];
  for (const layout of ['usual', 'golden']) {
    for (const size of SIZES) {
      const page = await opened(browser, url, layout, size);
      const path = join(out, `${layout}-${size[0]}.jpg`);
      await page.screenshot({ path, type: 'jpeg', quality: 88 });
      console.log(`shot   ${path}`);
      if (layout === 'golden') {
        const m = await measure(page);
        held(m, said);
        rows.push(m);
        if (size === SIZES.at(-1)) await chosenInSettings(page, said);
      }
      await page.close();
    }
  }
  const r = (n) => (Math.round(n * 10) / 10).toFixed(1);
  console.log('\n| Window | Column (words, share) | Stage : column | Preview : choices | Preview w : h | Question centre (want) | Field (want) |');
  console.log('|---|---|---|---|---|---|---|');
  for (const m of rows) {
    console.log(`| ${m.size.join('×')} | ${r(m.column.width)} (${r(m.column.words)}, ${r(m.column.share)}) | ${m.column.ratio.toFixed(3)} | ${r(m.preview.width)} : ${r(m.preview.choices)} = ${m.preview.ratio.toFixed(3)} | ${(m.preview.width / m.preview.height).toFixed(3)} | ${r(m.question.centre)} of ${r(m.question.stage)} (${r(m.question.want)}) | ${r(m.field.width)} (${r(m.field.want)}) |`);
  }
} finally {
  await end();
}
if (failed.length) {
  console.log(`\n${failed.length} failed`);
  process.exit(1);
}
