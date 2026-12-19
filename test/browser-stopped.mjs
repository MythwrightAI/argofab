// Stop and Start (argofab-101), on a server of its own whose engine is the stand-in: Build pressed, Stop in its place on
// Plan, Team and Chat with how the build stands; what is in hand cut, by the button and by the one key; Start again; and
// stopped by somebody else, shown as it comes and still so after a reload. The bar keeps its height as its words change,
// and nothing covers it in a narrower window.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const SHOWN = '.pane:not([hidden])';

export async function buildStopped({ said, shots }) {
  const { url, browser, post, end, data, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A level editor' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
    };
    await agent('wait?timeout=0');
    await agent('spec', { text: '# Tile Forge\n\n## What it is\n\nA level editor.' });
    await agent('plan', { cards: [{ id: 'crop', title: 'Crop' }, { id: 'save', title: 'Save', after: ['crop'] }], project: { name: 'tile-forge-for-two-players', title: 'Tile Forge for two players' } });
    await post('/api/approve', { version: 1, prototype: null });
    const engine = async (body) => {
      const at = readFileSync(join(data, 'engine', 'port'), 'utf8').trim();
      const key = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
      const response = await globalThis.fetch(`http://127.0.0.1:${at}/standin/work`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ project: 'tile-forge-for-two-players', ...body }) });
      if (!response.ok) throw new Error(await response.text());
    };
    const asked = () => JSON.parse(readFileSync(join(data, '..', 'mw.json'), 'utf8')).worked.filter((one) => one.to !== 'quiet');
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const alerts = [];
    page.on('dialog', (one) => (alerts.push(one.message()), void one.dismiss()));
    await page.goto(url);
    await page.waitForSelector('#seg-plan:not(.is-dim)');
    await until(page, async () => (await window.panelState()).work?.can && (await window.panelState()).making?.board?.cards.length === 2, null, { timeout: 30_000 });
    const view = async (id) => {
      await page.click(`#seg-${id}`);
      await page.waitForSelector(`#seg-${id}[aria-selected="true"]`);
      await settled(page);
    };
    // Beside the tools of Plan and of Team: its words, and the button.
    const beside = () => page.evaluate((shown) => ({ high: Math.round(document.querySelector(`${shown} .plan-bar`).getBoundingClientRect().height), title: Math.round(document.querySelector(`${shown} .plan-bar .spec-title .dim`)?.getBoundingClientRect().height ?? 0), words: document.querySelector(`${shown} .build-now`)?.textContent ?? null, button: [...document.querySelectorAll(`${shown} .plan-tools button`)].map((one) => one.textContent).filter((one) => /^(Build|Stop|Start)$/.test(one)).join() }), SHOWN);
    const becomes = (words, button) => until(page, ([shown, words, button]) => document.querySelector(`${shown} .build-now`)?.textContent === words && [...document.querySelectorAll(`${shown} .plan-tools button`)].some((one) => one.textContent === button), [SHOWN, words, button], { timeout: 10_000 }).then(() => true, () => false);

    await view('plan');
    const before = await beside();
    await page.click(`${SHOWN} .plan-tools button:text-is("Build")`);
    await page.waitForSelector('.build-window');
    await page.click('.build-window .primary');
    await until(page, async () => (await window.panelState()).session.state.building, null, { timeout: 30_000 });
    await page.waitForSelector('.build-window', { state: 'detached' });
    await view('plan');
    const idle = await becomes('Building, none at work', 'Stop');
    await engine({ cut: ['tile-forge-for-two-players-maker-1 is working on tile-forge-for-two-players-1'] });
    const working = await becomes('Building, 1 at work', 'Stop');
    await page.screenshot({ path: join(shots, '27-building.png') });
    const building = await beside();
    said(before.words === null && before.button === 'Build' && idle && working, `Build becomes Stop once it is pressed, with how many are at work beside it (${JSON.stringify({ before, idle, working, now: await beside() })})`);

    // Pressed, what is in hand is cut, in this project alone.
    await page.click(`${SHOWN} .plan-tools button:text-is("Stop")`);
    const stopped = await becomes('Stopped, 0 of 2 done', 'Start');
    await settled(page);
    await page.screenshot({ path: join(shots, '27-stopped.png') });
    const rest = await beside();
    const heading = await page.locator(`${SHOWN} .plan-bar .spec-title`).innerText();
    said(heading.includes('ready to resume') && !heading.includes('can start now'), 'a stopped plan describes readiness without saying work can start now');
    said(before.high === building.high && building.high === rest.high && [before, building, rest].every((one) => one.title > 0 && one.title < 24), `the bar is as high before Build, while it builds and stopped, its title on one line, so the plan under it stays where it is (${JSON.stringify([before, building, rest].map((one) => [one.high, one.title]))})`);
    await view('team');
    const team = await beside();
    said(stopped && team.words === 'Stopped, 0 of 2 done' && team.button === 'Start' && JSON.stringify(asked().at(-1)) === JSON.stringify({ to: 'stopped', how: 'terminate', project: 'tile-forge-for-two-players' }), `Stop cuts what is in hand of this project alone, and Plan and Team say how far it was, with Start (${JSON.stringify({ stopped, team, asked: asked().at(-1) })})`);

    // Chat's stage says so too, and starts it.
    await view('interview');
    const stage = () => page.evaluate((shown) => ({ title: document.querySelector(`${shown} .slide.stage .stage-title`)?.textContent, sub: document.querySelector(`${shown} .slide.stage .stage-sub`)?.textContent, buttons: [...document.querySelectorAll(`${shown} .slide.stage .card-actions button`)].map((one) => one.textContent).join() }), SHOWN);
    const chat = await stage();
    await page.screenshot({ path: join(shots, '27-stopped-chat.png') });
    await page.click(`${SHOWN} .slide.stage .card-actions button:text-is("Start")`);
    const going = await until(page, (shown) => document.querySelector(`${shown} .slide.stage .stage-title`)?.textContent === 'The build has started.' && [...document.querySelectorAll(`${shown} .slide.stage .card-actions button`)].some((one) => one.textContent === 'Stop'), SHOWN, { timeout: 10_000 }).then(() => true, () => false);
    said(chat.title === 'The build is stopped.' && /^None of its 2 cards is done yet\. Start goes on from where it was\.$/.test(chat.sub) && chat.buttons === 'Start,Show the plan' && going, `Chat says it is stopped and how far it was, and starts it (${JSON.stringify({ chat, going, now: await stage() })})`);

    // The one key, on the Plan: Stop, then Start.
    await view('plan');
    await page.keyboard.press('Alt+b');
    const byKey = await becomes('Stopped, 0 of 2 done', 'Start');
    await page.keyboard.press('Alt+b');
    const again = await becomes('Building, none at work', 'Stop');
    said(byKey && again && (await page.locator('.build-window').count()) === 0, `Alt+B stops it and starts it again, with no window first (${JSON.stringify({ byKey, again })})`);

    // Stopped by somebody else, as it comes; and after a reload.
    await engine({ hold: true });
    const heard = await becomes('Stopped, 0 of 2 done', 'Start');
    await page.reload();
    await page.waitForSelector('#seg-plan:not(.is-dim)');
    await view('plan');
    const kept = await becomes('Stopped, 0 of 2 done', 'Start');
    said(heard && kept && alerts.length === 0, `stopped by somebody else it says so as it comes, and stopped stays stopped after a reload (${JSON.stringify({ heard, kept, alerts })})`);

    // Its words and its button whole, with nothing over them, in narrower windows too.
    const covered = {};
    for (const width of [1440, 1100, 820]) {
      await page.setViewportSize({ width, height: 800 });
      await settled(page);
      const over = await page.evaluate((shown) => [document.querySelector(`${shown} .build-now`), [...document.querySelectorAll(`${shown} .plan-tools button`)].find((one) => one.textContent === 'Start')].filter((one) => {
        const box = one.getBoundingClientRect();
        const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return box.left < 0 || box.right > innerWidth || !(at && (one.contains(at) || at.contains(one)));
      }).map((one) => one.textContent), SHOWN);
      if (over.length) covered[width] = over;
      await page.screenshot({ path: join(shots, `27-stopped-${width}.png`) });
    }
    said(Object.keys(covered).length === 0, `how it stands and its button are whole at three widths, with nothing over them (${JSON.stringify(covered)})`);
  } finally {
    await end();
  }
}
