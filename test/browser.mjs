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

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const id = readFileSync(join(root, 'brand.toml'), 'utf8').match(/^id\s*=\s*"([^"]+)"/m)[1];
const ENV = id.toUpperCase().replace(/[^A-Z0-9]/g, '_');
const modules = process.env[`${ENV}_NODE_MODULES`] ?? resolve(root, '../mythwright-app/ui/node_modules');
const { chromium } = await import(pathToFileURL(join(modules, 'playwright-core/index.mjs')).href);

function browserPath() {
  if (process.env.BROWSER) return process.env.BROWSER;
  const cache = join(homedir(), '.cache/ms-playwright');
  let shells = [];
  try {
    shells = readdirSync(cache).filter((name) => name.startsWith('chromium_headless_shell')).sort();
  } catch {
    // said below
  }
  if (!shells.length) throw new Error('no browser found: set BROWSER to a Chromium binary');
  return join(cache, shells.at(-1), 'chrome-headless-shell-linux64/chrome-headless-shell');
}

const failed = [];
const said = (ok, line) => {
  console.log(`${ok ? 'ok    ' : 'failed'} ${line}`);
  if (!ok) failed.push(line);
};

if (spawnSync(join(root, 'build'), { stdio: 'inherit' }).status !== 0) throw new Error('the panel did not build');
mkdirSync(join(root, 'target'), { recursive: true });
const scratch = mkdtempSync(join(root, 'target', 'browser-'));
const shots = join(root, 'target', 'shots');
mkdirSync(shots, { recursive: true });
const env = { ...process.env, [`${ENV}_CONFIG_DIR`]: join(scratch, 'config') };

const server = spawn(process.execPath, [join(root, id), 'serve', '--port', '0', '--data', join(scratch, 'data'), '--no-build'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((done, fail) => {
  let kept = '';
  server.stdout.on('data', (part) => {
    kept += part;
    const found = kept.match(/http:\/\/127\.0\.0\.1:\d+/);
    if (found) done(found[0]);
  });
  server.once('exit', (code) => fail(new Error(`the server stopped as it started (${code})`)));
});

let agent = null;
let agentPrinted = '';
const libs = (process.env.BROWSER_LIBS ?? '').split(':').filter(Boolean);
const browserEnv = libs.length ? { ...process.env, LD_LIBRARY_PATH: [...libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env;
const browser = await chromium.launch({ executablePath: browserPath(), env: browserEnv });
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

  agent = spawn(process.execPath, [join(root, 'test', 'standin.mjs'), '--url', url], { env, stdio: ['pipe', 'pipe', 'pipe'] });
  agent.stdout.on('data', (part) => (agentPrinted += part));
  agent.stderr.on('data', (part) => (agentPrinted += part));
  agent.stdin.end(code);
  const agentEnded = new Promise((done) => agent.once('exit', (exit) => done(exit)));

  // The first question, a question of the person's own, and the answer.
  await page.waitForSelector('.card .card-question');
  said((await page.locator('.card-question').textContent()) === 'What is the application for, in a sentence?', 'the agent\'s first question appears as a card');
  said((await page.locator('.card .option').count()) === 3, 'with its three choices');
  said((await page.locator('.steps li.is-now').textContent()) === 'Purpose', 'the step indicator shows Purpose');
  await page.screenshot({ path: join(shots, '2-question.png') });
  await page.fill('.composer input', 'Can it run offline?');
  await page.click('.composer button[type=submit]');
  await page.waitForSelector('.said.agent:has-text("no network")');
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
  said((await page.locator('.steps li.is-now').textContent()) === 'Confirm', 'the step indicator shows Confirm');
  await page.screenshot({ path: join(shots, '3-spec.png') });
  await page.click('button:has-text("Ask for changes")');
  await page.fill('.changes textarea', 'Add a minimap');
  await page.click('button:has-text("Send to your agent")');
  await page.waitForSelector('.spec-title:has-text("version 2")');
  said((await page.locator('.spec-page').textContent()).includes('Changed as asked: Add a minimap'), 'the changes asked for came back as version 2');
  await page.click('.spec-actions button.primary');
  await page.waitForSelector('.approved');
  said((await page.locator('.approved').textContent()).includes('nothing is built yet'), 'approving says on screen that nothing is built in this version');
  said((await page.locator('.steps li.is-done').count()) === 7, 'every step is marked done');
  said((await agentEnded) === 0, 'the stand-in ended once the spec was approved');
  await page.screenshot({ path: join(shots, '4-approved.png') });
  await page.click('.mg-tab:has-text("Interview")');
  await page.waitForSelector('.said.agent:has-text("Thank you")');
  await page.screenshot({ path: join(shots, '5-interview.png') });
  said(true, `screenshots in ${shots}`);
} catch (error) {
  said(false, `${error.message}\n--- the stand-in printed ---\n${agentPrinted}`);
} finally {
  await browser.close();
  if (agent && agent.exitCode === null) agent.kill();
  server.kill();
  rmSync(scratch, { recursive: true, force: true });
}
console.log(failed.length ? `browser check failed: ${failed.length} of its checks` : 'browser check passed');
process.exit(failed.length ? 1 : 0);
