// The team as a plain list (argofab-96) and Build: `teamKept`, called by the plan's part with the team the stand-in
// proposed, keeps them, adds one of the person's own and builds; `teamOfTwo`, on a server of its own, is the person and
// the agent they plan with, its Details, what is missing said, and Build with nothing filled in.

import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

export async function teamKept({ page, said, shown, shots, agentEnded }) {
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('Control+6');
  await page.waitForSelector('#seg-team[aria-selected="true"]');
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .team-row').length === 7);
  const seen = await page.locator(`${shown} .team-row`).evaluateAll((all) => all.map((one) => [one.querySelector('strong').textContent, one.classList.contains('is-new')]));
  const fields = await page.locator(`${shown} :is(input, select, table)`).count();
  said(seen[0][0] === 'Ada' && seen[1][0] === 'Stand-in agent' && !seen[1][1] && seen.slice(2).every(([, isNew]) => isNew) && fields === 0, `Ctrl+6 shows who is on the team as a list, the person and their agent first and those it proposes after, with nothing to fill in (${JSON.stringify(seen)})`);

  // Build before anybody builds says what is missing, and nothing is started.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('Alt+b');
  await page.waitForSelector('.build-window');
  const short = await page.locator('.build-short').textContent();
  await page.click('.build-window .primary');
  const refused = await page.waitForSelector('.build-window .error', { timeout: 5_000 }).then((one) => one.textContent(), () => '');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.build-window', { state: 'detached' });
  said(/Nobody on the team builds yet/.test(short) && /Nobody on the team builds yet/.test(refused), `Build is never greyed: pressed with nobody to build, it says so (${JSON.stringify({ short, refused })})`);

  // Kept, each of them; then one of the person's own, from the keyboard.
  for (let left = 5; left > 0; left -= 1) {
    await page.locator(`${shown} .team-row.is-new button:has-text("Keep")`).first().click();
    await page.waitForFunction((left) => document.querySelectorAll('.pane:not([hidden]) .team-row.is-new').length === left - 1, left);
  }
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('a');
  await page.waitForSelector('.view-drawer .member');
  await page.click('.view-drawer [role="radio"]:has-text("One of your own")');
  // Its Name is a box to be seen, and with something new said Chat keeps clear of Build beside it (argofab-113).
  const looks = await page.evaluate(() => {
    const field = getComputedStyle(document.querySelector('.view-drawer input[aria-label="Name"]'));
    const ground = getComputedStyle(document.querySelector('.view-drawer')).backgroundColor;
    const chat = document.querySelector('.chat-button');
    const there = chat.querySelector('.chat-dot');
    const dot = there ?? chat.appendChild(Object.assign(document.createElement('span'), { className: 'chat-dot' }));
    const build = [...document.querySelectorAll('.pane:not([hidden]) .plan-bar button')].findLast((one) => one.getClientRects().length).getBoundingClientRect();
    const gap = Math.round(chat.getBoundingClientRect().left - build.right);
    const seen = dot.getClientRects().length;
    if (!there) dot.remove();
    return { edge: parseFloat(field.borderTopWidth) >= 1 && field.borderTopStyle === 'solid' && field.borderTopColor !== ground, gap, dot: seen };
  });
  said(looks.edge && looks.gap >= 8 && looks.dot === 1, `the Name box has an edge to be seen, and Chat with its dot stands clear of Build (${JSON.stringify(looks)})`);
  await page.screenshot({ path: join(shots, '23-team-own.png') });
  await page.fill('.view-drawer input[aria-label="Name"]', 'Gemini');
  await page.click('.view-drawer .card-actions .primary');
  const team = await until(page, async () => ((team) => (team?.members.length === 7 ? team : null))((await window.panelState()).session.state.team), null, { timeout: 10_000 });
  said(team.members.every((one) => !one.proposed) && team.members.at(-1).brought && team.members.at(-1).name === 'gemini' && team.approves === 'another', `each is on the team as it is kept, A adds one of the person's own, and the one that only reviews is who reviews (${JSON.stringify(team.members.map((one) => one.name))})`);
  await settled(page);
  await page.screenshot({ path: join(shots, '9-team.png') });

  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('Alt+b');
  await page.waitForSelector('.build-window');
  const window_ = await page.locator('.build-window').evaluate((one) => ({ first: one.querySelector('.build-body > p').textContent, steps: [...one.querySelectorAll('section')].map((each) => `${each.querySelector('h3').textContent}: ${[...each.querySelectorAll('li > span:first-child')].map((line) => line.textContent).join(', ')}`), short: one.querySelectorAll('.build-short').length }));
  said(/^Your agents work through the whole plan in its order, using your own accounts, and wait for you where it says\./.test(window_.first) && /^Set up first: dev, Build times, How it is built$/.test(window_.steps[0]) && /^Who: /.test(window_.steps[1]) && /^Cards that can start now · 1 of 11: Keys for every command/.test(window_.steps[2]) && !window_.short, `its window says in a line what it does, then what is set up, who, and which cards (${JSON.stringify(window_)})`);
  await settled(page);
  await page.screenshot({ path: join(shots, '10-build.png') });
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector(`${shown} .team-invites pre:has-text("enrol_standin")`, { timeout: 30_000 });
  said((await page.locator(`${shown} .plan-tools button:has-text("Build")`).count()) === 0 && /Building/.test(await page.locator(`${shown} .build-now`).textContent()), 'the team is made and the first card goes to Ready: where Build was it says Building, and the invitation of the person\'s own agent is shown once');
  said((await agentEnded) === 0, 'the stand-in ended once the build started');
}

export async function teamOfTwo({ said, shots }) {
  const { url, browser, post, end, fetch } = await rig();
  const shown = '.pane:not([hidden])';
  try {
    await post('/api/begin', { text: 'A workspace to learn how GPUs work' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Big' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: 'POST', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    await agent('objectives', { steps: [{ name: 'Purpose', learn: 'What it is for' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await agent('spec', { text: '# GPU Playground\n\n## What it is\n\nA place to see a kernel run.' });
    const item = (id, title, label, more = {}) => ({ id, title, kind: 'feature', priority: 'normal', labels: [label], after: [], milestone: 'First lessons', done: 'It is seen.', ...more });
    await agent('plan', { cards: [item('bench', 'The bench', 'bench'), item('kernels', 'Kernels', 'kernels'), item('lanes', 'Memory lanes', 'bench', { part_of: 'bench' }), item('run', 'Run a kernel', 'kernels', { part_of: 'kernels' }), item('step', 'Step back', 'kernels', { part_of: 'kernels', after: ['run'], milestone: 'See it run' })], project: { name: 'gpu', title: 'GPU' } });
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
    await page.goto(url);
    await until(page, async () => ((await window.panelState()).making?.board?.cards.length ?? 0) === 5, null, { timeout: 60_000 });
    await post('/api/approve', { version: 1, prototype: null });
    await page.waitForSelector('#seg-team');
    await page.click('#seg-team');
    await page.waitForSelector(`${shown} .team-row`);
    await settled(page);
    const rows = await page.locator(`${shown} .team-row`).evaluateAll((all) => all.map((one) => one.textContent));
    said(rows.length === 2 && /^.*You.*Owner.*Decides and approves\./.test(rows[0]) && /Claude.*Plans with you, and builds\./.test(rows[1]) && (await page.locator(`${shown} :is(input, select)`).count()) === 0, `the team is the person and the agent they plan with, with nothing proposed or filled in (${JSON.stringify(rows)})`);
    const chat = await page.evaluate(() => { const one = document.querySelector('.chat-button').getBoundingClientRect(); return [...document.querySelectorAll('#pane-team .plan-tools > *')].some((each) => { const box = each.getBoundingClientRect(); return box.width && box.right > one.left && box.left < one.right; }); });
    await page.screenshot({ path: join(shots, '23-team.png') });

    // Their Details: what it does, takes and runs on, kept as it is pressed, the agent told once.
    await page.click(`${shown} .team-row:nth-child(2) button:has-text("Details")`);
    await page.waitForSelector('.view-drawer .member');
    await settled(page);
    await page.screenshot({ path: join(shots, '23-team-agent.png') });
    const entries = async () => (await page.evaluate(async () => (await window.panelState()).session.entries.filter((one) => one.kind === 'team').length));
    await page.click('.view-drawer .member-chip:has-text("Some of the big items")');
    await page.click('.view-drawer .member-chip:has-text("Kernels")');
    await page.click('.view-drawer button[aria-label="More at once"]');
    const kept = await until(page, async () => (await window.panelState()).session.state.team?.members[0], null, { timeout: 10_000 });
    await page.waitForTimeout(900);
    said(kept.workstreams.join() === 'kernels' && kept.count === 2 && (await entries()) === 1 && !chat && /Plans with you, and builds Kernels/.test(await page.locator(`${shown} .team-row:nth-child(2)`).textContent()), `what is pressed in Details is kept with no Save, and the agent told of it once (${JSON.stringify(kept)})`);
    await page.click('.view-drawer .member-line button:has-text("Change")');
    const models = await page.waitForSelector('.view-drawer select[aria-label="Model"]', { timeout: 10_000 }).then((one) => one.evaluate((each) => [...each.options].map((option) => option.textContent)), () => []);
    said(models.length > 1 && !/usual/i.test(models.join()), `its model is picked among those Mythwright lists for its program (${JSON.stringify(models)})`);

    // The person's: who approves; another agent that reviews opens Add member where there is none.
    await page.click(`${shown} .team-row:nth-child(1) button:has-text("Details")`);
    await page.waitForSelector('.view-drawer h2:has-text("You")');
    await settled(page);
    const waits = await page.locator('.view-drawer .member-waits li').allTextContents();
    await page.screenshot({ path: join(shots, '23-team-you.png') });
    await page.click('.view-drawer .option:has-text("You approve each card")');
    const card = await until(page, async () => ((team) => (team?.approves === 'card' ? team.approves : null))((await window.panelState()).session.state.team), null, { timeout: 10_000 });
    await page.click('.view-drawer .option:has-text("Another agent reviews")');
    const adds = await page.waitForSelector('.view-drawer h2:has-text("Add member")', { timeout: 5_000 }).then(() => page.locator('.view-drawer .member-chip[aria-checked="true"]').allTextContents(), () => []);
    await page.screenshot({ path: join(shots, '23-team-add.png') });
    await page.click('.view-drawer .card-actions .primary');
    const asks = await page.locator('.view-drawer .error').textContent();
    await page.click('.view-drawer .card-actions .quiet');
    said(card === 'card' && /First lessons 2 cards to go/.test(waits.join('; ')) && adds.join() === 'Reviews' && /Pick what it runs on/.test(asks), `yours has who approves and what waits for your yes, and another reviewer is added where there is none (${JSON.stringify({ waits, adds, asks })})`);

    // Build, from the Plan as from here, with just these two.
    await page.click('#seg-plan');
    await page.waitForSelector(`${shown} .plan-tools button:has-text("Build")`);
    await page.click(`${shown} .plan-tools button:text-is("Build")`);
    await page.waitForSelector('.build-window');
    const who = await page.locator('.build-window section:has-text("Who") li').allTextContents();
    await settled(page);
    await page.screenshot({ path: join(shots, '23-build.png') });
    await page.click('.build-window .primary');
    const begun = await until(page, async () => (await window.panelState()).session.state.building, null, { timeout: 30_000 }).catch(async () => ({ refused: await page.locator('.build-window .error').textContent().catch(() => '') }));
    said(who.length === 1 && /Claude/.test(who[0]) && begun.cards?.length === 3, `Build works with just these two: the agent is who builds, and the whole plan but its two epics is set going (${JSON.stringify({ who, begun })})`);
  } finally {
    await end();
  }
}
