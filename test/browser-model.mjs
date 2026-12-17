// The model selector on the agent's line (argofab-27), called by browser.mjs after the look question: the stand-in
// offers two models; the line's model opens moon glass's menu of both, the one in use checked; choosing the other
// reaches the agent at wait by its whole name, and the line shows it once the agent says it runs on it. Beside an agent
// called Stand-in, "Stand-in 2.0" is shown as "2.0" (shared/shortmodel.ts).

import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

export async function modelChosen({ page, said, shown }) {
  // A press that was lost twice in whole runs, and said nothing (argofab-110): what was pressed, what was sent and what the
  // page then said are kept, and told where the line fails. One lost since was taken by moon glass's inspector of the
  // backdrop, over a bubble behind the menu (argofab-123): where it holds a bubble the line says so (`inspector`).
  const trail = [];
  const ours = (one) => one.url().endsWith('/api/model');
  const heard = { dialog: (one) => (trail.push(`said "${one.message()}"`), void one.dismiss()), request: (one) => ours(one) && trail.push(`sent ${one.postData()}`), requestfailed: (one) => ours(one) && trail.push(`not sent: ${one.failure()?.errorText}`), response: (one) => ours(one) && trail.push(`answered ${one.status()}`) };
  for (const [kind, hear] of Object.entries(heard)) page.on(kind, hear);
  await page.evaluate(() => {
    window.presses = [];
    for (const kind of ['pointerdown', 'pointerup', 'click']) addEventListener(kind, (event) => window.presses.push(`${kind} on ${event.target.closest?.('.mg-menu-item')?.textContent ?? event.target.className}`), true);
    new MutationObserver((all) => all.forEach((one) => [...one.addedNodes, ...one.removedNodes].forEach((node) => node.matches?.('.mg-menu-layer, .mg-menu, .mg-menu-item') && window.presses.push(`${node.className} ${node.isConnected ? 'came' : 'went'}`)))).observe(document.body, { childList: true, subtree: true });
  });
  const button = `${shown} .agent-line .agent-line-models >> visible=true`;
  await page.locator(button).first().click();
  const menu = await page.waitForSelector('.mg-menu[aria-label="Models your agent offers"]', { timeout: 5_000 }).then(() => true, () => false);
  const lines = await page.evaluate(() => [...document.querySelectorAll('.mg-menu[aria-label="Models your agent offers"] .mg-menu-item')].map((one) => ({ label: one.querySelector('.mg-menu-label')?.textContent, checked: one.getAttribute('aria-checked') })));
  said(
    menu && lines.length === 2 && lines[0].label === '1.0' && lines[0].checked === 'true' && lines[1].label === '2.0' && lines[1].checked === 'false',
    `the agent's model opens moon glass's menu of the models it offers, the one in use checked (${JSON.stringify(lines)})`,
  );
  await settled(page);
  await page.click('.mg-menu[aria-label="Models your agent offers"] .mg-menu-item:has-text("2.0")');
  // The ask reaches the agent at wait; once it says the model it runs on, the line shows it, the ask answered.
  const state = async () => (await page.evaluate(() => window.panelState()));
  let told = await state();
  for (const until = Date.now() + 15_000; Date.now() < until && told.agent?.model !== 'Stand-in 2.0'; told = await state()) await page.waitForTimeout(200);
  const asked = told.session.entries.find((one) => one.kind === 'model');
  const shownNow = await page
    .waitForFunction((at) => [...document.querySelectorAll(at)].some((one) => one.offsetParent && one.textContent.startsWith('2.0')), `${shown} .agent-line .agent-line-models`, { timeout: 5_000 })
    .then(() => true, () => false);
  said(
    asked?.model === 'Stand-in 2.0' && asked.was === 'Stand-in 1.0' && told.agent?.model === 'Stand-in 2.0' && told.agent.asked === null && shownNow && (await page.locator(`${shown} .agent-line-asked`).count()) === 0,
    `choosing the other reaches the agent at wait, and the line shows it once the agent says it runs on it (${JSON.stringify({ asked, agent: told.agent && { model: told.agent.model, asked: told.agent.asked }, ...(asked ? {} : { trail, presses: await page.evaluate(() => window.presses), inspector: await page.evaluate(() => window.__bubbles?.inspected?.()?.phase ?? null) }) })})`,
  );
  for (const [kind, hear] of Object.entries(heard)) page.off(kind, hear);
}

/** An agent that named no models (argofab-42): its model is a button all the same, whose menu says so and asks for them;
 *  the ask reaches the agent at its wait, and the menu then holds what it names. */
export async function modelsAsked({ page, said, shots }) {
  const button = '.front .agent-line .agent-line-models';
  const MENU = '.mg-menu[aria-label="Models your agent offers"]';
  await page.click(button);
  await page.waitForSelector(MENU, { timeout: 5_000 });
  const menu = await page.evaluate((at) => {
    const box = document.querySelector(at);
    return { items: [...box.querySelectorAll('.mg-menu-item')].map((one) => one.querySelector('.mg-menu-label')?.textContent), words: box.textContent };
  }, MENU);
  // Drawn once it has faded in.
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(shots, '18-models-asked.png') });
  said(
    menu.words.includes('Template agent hasn’t named the models it offers.') && JSON.stringify(menu.items) === JSON.stringify(['Stand-in 1.0', 'Ask Template agent which models it offers']),
    `an agent that named no models still has its model as a button, its menu saying so with the ask (${JSON.stringify(menu)})`,
  );
  await page.click(`${MENU} .mg-menu-item:has-text("Ask Template agent")`);
  const named = await until(page, async () => (await window.panelState()).agent?.models.length === 2, null, { timeout: 15_000 }).then(() => true, () => false);
  const told = await page.evaluate(() => window.panelState());
  await page.click(button);
  const lines = await page.waitForFunction((at) => document.querySelectorAll(at).length === 2 && [...document.querySelectorAll(at)].map((one) => one.textContent), `${MENU} .mg-menu-item .mg-menu-label`, { timeout: 5_000 }).then((found) => found.jsonValue(), () => []);
  await page.keyboard.press('Escape');
  await page.waitForSelector(MENU, { state: 'detached', timeout: 5_000 });
  said(
    named && told.agent.askedList === false && JSON.stringify(lines) === JSON.stringify(['Stand-in 1.0', 'Stand-in 2.0']),
    `the ask reaches the agent at its wait, and the menu then holds the models it names (${JSON.stringify(lines)})`,
  );
}

/** An agent whose program Mythwright knows, naming no models (argofab-60): opened, its menu fills in with what Mythwright
 *  lists for that program, the one in use checked and whose list it is said under them, with nothing sent to the agent. */
export async function modelsListed({ page, said, url, fetch, shots }) {
  const MENU = '.mg-menu[aria-label="Models your agent offers"]';
  const post = async (path, body = {}) => (await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  const { code } = await post('/api/invitation');
  await post('/api/agent/join', { invitation: code, name: 'Claude Code', model: 'Claude Large 2.1' });
  const button = '.front .agent-line:has-text("Claude Code") .agent-line-models';
  await page.click(button);
  const asking = await page.waitForSelector(`${MENU}:has-text("Asking Claude Code which models it offers…")`, { timeout: 10_000 }).then(() => true, () => false);
  const filled = await page.waitForSelector(`${MENU} .mg-menu-item:has-text("Small 1")`, { timeout: 15_000 }).then(() => true, () => false);
  const menu = await page.evaluate((at) => ({ items: [...document.querySelectorAll(`${at} .mg-menu-item`)].map((one) => [one.querySelector('.mg-menu-label')?.textContent, one.getAttribute('aria-checked')]), words: document.querySelector(at)?.textContent ?? '' }), MENU);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(shots, '18-models-listed.png') });
  const asked = (await page.evaluate(() => window.panelState())).session?.entries.filter((one) => one.kind === 'model') ?? [];
  said(
    asking && filled && JSON.stringify(menu.items.slice(0, 2)) === JSON.stringify([['Small 1', 'false'], ['Large 2', 'true']]) && menu.items.at(-1)[0] === 'Refresh' && menu.words.includes('As Claude Code lists them on this computer.') && asked.length === 0,
    `a connected agent's models are listed by Mythwright for its program, the one in use checked, the menu saying it is asking until then, with nothing sent to the agent (${JSON.stringify({ menu, asked: asked.length })})`,
  );
  await page.keyboard.press('Escape');
  await page.waitForSelector(MENU, { state: 'detached', timeout: 5_000 });
  // On the front screen too the line ends at the field's right end, and what opens from it is within the window
  // (argofab-78), at three widths.
  const was = page.viewportSize();
  const ends = [];
  for (const width of [1920, 1255, 820]) {
    await page.setViewportSize({ width, height: 870 });
    await page.waitForTimeout(250);
    await page.click('.front .agent-line .agent-line-name');
    await page.waitForSelector('.front .agent-pop', { timeout: 5_000 }).catch(() => undefined);
    ends.push(await page.evaluate(() => {
      const box = (at) => document.querySelector(`.front ${at}`)?.getBoundingClientRect();
      const pop = box('.agent-pop');
      return { width: innerWidth, end: Math.round(box('.mg-composer-row').right - Math.max(...[...document.querySelectorAll('.front .agent-line > :not(.agent-pop)')].map((one) => one.getBoundingClientRect().right))), pop: pop && pop.left >= 0 && pop.right <= innerWidth };
    }));
    await page.keyboard.press('Escape');
    await page.waitForSelector('.front .agent-pop', { state: 'detached', timeout: 5_000 }).catch(() => undefined);
  }
  await page.setViewportSize(was);
  said(ends.every((one) => Math.abs(one.end - 6) <= 1 && one.pop), `on the front screen the agent's line ends at the field's right end, its popover within the window (${JSON.stringify(ends)})`);
}

/** A press on a line of that menu holds whatever comes between the button going down and coming up (argofab-110), on a
 *  server of its own: the agent's list anew with a line above the one pressed and one under it, and a question taken. */
export async function pressHeld({ said }) {
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'An editor' });
    const { code } = await post('/api/invitation');
    const models = ['Stand-in 1.0', 'Stand-in 2.0'];
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Stand-in agent', model: models[0], models });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: 'POST', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
    };
    await agent('objectives', { steps: [{ name: 'Purpose', learn: 'What it is for' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await agent('ask', { question: 'Who is it for?', options: ['Me', 'A team'] });
    const page = await browser.newPage({ viewport: { width: 1275, height: 800 } });
    const sent = [];
    page.on('request', (one) => one.url().endsWith('/api/model') && sent.push(JSON.parse(one.postData()).model));
    await page.goto(url);
    const button = page.locator('.pane:not([hidden]) .agent-line .agent-line-models >> visible=true').first();
    const between = {
      'one model more': () => agent('model', { model: models[0], models: [...models, 'Stand-in 3.0'] }),
      'one above it': () => agent('model', { model: models[0], models: ['Stand-in 0.5', ...models] }),
      'the next question': async () => {
        await post('/api/answer', { question: 'q1', chosen: ['Me'] });
        await agent('ask', { question: 'What does it open?', options: ['Pictures', 'Text'] });
      },
    };
    const held = {};
    for (const [what, act] of Object.entries(between)) {
      sent.length = 0;
      await button.click();
      const line = page.locator('.mg-menu[aria-label="Models your agent offers"] .mg-menu-item:has-text("2.0")');
      await line.waitFor();
      await settled(page);
      const box = await line.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await act();
      await page.waitForTimeout(400);
      await page.mouse.up();
      await page.waitForTimeout(400);
      held[what] = sent.join() || 'nothing';
      await page.keyboard.press('Escape');
      await agent('model', { model: models[0], models });
      await page.waitForTimeout(300);
    }
    said(Object.values(held).every((one) => one === 'Stand-in 2.0'), `a press on a model is sent once, whatever comes while the button is down (${JSON.stringify(held)})`);
  } finally {
    await end();
  }
}
