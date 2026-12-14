// Screenshots of the panel at 1920×1080, in 1275×800 and 808×559 windows and at a phone's width: the front screen, and an
// interview under way (a question open, an answer from the agent above it). They go to docs/shots/<place>-<size>.jpg, to be looked at and
// kept with a change to how the panel looks.
//
//   node test/shots.mjs
//
// Like test/browser.mjs, it starts a server of its own with the stand-in agent and plays the person through the
// panel's API; it never touches the server on 7794 or its sessions.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, root, settled } from './rig.mjs';

const out = join(root, 'docs', 'shots');
mkdirSync(out, { recursive: true });
const SIZES = [
  ['desktop', { width: 1920, height: 1080 }, 1],
  ['window', { width: 1275, height: 800 }, 1],
  ['small', { width: 808, height: 559 }, 1],
  ['phone', { width: 390, height: 844 }, 2],
];
const { url, browser, standin, post, end, fetch } = await rig();
const shoot = async (place, ready) => {
  for (const [size, viewport, scale] of SIZES) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
    page.setDefaultTimeout(30_000);
    await page.goto(url);
    await page.waitForSelector(ready);
    await settled(page);
    await page.screenshot({ path: join(out, `${place}-${size}.jpg`), type: 'jpeg', quality: 88 });
    console.log(`shot ${join(out, `${place}-${size}.jpg`)}`);
    await page.close();
  }
};
try {
  await shoot('front', '.front-line');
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
  await open('q2');
  await post('/api/message', { text: 'Can it run offline?' });
  await desk.waitForSelector('.remark.agent');
  await shoot('question', '.remark.agent');
} finally {
  await end();
}
