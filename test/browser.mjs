// The panel in a headless Chromium, with the stand-in agent at the other end: the invitation shown, the agent
// connecting, its questions appearing as cards, an answer and a question going back, notes filling "What we know so
// far", and the spec drawn, changed once and approved. Screenshots go to target/shots/.
//
//   node test/browser.mjs
//
// Not part of ./check: it needs a browser. It builds the panel, starts a server of its own on a free port with data
// under target/ (never the one on 7794), and stops both when it ends. It borrows playwright-core from the node_modules
// ./build borrows, and runs the Chromium named by BROWSER, or else the newest headless shell in Playwright's cache.
// BROWSER_LIBS names directories of shared libraries it needs, colon-separated, where the system lacks them.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, root } from './rig.mjs';

const failed = [];
const said = (ok, line) => {
  console.log(`${ok ? 'ok    ' : 'failed'} ${line}`);
  if (!ok) failed.push(line);
};

const shots = join(root, 'target', 'shots');
mkdirSync(shots, { recursive: true });
const { url, browser, standin, end } = await rig();
let agent = null;
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  page.setDefaultTimeout(30_000);
  await page.goto(url);

  // Connect your agent.
  await page.waitForFunction(() => /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/.test(document.querySelector('code.code')?.textContent ?? ''));
  const code = await page.locator('code.code').textContent();
  const instructions = await page.locator('.instructions').textContent();
  said(instructions.includes(code) && instructions.includes(`--url ${url}`) && instructions.includes('Do not build'), 'the instructions to paste carry the invitation, the address, and say not to build');
  said((await page.locator('.mg-tab').allTextContents()).some((one) => one.includes('Connect your agent')), 'the view is a tab as moon glass draws one');
  await page.screenshot({ path: join(shots, '1-connect.png') });

  agent = standin(code);
  const agentEnded = agent.ended;

  // The first question, a question of the person's own, and the answer.
  await page.waitForSelector('.card .card-question');
  said((await page.locator('.card-question').textContent()) === 'What is the application for, in a sentence?', 'the agent\'s first question appears as a card');
  said((await page.locator('.card .option').count()) === 3, 'with its three choices');
  said((await page.locator('.steps li.is-now .step-name').textContent()) === 'Purpose', 'the step indicator shows Purpose');
  await page.screenshot({ path: join(shots, '2-question.png') });
  await page.fill('.composer input', 'Can it run offline?');
  await page.click('.composer button[type=submit]');
  await page.waitForSelector('.remark.agent:has-text("no network")');
  said(true, 'a question the person asked went to the agent and its answer came back');
  await page.click('.card .option >> nth=0');
  await page.fill('.card textarea', 'for a platformer');
  await page.click('.card button.primary');
  await page.waitForSelector('[data-note="n1"]');
  said((await page.locator('[data-note="n1"]').textContent()) === 'For: A level editor for a 2D game; for a platformer', 'the answer went back, and the agent\'s note fills What we know so far');

  // The rest of the questions: the first choice, the first two where several may be chosen; digits choose too.
  for (let asked = 2; asked <= 6; asked++) {
    await page.waitForSelector(`.card[aria-labelledby="q-q${asked}"]`);
    if ((await page.locator('.card .option[role=checkbox]').count()) > 0) {
      await page.click('.card .option >> nth=0');
      await page.click('.card .option >> nth=1');
    } else {
      await page.focus('.card .option >> nth=0');
      await page.keyboard.press('1');
      await page.keyboard.press('Enter');
      continue;
    }
    await page.click('.card button.primary');
  }
  await page.waitForSelector('[data-note="n6"]');
  said((await page.locator('.known li').count()) === 6, 'six notes are shown under their steps');
  said((await page.locator('.known-step h3').allTextContents()).join(',') === 'Purpose,Users,Must-haves,Look and feel,Platform,Data and files', 'in the steps\' order');

  // The spec, drawn as a document; changes asked once, then approved.
  await page.waitForSelector('.spec-page h2');
  said((await page.locator('.spec-page h2').textContent()) === 'Tile Forge', 'the spec comes forward, drawn as a document');
  said((await page.locator('.spec-page h3').count()) === 10, 'with its ten sections');
  said((await page.locator('.steps li.is-now .step-name').textContent()) === 'Confirm', 'the step indicator shows Confirm');
  await page.screenshot({ path: join(shots, '3-spec.png') });

  // The prototype comes forward beside the spec, sandboxed, and works.
  await page.waitForSelector('.mg-tab:has-text("Prototype")');
  said((await page.locator('.mg-tab[aria-selected="true"]').first().textContent()).startsWith('Spec'), 'the prototype joins as a tab beside the spec, which stays in front');
  await page.click('.mg-tab:has-text("Prototype")');
  const frame = page.locator('iframe.prototype-frame');
  said((await frame.getAttribute('sandbox')) === 'allow-scripts', 'the prototype runs in a frame that may run scripts and nothing more');
  said(/^\/prototype\/[0-9-a-f]+\/1$/.test(await page.locator('a:has-text("Open alone")').getAttribute('href')), 'with a link to open it alone');
  const inside = page.frameLocator('iframe.prototype-frame');
  await inside.locator('#tile-stone').click();
  said((await inside.locator('#picked').textContent()) === 'Picked: stone', 'the prototype is clickable');
  said(await page.evaluate(() => { try { return !document.querySelector('iframe.prototype-frame').contentDocument; } catch { return true; } }), 'and the panel cannot reach into it, nor it into the panel');
  await page.screenshot({ path: join(shots, '3-prototype.png') });

  // Changes to both, then approval of both together.
  const shown = '.mg-view:not([hidden])';
  await page.click(`${shown} button:has-text("Ask for changes")`);
  await page.click(`${shown} .about-choice:has-text("Both")`);
  await page.fill(`${shown} .changes textarea`, 'Add a minimap');
  await page.click(`${shown} button:has-text("Send to your agent")`);
  await page.waitForSelector(`${shown} .spec-title:has-text("Prototype"):has-text("version 2")`);
  said((await page.frameLocator('iframe.prototype-frame').locator('#changed').textContent()) === 'Changed as asked: Add a minimap', 'the prototype came back as version 2');
  await page.click('.mg-tab:has-text("Spec")');
  await page.waitForSelector(`${shown} .spec-title:has-text("version 2")`);
  said((await page.locator('.spec-page').textContent()).includes('Changed as asked: Add a minimap'), 'and the spec too');
  await page.click('.mg-view:not([hidden]) .spec-actions button.primary');
  await page.waitForSelector('.mg-view:not([hidden]) .approved');
  said((await page.locator('.mg-view:not([hidden]) .approved').textContent()).includes('nothing is built yet'), 'approving both says on screen that nothing is built in this version');
  said((await page.locator('.steps li.is-done').count()) === 7, 'every step is marked done');
  said((await agentEnded) === 0, 'the stand-in ended once the spec was approved');
  await page.screenshot({ path: join(shots, '4-approved.png') });
  await page.click('.mg-tab:has-text("Interview")');
  await page.waitForSelector('.said.agent:has-text("Thank you")');
  await page.screenshot({ path: join(shots, '5-interview.png') });

  // The looks: chosen by the address, changed by L (not while typing), kept across a reload.
  await page.goto(`${url}/?look=shop`);
  await page.waitForSelector('.spec-page h2');
  said((await page.evaluate(() => document.documentElement.dataset.look)) === 'shop', '?look=shop opens the Workshop look');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('l');
  said((await page.evaluate(() => document.documentElement.dataset.look)) === 'riso', 'L changes to the next look');
  await page.reload();
  await page.waitForSelector('.spec-page h2');
  said((await page.evaluate(() => document.documentElement.dataset.look)) === 'riso', 'and a reload keeps it, with the session as it was');
  said(true, `screenshots in ${shots}`);
} catch (error) {
  said(false, `${error.message}\n--- the stand-in printed ---\n${agent?.printed ?? ''}`);
} finally {
  await end();
}
console.log(failed.length ? `browser check failed: ${failed.length} of its checks` : 'browser check passed');
process.exit(failed.length ? 1 : 0);
