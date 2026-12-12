// Screenshots of every look, at 1920×1080 and at a phone's width, in the four places the panel has: Connect your
// agent, a question mid-interview (with a remark from the agent above it and notes beside it), the spec, and the
// prototype beside it. They go to
// docs/shots/looks/<look>-<place>-<size>.jpg, to be looked at and kept with the change.
//
//   node test/looks.mjs
//
// Like test/browser.mjs, it starts a server of its own with the stand-in agent, and plays the person through the
// panel's API; it never touches the server on 7794 or its sessions.

import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { rig, root, settled } from './rig.mjs';
import { LOOKS } from '../ui/looks.ts';

const out = join(root, 'docs', 'shots', 'looks');
mkdirSync(out, { recursive: true });
const SIZES = { desktop: { width: 1920, height: 1080 }, phone: { width: 390, height: 844 } };

const { url, browser, standin, post, end } = await rig();
try {
  const pages = {};
  for (const [size, viewport] of Object.entries(SIZES)) {
    pages[size] = await browser.newPage({ viewport, deviceScaleFactor: size === 'phone' ? 2 : 1 });
    pages[size].setDefaultTimeout(30_000);
    pages[size].on('pageerror', (error) => console.log(`the page threw: ${error.message}`));
  }
  const shoot = async (place, ready, then = async () => {}) => {
    for (const look of LOOKS) {
      for (const [size, page] of Object.entries(pages)) {
        await page.goto(`${url}/?look=${look.id}`);
        await page.waitForSelector(ready).catch(async (error) => {
          await page.screenshot({ path: join(root, 'target', `failed-${look.id}-${size}.png`) });
          throw new Error(`${look.id} at ${size}: ${error.message}`);
        });
        await then(page);
        await page.evaluate(() => document.fonts.ready);
        await settled(page);
        const path = join(out, `${look.id}-${place}-${size}.jpg`);
        await page.screenshot({ path, type: 'jpeg', quality: 86 });
        console.log(`shot ${path}`);
      }
    }
  };

  // The instructions name this checkout's path; the shots are kept in the repository, so it is shown from home, as ~.
  const home = homedir();
  await shoot('connect', '.connect code.code:not(:empty)', (page) =>
    page.evaluate((home) => {
      const shown = document.querySelector('.instructions');
      if (shown) shown.textContent = shown.textContent.replaceAll(home, '~');
    }, home),
  );
  const desk = pages.desktop;
  await desk.goto(url);
  await desk.waitForFunction(() => /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/.test(document.querySelector('code.code')?.textContent ?? ''));
  const agent = standin(await desk.locator('code.code').textContent());

  const question = async (id) => {
    await desk.waitForSelector(`.card[aria-labelledby="q-${id}"]`);
    return (await (await fetch(`${url}/api/state`)).json()).session.state.open;
  };
  const q1 = await question('q1');
  await post('/api/answer', { question: 'q1', chosen: [q1.options[0]], text: 'for a platformer, with a few hundred levels' });
  const q2 = await question('q2');
  await post('/api/answer', { question: 'q2', chosen: [q2.options[0]] });
  await question('q3');
  await post('/api/message', { text: 'Can it run offline?' });
  await desk.waitForSelector('.remark.agent');
  await shoot('question', '.remark.agent');

  const q3 = (await (await fetch(`${url}/api/state`)).json()).session.state.open;
  await post('/api/answer', { question: 'q3', chosen: q3.options.slice(0, 3) });
  for (const id of ['q4', 'q5', 'q6']) {
    const open = await question(id);
    await post('/api/answer', { question: id, chosen: [open.options[0]] });
  }
  await desk.waitForSelector('.mg-tab:has-text("Prototype")');
  await shoot('spec', '.spec-page h2');
  await shoot('prototype', '.mg-tab:has-text("Prototype")', async (page) => {
    await page.click('.mg-tab:has-text("Prototype")');
    await page.frameLocator('iframe.prototype-frame').locator('#tile-stone').click();
  });
  await post('/api/approve', { version: 1, prototype: 1 });
  console.log((await agent.ended) === 0 ? 'the stand-in ended once the spec was approved' : agent.printed);
} finally {
  await end();
}
