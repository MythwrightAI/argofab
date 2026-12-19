// Build sets the whole plan going and waits at a checkpoint (argofab-130, decision 0052), on a server of its own whose
// engine is the stand-in: Build's window says where it will wait; pressed, every card but the epic and what the
// checkpoint holds goes to Ready; an epic whose parts are done is moved to Done; the checkpoint done, Chat, the Plan and its
// card say so and offer Go on; pressed, what it held goes to Ready and the agent is told.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const SHOWN = '.pane:not([hidden])';

export async function buildWaits({ said, shots }) {
  const { url, browser, post, end, data, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A level editor' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    await agent('wait?timeout=0');
    await agent('spec', { text: '# Tile Forge\n\n## What it is\n\nA level editor.' });
    const cards = [
      { id: 'editing', title: 'Editing', kind: 'epic' },
      { id: 'crop', title: 'Crop', part_of: 'editing' },
      { id: 'turn', title: 'Turn', part_of: 'editing', after: ['crop'] },
      { id: 'look', title: 'Look at it', labels: ['checkpoint'], after: ['editing'] },
      { id: 'share', title: 'Share', after: ['look'] },
      { id: 'keys', title: 'Keys' },
    ];
    await agent('plan', { kinds: [{ name: 'epic', description: 'A large piece', colour: 'accent' }], cards, project: { name: 'tile-forge', title: 'Tile Forge' } });
    await post('/api/approve', { version: 1, prototype: null });
    const engine = async (method, path, body) => {
      const at = readFileSync(join(data, 'engine', 'port'), 'utf8').trim();
      const key = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
      const response = await globalThis.fetch(`http://127.0.0.1:${at}${path}`, { method, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(await response.text());
      return response.json();
    };
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const alerts = [];
    page.on('dialog', (one) => (alerts.push(one.message()), void one.dismiss()));
    await page.goto(url);
    await until(page, async () => (await window.panelState()).making?.board?.cards.length === 6, null, { timeout: 30_000 });
    const status = () => page.evaluate(async () => Object.fromEntries((await window.panelState()).making.board.cards.map((one) => [one.title, one.status])));
    const idOf = async (title) => page.evaluate(async (title) => (await window.panelState()).making.board.cards.find((one) => one.title === title).id, title);

    // Build's window says where it will wait; pressed, the whole plan goes but the epic and what the checkpoint holds.
    await page.click('#seg-plan');
    await page.waitForSelector('#seg-plan[aria-selected="true"]');
    await page.click(`${SHOWN} .plan-tools button:text-is("Build")`);
    await page.waitForSelector('.build-window');
    const window_ = await page.locator('.build-window').evaluate((one) => ({ first: one.querySelector('.build-body > p').textContent, waits: [...one.querySelectorAll('section')].map((each) => each.textContent).find((each) => each.startsWith('Where it waits')) ?? '' }));
    await settled(page);
    await page.screenshot({ path: join(shots, '28-build-window.png') });
    await page.click('.build-window .primary');
    await until(page, async () => (await window.panelState()).session.state.building, null, { timeout: 30_000 });
    const begun = await until(page, async () => ((now) => (now.Crop === 'ready' ? now : null))(Object.fromEntries((await window.panelState()).making.board.cards.map((one) => [one.title, one.status]))), null, { timeout: 10_000 });
    said(/whole plan/.test(window_.first) && /Look at it.*1 card after it/.test(window_.waits) && JSON.stringify(begun) === JSON.stringify({ Editing: 'backlog', Crop: 'ready', Turn: 'ready', 'Look at it': 'ready', Share: 'backlog', Keys: 'ready' }), `Build's window says it waits at the checkpoint, and pressed, sets the whole plan going but the epic and what the checkpoint holds (${JSON.stringify({ window_, begun })})`);

    // Its parts done, the epic is moved to Done, so what waits on it can start.
    for (const title of ['Crop', 'Turn']) await engine('PATCH', `/api/board/items/${await idOf(title)}`, { status: 'done' });
    const epic = await until(page, async () => Object.fromEntries((await window.panelState()).making.board.cards.map((one) => [one.title, one.status])).Editing === 'done', null, { timeout: 10_000 }).then(() => true, () => false);
    said(epic && (await status()).Share === 'backlog', `an epic whose parts are done is moved to Done, and the checkpoint still holds what comes after it (${JSON.stringify(await status())})`);

    // The checkpoint done: Chat, the Plan and its card say so and offer Go on.
    await engine('PATCH', `/api/board/items/${await idOf('Look at it')}`, { status: 'done' });
    await page.click('#seg-interview');
    const chat = await until(page, (shown) => {
      const at = document.querySelector(`${shown} .slide.stage`);
      const title = at?.querySelector('.stage-title')?.textContent;
      return title?.startsWith('Waiting for you') ? { title, sub: at.querySelector('.stage-sub')?.textContent, buttons: [...at.querySelectorAll('.card-actions button')].map((one) => one.textContent).join() } : null;
    }, SHOWN, { timeout: 10_000 }).catch(() => null);
    await settled(page);
    await page.screenshot({ path: join(shots, '28-waiting-chat.png') });
    said(chat?.title === 'Waiting for you: Look at it.' && /The checkpoint is done, and 1 card waits for you/.test(chat.sub) && /^Go on,/.test(chat.buttons), `the checkpoint done, Chat says it waits for the person and offers Go on (${JSON.stringify(chat)})`);
    await page.click('#seg-plan');
    await page.waitForSelector(`${SHOWN} .plan-tools .go-on`);
    const bar = await page.locator(`${SHOWN} .build-now`).textContent();
    await page.click(`${SHOWN} [role="radiogroup"][aria-label="Show the plan as"] [role="radio"]:has-text("Board")`);
    const share = page.locator(`${SHOWN} .plan-card[data-card="${await idOf('Share')}"]`);
    said(!(await share.locator('.plan-ready').count()) && !(await share.getAttribute('aria-label')).includes('can start now'), 'a held card is not marked ready before Go on');
    await page.click(`${SHOWN} .plan-card[data-card="${await idOf('Look at it')}"]`);
    const onCard = await page.waitForSelector('.plan-details .go-on', { timeout: 5_000 }).then(() => true, () => false);
    await settled(page);
    await page.screenshot({ path: join(shots, '28-waiting-plan.png') });
    said(bar === 'Waiting for you: Look at it' && onCard, `the Plan says so beside its button, and the checkpoint's card has Go on (${JSON.stringify({ bar, onCard })})`);

    // Alt+G goes on: what it held goes to Ready, and the agent is told.
    await page.keyboard.press('Escape');
    await page.focus(`${SHOWN} .plan-tools .go-on`);
    await page.keyboard.press('Alt+g');
    const gone = await until(page, async () => Object.fromEntries((await window.panelState()).making.board.cards.map((one) => [one.title, one.status])).Share === 'ready', null, { timeout: 10_000 }).then(() => true, () => false);
    const heard = JSON.stringify(await agent('wait?timeout=5')).match(/\{[^{}]*"went-on"[^{}]*\}/)?.[0] ?? '';
    const after = await page.locator(`${SHOWN} .go-on`).count();
    said(await page.locator("#seg-plan:focus").count() === 1, "Go on returns the keyboard to the selected view when the button leaves");
    said(gone && /"name":"Look at it"/.test(heard) && after === 0 && alerts.length === 0, `Alt+G goes on: what the checkpoint held goes to Ready, Go on is gone, and the agent is told (${JSON.stringify({ gone, after, alerts, heard })})`);
    await page.focus(`${SHOWN} button:text-is("Stop")`);
    for (const title of ['Share', 'Keys']) await engine('PATCH', `/api/board/items/${await idOf(title)}`, { status: 'done' });
    await page.waitForSelector(`${SHOWN} .build-now:text-is("Every card is done.")`);
    said(!(await page.locator(`${SHOWN} button:text-is("Stop")`).count()), 'a finished plan no longer offers Stop');
    said(await page.locator("#seg-plan:focus").count() === 1, "completion returns the keyboard from Stop to the selected view");
    await engine('PATCH', `/api/board/items/${await idOf('Keys')}`, { status: 'ready' });
    await page.waitForSelector(`${SHOWN} button:text-is("Stop")`);
  } finally {
    await end();
  }
}
