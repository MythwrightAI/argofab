// Chat once the spec is approved (argofab-128), on a server of its own, the agent played through its own door: where the
// build stands in place of "nothing is built", with the way to the plan and Build; the field there as before approval,
// what is written from it sent and seen to be on its way until the agent answers; a question of the team's in its place
// and gone again; and after Build, the cards counted from the board.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const SHOWN = '.pane:not([hidden])';

export async function afterApproved({ said, shots }) {
  mkdirSync(shots, { recursive: true });
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A workspace to learn how GPUs work' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Big' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    await agent('objectives', { steps: [{ name: 'Purpose', learn: 'What it is for' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await agent('spec', { text: '# GPU Playground\n\n## What it is\n\nA place to see a kernel run.' });
    const item = (id, title, more = {}) => ({ id, title, kind: 'feature', priority: 'normal', labels: ['bench'], after: [], milestone: '', done: 'It is seen.', ...more });
    await agent('plan', { cards: [item('lanes', 'Memory lanes'), item('run', 'Run a kernel'), item('step', 'Step back', { after: ['run'] })], project: { name: 'gpu', title: 'GPU' } });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(url);
    await until(page, async () => ((await window.panelState()).making?.board?.cards.length ?? 0) === 3, null, { timeout: 60_000 });
    await post('/api/approve', { version: 1, prototype: null });
    await agent('wait?timeout=0');
    await page.waitForSelector('#seg-team');
    await page.click('#seg-interview');
    await page.waitForSelector('#seg-interview[aria-selected="true"]');
    // The stage as a person sees it: its heading and the line under it, its buttons, and the field in the window.
    const stage = () => page.evaluate((shown) => {
      const at = document.querySelector(`${shown} .slide.stage`);
      const field = document.querySelector(`${shown} .slides-foot .mg-composer-field`);
      const box = field?.getBoundingClientRect();
      return { title: at?.querySelector('.stage-title')?.textContent ?? null, sub: at?.querySelector('.stage-sub')?.textContent ?? null, buttons: [...(at?.querySelectorAll('.card-actions button') ?? [])].map((one) => one.textContent), field: Boolean(box && box.width > 200 && box.bottom <= innerHeight && document.elementFromPoint(box.left + 20, box.top + box.height / 2) === field) };
    }, SHOWN);
    const becomes = (title, sub) => until(page, ([shown, title, sub]) => document.querySelector(`${shown} .slide.stage .stage-title`)?.textContent === title && new RegExp(sub).test(document.querySelector(`${shown} .slide.stage .stage-sub`)?.textContent ?? ''), [SHOWN, title, sub], { timeout: 15_000 }).then(() => true, () => false);
    const before = await becomes('Approved.', '2 cards can start now');
    await settled(page);
    await page.screenshot({ path: join(shots, '24-after-approved.png') });
    const now = await stage();
    said(before && /Nothing starts until you press Build\./.test(now.sub) && now.buttons.join() === 'Build,Show the plan' && now.field, `approved, Chat says the plan is there and that Build starts it, with both and the field in sight (${JSON.stringify(now)})`);

    // Written there: on its way until the agent has answered, then where the build stands again.
    await page.keyboard.press('/');
    await page.waitForFunction(() => document.activeElement?.matches('.slides-foot .mg-composer-field'), null, { timeout: 5_000 }).catch(() => undefined);
    await page.keyboard.type('Can the lanes come first?');
    await page.keyboard.press('Enter');
    const sent = await until(page, (shown) => { const at = document.querySelector(`${shown} .slide.stage .wait-said`); return at && document.querySelector(`${shown} .slide.stage .past-said-words`)?.textContent.includes('Can the lanes come first?') ? at.textContent : null; }, SHOWN, { timeout: 10_000 }).catch(() => null);
    const heard = JSON.stringify(await agent('wait?timeout=5'));
    await agent('say', { text: 'They do now.' });
    void agent('wait?timeout=2').catch(() => undefined);
    const again = await becomes('Approved.', '2 cards can start now');
    said(/Claude/.test(sent ?? '') && /Can the lanes come first/.test(heard) && again, `what is written there reaches the agent, is seen to be with it, and once answered the stage says where the build stands again (${JSON.stringify({ sent, again })})`);

    // The agent asks about the team: its question in that place; answered and read, with nothing more said, it is back.
    await agent('step', { step: 'fleet' });
    await agent('ask', { question: 'Is it the two of us?', options: ['The two of us', 'More agents'] });
    await page.waitForSelector(`${SHOWN} .slide.stage .option:has-text("The two of us")`);
    await page.click(`${SHOWN} .slide.stage .option:has-text("The two of us")`);
    await page.keyboard.press('Enter');
    await until(page, async () => (await window.panelState()).session.state.questions[0]?.answer);
    await agent('wait?timeout=5');
    void agent('wait?timeout=20').catch(() => undefined);
    said(await becomes('Approved.', '2 cards can start now'), 'a question about the team takes its place, and once answered and read it is there again');

    // Build from here: its window first, then the count.
    await page.click(`${SHOWN} .slide.stage .card-actions button:has-text("Build")`);
    await page.waitForSelector('.build-window');
    await page.click('.build-window .primary');
    await until(page, async () => (await window.panelState()).session.state.building, null, { timeout: 30_000 });
    if (!(await page.locator('#seg-interview[aria-selected="true"]').count())) await page.click('#seg-interview');
    const built = await becomes('The build has started.', 'of its 3 cards is done yet|of 3 cards (is|are) done');
    await settled(page);
    await page.screenshot({ path: join(shots, '24-after-build.png') });
    const then = await stage();
    said(built && then.buttons.join() === 'Stop,Show the plan' && then.field, `after Build the cards are counted from the board, and Stop is where Build was (${JSON.stringify(then)})`);
    await page.click(`${SHOWN} .slide.stage .card-actions button:has-text("Show the plan")`);
    said(await page.waitForSelector('#seg-plan[aria-selected="true"]', { timeout: 5_000 }).then(() => true, () => false), 'Show the plan shows it');
  } finally {
    await end();
  }
}
