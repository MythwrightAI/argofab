// Run one for me (the owner, 2026-12-13; decisions 0030 to 0032): with the interview held in a channel, the ways to bring
// an agent in, on a server of its own whose settings say so, against the stand-in factory, which starts nothing (a slot
// written down is all). The front screen's ways (Run one for me first, with the keyboard on its first program; Use your
// own agent and From an app over MCP waiting for the project); a program chosen there, started as what is
// wanted is sent; and the Connect screen's three ways, the app's joined once, its tool and its first words.

import { join } from 'node:path';
import { pasted, rig, settled } from './rig.mjs';

// The person, signed in to the run's own panel (set as it starts).
let person = fetch;
const state = async (url) => (await person(`${url}/api/state`)).json();

/** Waits up to 10 s for the panel's state to hold `holds`; the last state either way. */
async function until(url, holds) {
  const began = Date.now();
  let now = await state(url);
  while (!holds(now) && Date.now() - began < 10_000) {
    await new Promise((done) => setTimeout(done, 100));
    now = await state(url);
  }
  return now;
}

export async function runOneForMe({ said, shots }) {
  const { url, browser, end, fetch } = await rig({ interview: 'channel' });
  person = fetch;
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(url);
    await page.waitForSelector('.front-line');
    const field = '.front .mg-composer-field';
    const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.className);

    // The ways, by Enter in the empty field: Run one for me first, the keyboard on its program.
    await page.locator(field).focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('.front-lines-run', { timeout: 5000 }).catch(() => {});
    await page.waitForFunction(() => document.activeElement?.matches('.front-lines-run'), null, { timeout: 5000 }).catch(() => {});
    const heads = await page.locator('.front-way-head').allTextContents();
    said(heads.join(' | ') === 'Run one for me | Copy agent instructions | From an app over MCP', `held in a channel, Enter opens three ways, Run one for me first (${heads.join(' | ')})`);
    said((await focused()) === 'Claude Code', `the keyboard on the first program the factory could start (${await focused()})`);
    said((await page.locator('.front-lines-copy').count()) === 0 && /Send what you want made first/.test(await page.locator('.front-way').nth(1).textContent()), 'and the lines wait for the project: they come with an invitation into it');
    await page.screenshot({ path: join(shots, '0-run-one-ways.png') });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.front-lines', { state: 'detached', timeout: 5000 }).catch(() => {});

    // Words sent with no program chosen: the project made, and the Connect screen's three ways.
    await page.keyboard.type('A sound editor');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.connect-start', { timeout: 10_000 }).catch(() => {});
    said((await page.locator('.connect-start').textContent())?.includes('Run one for me') && (await page.locator('.connect-start button').allTextContents()).join() === 'Start Claude Code', 'Enter with words makes the project, and Connect your agent offers Run one for me first');
    // Nobody is invited into the project as the screen opens (argofab-67): the lines, and the app's way, come with a press.
    await settled(page);
    said((await page.locator('.connect-make').count()) === 1 && (await page.locator('.connect-app, code.code').count()) === 0, 'and invites nobody until Create invitation is pressed');
    said(await page.locator('.connect-make:focus').count() === 1, 'Connect puts the keyboard on Create invitation');
    await page.evaluate(() => {
      window.copiedBeforeInvite = false;
      Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async () => { window.copiedBeforeInvite = true; } });
    });
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.everything');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.everything', { state: 'hidden' });
    said(await page.locator('.connect-buttons button.quiet:focus').count() === 1, 'Escape returns from the instructions to their button');
    await page.keyboard.press('Tab');
    await page.keyboard.press('c');
    said(await page.evaluate(() => {
      delete navigator.clipboard.writeText;
      return !window.copiedBeforeInvite;
    }), 'C leaves the clipboard alone while Copy is disabled');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.connect-buttons button.primary:focus');
    said(true, 'creating an invitation puts the keyboard on Copy');
    await page.waitForSelector('.connect-app', { timeout: 10_000 }).catch(() => {});
    // From an app over MCP: one action that copies it all, nothing inline, and a link that shows what is copied.
    await page.context().grantPermissions(['clipboard-write'], { origin: url });
    said((await page.locator('.connect-app pre').count()) === 0 && (await page.locator('.connect-app-copy').textContent()) === 'Copy instructions for MCP', 'From an app over MCP is one action, Copy instructions for MCP, with no long text inline');
    await page.click('.connect-app-copy');
    await page.waitForFunction(() => document.querySelector('.connect-app-copy')?.textContent === 'Copied', null, { timeout: 5000 }).catch(() => {});
    const copied = await pasted(page);
    const config = copied.match(/\{\n {2}"mcpServers"[\s\S]*?\n\}/)?.[0] ?? '{}';
    said(/mw agent join --url/.test(copied) && JSON.parse(config).mcpServers?.mythwright?.args?.[0] === 'mcp' && /do not build any of it/.test(copied), 'and it copies all of it: joined once from a terminal, the MCP tool as that agent, and its first words');
    await page.click('.connect-app-all');
    const seen = await page.locator('.everything-text').textContent({ timeout: 5000 }).catch(() => '');
    said(seen === copied, 'See the full instructions shows exactly what is copied');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.everything', { state: 'detached', timeout: 5000 }).catch(() => {});
    await settled(page);
    await page.screenshot({ path: join(shots, '0-run-one-connect.png') });
    await page.click('.connect-start button');
    const started = await until(url, (one) => one.agent?.model === 'claude');
    said(/-claude-interviewer$/.test(started.agent?.name ?? '') && started.channel?.held === false, `Start Claude Code starts it in the project and says the brief to it (${started.agent?.name}, held ${started.channel?.held})`);

    // A new project, and a program chosen before anything is written: started as the words are sent.
    await fetch(`${url}/api/sessions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    await page.reload();
    await page.waitForSelector('.front .front-connect');
    await page.locator(field).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.matches('.front-lines-run'), null, { timeout: 5000 }).catch(() => {});
    await page.keyboard.press('Enter');
    await page.waitForSelector('.front-lines', { state: 'detached', timeout: 5000 }).catch(() => {});
    const chosen = (await page.locator('.front-chosen').textContent().catch(() => ''))?.replace(/\s+/g, ' ').trim();
    said(chosen === 'Claude Code starts as you send what you want made. Not that one' && (await page.evaluate(() => document.activeElement?.matches('.mg-composer-field'))), `Enter on a program chooses it and gives the field back (${chosen})`);
    await page.keyboard.type('A drum editor');
    await page.keyboard.press('Enter');
    const second = await until(url, (one) => one.agent?.model === 'claude' && one.channel?.project === 'a-drum-editor');
    said(second.channel?.project === 'a-drum-editor' && /^a-drum-editor-claude-interviewer$/.test(second.agent?.name ?? '') && second.channel?.held === false, `sent, the project is made and the chosen program started in it, the words its first turn (${second.agent?.name})`);
  } finally {
    await end();
  }
}
