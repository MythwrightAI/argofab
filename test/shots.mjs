// Two screenshots of the panel mid-interview, a question open with a remark from the agent above it and notes beside
// it: at 1920×1080 and at a phone's width, to docs/shots/question-desktop.jpg and question-phone.jpg, to be looked at
// and kept with a change to how the panel looks.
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
const { url, browser, standin, post, end } = await rig();
try {
  const desk = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  desk.setDefaultTimeout(30_000);
  await desk.goto(url);
  await desk.waitForFunction(() => /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/.test(document.querySelector('code.code')?.textContent ?? ''));
  standin(await desk.locator('code.code').textContent());
  const open = async (id) => {
    await desk.waitForSelector(`.card[aria-labelledby="q-${id}"]`);
    return (await (await fetch(`${url}/api/state`)).json()).session.state.open;
  };
  await post('/api/answer', { question: 'q1', chosen: [(await open('q1')).options[0]], text: 'for a platformer, with a few hundred levels' });
  await post('/api/answer', { question: 'q2', chosen: [(await open('q2')).options[0]] });
  await open('q3');
  await post('/api/message', { text: 'Can it run offline?' });
  await desk.waitForSelector('.remark.agent');
  for (const [size, viewport, scale] of [['desktop', { width: 1920, height: 1080 }, 1], ['phone', { width: 390, height: 844 }, 2]]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
    await page.goto(url);
    await page.waitForSelector('.remark.agent');
    await settled(page);
    await page.screenshot({ path: join(out, `question-${size}.jpg`), type: 'jpeg', quality: 88 });
    console.log(`shot ${join(out, `question-${size}.jpg`)}`);
  }
} finally {
  await end();
}
