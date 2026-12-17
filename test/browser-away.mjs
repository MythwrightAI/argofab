// The agent gone (argofab-104), on a server of its own: disconnected, the person stays at the view and the slide they
// were at, with no bar; the composer stands where it was with Connect agent in Send's place and its line saying that no
// agent is connected, in the Chat view, beside another view and under a card; half-written words stay, an answer waits,
// and whichever agent connects reads it first; an agent gone silent is the same, with when it was last there.

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const shown = '.pane:not([hidden])';

export async function agentAway({ said, shots }) {
  const { url, browser, post, end, fetch, data } = await rig();
  try {
    await post('/api/begin', { text: 'A workspace to learn how GPUs work' });
    const join_ = async (name) => {
      const { code } = await post('/api/invitation');
      const { credential } = await post('/api/agent/join', { invitation: code, name, model: 'Opus' });
      return async (what, body) => {
        const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
        if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
        return response.json();
      };
    };
    const agent = await join_('Claude');
    await agent('wait?timeout=0');
    await agent('objectives', { steps: [{ name: 'Purpose', learn: 'What it is for' }, { name: 'Users', learn: 'Who' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await agent('ask', { question: 'Who will use it?', options: ['Just me', 'A class'] });
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
    await page.goto(url);
    await page.waitForSelector(`${shown} .slide.stage .option`);
    await settled(page);
    const field = `${shown} .slides-field-home .mg-composer-field`;
    const where = () => page.evaluate(() => ({ view: document.querySelector('.segment[aria-selected="true"]')?.textContent.trim() ?? 'Chat', slide: document.querySelector('.slide.is-here')?.dataset.slide ?? '', box: (({ left, top, width }) => [left, top, width].map(Math.round).join())(document.querySelector('.pane:not([hidden]) .slides-field-home .mg-composer').getBoundingClientRect()) }));

    // Disconnected with a question open: nobody is moved, the composer stands where it was.
    await page.fill(field, 'and my students');
    const before = await where();
    await post('/api/disconnect');
    await page.waitForSelector(`${shown} .agent-line.is-gone`);
    await settled(page);
    const after = await where();
    const now = await page.evaluate((at) => ({ bar: document.querySelectorAll('.away').length, line: document.querySelector('.pane:not([hidden]) .agent-line').textContent, models: document.querySelectorAll('.pane:not([hidden]) .agent-line-models').length, connect: document.querySelector('.pane:not([hidden]) .slides-field-home .front-connect')?.textContent, send: document.querySelector('.pane:not([hidden]) .slides-field-home .mg-composer-send')?.dataset.tip, words: document.querySelector(at).value, question: document.querySelector('.slide.stage .card-question')?.textContent ?? '' }), field);
    await page.screenshot({ path: join(shots, '24-chat-no-agent.png') });
    said(JSON.stringify(before) === JSON.stringify(after) && !now.bar && now.line === 'No agent connected' && !now.models && now.connect === 'Connect agent' && now.send === 'Send: kept until an agent connects' && now.words === 'and my students' && /Who will use it/.test(now.question), `an agent that disconnects leaves the person at the same view and slide, the composer where it was with Connect agent by Send and the words half written (${JSON.stringify({ before, after, now })})`);

    // Connect agent, and Enter in the empty field, open the first screen's own lines over the composer, in the window.
    await page.click(`${shown} .slides-field-home .front-connect`);
    await page.waitForSelector(`${shown} .front-lines .front-lines-copy`);
    await settled(page);
    const lines = await page.locator(`${shown} .front-lines`).evaluate((one) => { const box = one.getBoundingClientRect(); const over = document.elementFromPoint(box.left + 20, box.top + box.height / 2); return { inside: box.top >= 0 && box.bottom <= innerHeight && box.right <= innerWidth, seen: one.contains(over), keyboard: one.contains(document.activeElement) }; });
    await page.screenshot({ path: join(shots, '24-chat-connect.png') });
    await page.keyboard.press('Escape');
    await page.waitForSelector(`${shown} .front-lines`, { state: 'detached' });
    await page.fill(field, '');
    await page.press(field, 'Enter');
    const byEnter = await page.waitForSelector(`${shown} .front-lines`, { timeout: 5_000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    said(lines.inside && lines.seen && lines.keyboard && byEnter, `Connect agent, and Enter with nothing written, open the first screen's lines over it, whole in the window with the keyboard in them (${JSON.stringify({ ...lines, byEnter })})`);

    // An answer waits for whoever connects, sent with the pointer alone: Send is there once there is something to send.
    const unsent = await page.locator(`${shown} .slides-field-home .mg-composer-send`).count();
    await page.click(`${shown} .slide.stage .option:has-text("A class")`);
    await page.fill(field, 'of twenty');
    await page.click(`${shown} .slides-field-home .mg-composer-send`);
    const answered = await until(page, async () => (await window.panelState()).session.state.questions[0].answer, null, { timeout: 5_000 });
    const waits = await page.waitForSelector(`${shown} .stage-title:has-text("It waits for your agent.")`, { timeout: 5_000 }).then(() => true, () => false);
    const second = await join_('Second');
    await page.waitForSelector(`${shown} .agent-line:has-text("Second")`);
    const heard = JSON.stringify(await second('wait?timeout=2'));
    said(unsent === 0 && answered.chosen.join() === 'A class' && waits && /of twenty/.test(heard) && (await page.locator(`${shown} .mg-composer-send`).count()) >= 1 && (await where()).view === before.view, `an answer given with no agent waits, and another agent that connects reads it, with nothing pressed (${JSON.stringify({ waits, heard: heard.slice(0, 160) })})`);

    // Beside the prototype, and while the spec is made: nobody is moved by the agent's leaving.
    await second('spec', { text: '# GPU Playground\n\n## What it is\n\nA place to see a kernel run.' });
    await second('prototype', { html: '<!doctype html><title>GPU</title><p>The bench</p>' });
    await second('plan', { cards: [{ id: 'lanes', title: 'Memory lanes', kind: 'feature', labels: ['bench'] }], project: { name: 'gpu', title: 'GPU' } });
    const stays = [];
    let last = second;
    for (const [key, view] of [['1', 'interview'], ['2', 'spec'], ['3', 'prototype'], ['4', 'plan'], ['6', 'team']]) {
      await page.waitForSelector(`#seg-${view}:not([aria-disabled="true"])`, { timeout: 20_000 });
      await page.click(`#seg-${view}`);
      await page.waitForSelector(`#seg-${view}[aria-selected="true"]`);
      await post('/api/disconnect');
      await until(page, async () => (await window.panelState()).agent === null);
      await settled(page);
      stays.push([view, await page.locator(`#seg-${view}[aria-selected="true"]`).count(), key]);
      last = await join_('Third');
      await until(page, async () => (await window.panelState()).agent !== null);
    }
    said(stays.every(([, there]) => there === 1), `from each view, the person stays at it (${JSON.stringify(stays)})`);

    // In the drawer, and a card's: the same line and the same Connect agent; what is sent says that it waits.
    await page.click('#seg-plan');
    await page.keyboard.press('Alt+c');
    await page.waitForSelector('.view-drawer .side-box');
    await post('/api/disconnect');
    await page.waitForSelector('.view-drawer .agent-line.is-gone');
    await page.fill('.view-drawer .mg-composer-field', 'The lanes first, please');
    await page.press('.view-drawer .mg-composer-field', 'Enter');
    const marked = await page.waitForSelector('.view-drawer .mg-message:has-text("The lanes first, please"):has-text("Waits for your agent")', { timeout: 5_000 }).then(() => true, () => false);
    await settled(page);
    await page.screenshot({ path: join(shots, '24-drawer-no-agent.png') });
    const drawer = await page.locator('.view-drawer .front-connect').count();
    await page.click('.view-drawer .front-connect');
    await page.waitForSelector('.view-drawer .front-lines');
    await settled(page);
    const fits = await page.evaluate(() => { const [lines, side] = ['.view-drawer .front-lines', '.view-drawer'].map((at) => document.querySelector(at).getBoundingClientRect()); return lines.left >= side.left && lines.right <= side.right && lines.top >= side.top; });
    await page.keyboard.press('Escape');
    // The plan opens at its building blocks (argofab-116): the board is a press away.
    await page.click(`${shown} [role="radiogroup"][aria-label="Show the plan as"] [role="radio"]:has-text("Board")`);
    await page.click(`${shown} .plan-card:has-text("Memory lanes")`);
    await page.waitForSelector('.view-drawer.plan-details .agent-line.is-gone');
    const card = await page.locator('.view-drawer.plan-details .front-connect').count();
    said(marked && drawer === 1 && fits && card === 1, `in the drawer and under a card it is the same, the lines inside it, and what is sent says it waits (${JSON.stringify({ marked, drawer, fits, card })})`);

    // Gone silent without a word: the same once it has been away for as long as it may, with when it was last there.
    writeFileSync(join(data, 'settings.toml'), 'working_for = "3s"\n');
    last = await join_('Fourth');
    await last('wait?timeout=0');
    await page.click('#seg-interview');
    const silent = await page.waitForSelector(`${shown} .agent-line.is-gone:has-text("was last here just now") .agent-line-name:has-text("Fourth")`, { timeout: 25_000 }).then(() => true, () => false);
    await page.click(`${shown} .agent-line.is-gone .agent-line-name`);
    const switches = await page.waitForSelector(`${shown} .agent-pop-item:has-text("Switch agent")`, { timeout: 5_000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    void last('wait?timeout=8').catch(() => undefined);
    const back = await page.waitForSelector(`${shown} .agent-line.is-listening:has-text("Fourth")`, { timeout: 8_000 }).then(() => true, () => false);
    said(silent && switches && back, `an agent gone silent is said to be gone, with when it was last there, and is back with nothing pressed as it listens again; another may be switched to from its name meanwhile (${JSON.stringify({ silent, switches, back })})`);

    // Narrow: the composer and its line whole in the window.
    await post('/api/disconnect');
    await page.setViewportSize({ width: 430, height: 800 });
    await page.waitForSelector(`${shown} .agent-line.is-gone`);
    await settled(page);
    const narrow = await page.evaluate(() => { const one = document.querySelector('.pane:not([hidden]) .front-connect').getBoundingClientRect(); return one.right <= innerWidth && one.left > 0 && one.bottom <= innerHeight; });
    said(narrow, 'in a narrow window Connect agent is whole in it');
  } finally {
    await end();
  }
}
