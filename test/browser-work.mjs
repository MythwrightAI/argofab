// Background work at the window's foot (argofab-69), on a server of its own whose engine is the stand-in: no mark while
// nothing runs; there as an agent sets to work, in plain words, over nothing that is pressed in any view at four widths;
// each choice by the mouse and by the keys; what another stopped shown here; opened by its key where nothing runs; Quiet
// asked for as the person uses the panel; and none of it on a Mythwright that cannot turn work down, where About says why.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const MARK = '.work-foot .mg-background-mark';
const PANEL = '.mg-popup.mg-background';

export async function workAtTheFoot({ said, shots }) {
  const { url, browser, post, end, data, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A level editor' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: 'POST', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
    };
    await agent('spec', { text: '# Tile Forge\n\n## What it is\n\nA level editor.' });
    await agent('prototype', { html: '<!doctype html><title>P</title><button id="crop">Crop</button>' });
    await agent('plan', { cards: [{ id: 'crop', title: 'Crop' }, { id: 'save', title: 'Save', after: ['crop'] }], project: { name: 'tile-forge', title: 'Tile Forge' } });
    await post('/api/approve', { version: 1, prototype: 1 });
    await agent('team', { members: [{ name: 'me', interviewer: true, does: 'discuss' }, { name: 'maker', does: 'work', program: 'claude', model: 'Opus', count: 1 }] });
    const engine = async (body) => {
      const at = readFileSync(join(data, 'engine', 'port'), 'utf8').trim();
      const key = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
      const response = await globalThis.fetch(`http://127.0.0.1:${at}/standin/work`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ project: 'tile-forge', ...body }) });
      if (!response.ok) throw new Error(await response.text());
    };
    const asked = () => JSON.parse(readFileSync(join(data, '..', 'mw.json'), 'utf8')).worked;
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const alerts = [];
    page.on('dialog', (one) => (alerts.push(one.message()), void one.dismiss()));
    await page.goto(url);
    await page.waitForSelector('#seg-plan:not(.is-dim)');
    await until(page, async () => (await window.panelState()).work?.can);
    await settled(page);
    const none = await page.locator(MARK).count();
    await engine({ cut: ['tile-forge-maker-1 is working on tile-forge-1', 'tile-forge-looker-1 is working'] });
    await page.waitForSelector(MARK, { timeout: 10_000 });
    const words = await page.locator(MARK).textContent();
    said(none === 0 && words === 'Two agents working', `no mark while nothing runs, and one in plain words as agents set to work (${JSON.stringify({ none, words })})`);

    // Over nothing that is pressed, in every view.
    const covers = {};
    for (const width of [1920, 1280, 980, 420]) {
      await page.setViewportSize({ width, height: width === 420 ? 860 : 800 });
      for (const id of await page.evaluate(() => [...document.querySelectorAll('.session-head .segment:not(.is-dim)')].map((one) => one.id))) {
        await page.click(`#${id}`);
        await settled(page);
        const over = await page.evaluate((mark) => {
          const foot = document.querySelector(mark);
          const box = foot.getBoundingClientRect();
          const hit = [...document.querySelectorAll('button, a, input, textarea, select, [role="button"], [tabindex="0"], iframe.prototype-frame')]
            .filter((one) => !one.closest('.work-foot') && !one.closest('[inert], [hidden]') && one.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
            .filter((one) => {
              const at = one.getBoundingClientRect();
              return at.width && at.left < box.right && at.right > box.left && at.top < box.bottom && at.bottom > box.top;
            })
            // A whole map or page that takes the keyboard goes under it; what stands on it is found by itself.
            .filter((one) => one.getBoundingClientRect().height < 120 || one.matches('iframe'))
            .map((one) => one.className || one.tagName);
          const inside = box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
          return [...hit, ...(inside ? [] : ['out of the window'])];
        }, MARK);
        if (over.length) covers[`${width} ${id}`] = over;
        if (width !== 1280) await page.screenshot({ path: join(shots, `26-work-${width}-${id.replace('seg-', '')}.png`) });
      }
    }
    said(Object.keys(covers).length === 0, `the mark is over nothing that is pressed, in every view at four widths (${JSON.stringify(covers)})`);

    // By the mouse: Paused lets what is at work finish.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.click(MARK);
    await page.waitForSelector(PANEL);
    await settled(page);
    await page.screenshot({ path: join(shots, '26-work.png') });
    const choices = await page.locator(`${PANEL} .mg-background-choice .mg-background-name`).allTextContents();
    const first = await page.locator(`${PANEL} input:checked`).getAttribute('data-choice');
    const all = await page.locator(PANEL).textContent();
    said(choices.join() === 'On,Quiet while I work,Paused' && first === 'quiet' && !/workflow|pipeline|devops|factory|blueprint/i.test(all), `pressed, it says what runs and the three choices, Quiet while I work to begin with, in no word of Mythwright's (${JSON.stringify({ choices, first })})`);
    await page.click(`${PANEL} [data-choice="paused"]`);
    await until(page, async () => (await window.panelState()).work.choice === 'paused');
    const finishing = await page.waitForFunction((at) => document.querySelector(at)?.textContent.includes('What was begun is being finished'), PANEL, { timeout: 5_000 }).then(() => true, () => false);
    const stop = asked().at(-1);
    await page.keyboard.press('Escape');
    await page.waitForFunction((at) => document.querySelector(at)?.textContent === 'Background work paused', MARK);
    said(finishing && JSON.stringify(stop) === JSON.stringify({ to: 'stopped', how: 'safe', all: true }), `Paused begins nothing new and lets what was begun finish, and the mark says it is paused (${JSON.stringify({ finishing, stop })})`);

    // By the keys, where nothing runs.
    await engine({ cut: [] });
    await page.keyboard.press('Alt+Shift+P');
    await page.waitForFunction(() => document.activeElement?.matches('input[data-choice="paused"]'), null, { timeout: 5_000 }).catch(() => undefined);
    const at = await page.evaluate(() => document.activeElement?.getAttribute('data-choice'));
    await page.keyboard.press('ArrowUp');
    await until(page, async () => (await window.panelState()).work.choice === 'quiet');
    await page.keyboard.press('ArrowUp');
    await until(page, async () => (await window.panelState()).work.choice === 'on');
    await page.keyboard.press('Escape');
    const gone = await page.waitForSelector(MARK, { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
    await page.keyboard.press('Alt+Shift+P');
    const called = await page.waitForFunction(() => document.activeElement?.matches('input[data-choice="on"]'), null, { timeout: 5_000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    const left = await page.waitForSelector(MARK, { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
    said(at === 'paused' && gone && called && left, `its key opens it on the choice as it stands, the arrows choose, and with nothing running the mark goes as it is closed (${JSON.stringify({ at, gone, called, left })})`);

    // Stopped by another, shown as it comes; and it is the same after a reload.
    await engine({ hold: true });
    const heard = await page.waitForFunction((at) => document.querySelector(at)?.textContent === 'Background work paused', MARK, { timeout: 10_000 }).then(() => true, () => false);
    await page.reload();
    const kept = await page.waitForFunction((at) => document.querySelector(at)?.textContent === 'Background work paused', MARK, { timeout: 10_000 }).then(() => true, () => false);
    said(heard && kept, `work stopped by another is shown as it comes, and after a reload (${JSON.stringify({ heard, kept })})`);

    // Quiet: asked for again as the panel is used.
    await post('/api/work', { choice: 'on' });
    await post('/api/work', { choice: 'quiet' });
    const before = asked().filter((one) => one.to === 'quiet').length;
    said(before > 0 && alerts.length === 0, `Quiet while I work is asked of Mythwright, and nothing was refused on the way (${JSON.stringify({ before, alerts })})`);
  } finally {
    await end();
  }
}

/** A Mythwright from before it could turn work down: no mark, no key, no line in the palette, and About says why. */
export async function workNotThere({ said }) {
  const was = process.env.STANDIN_ENGINE_WORK;
  process.env.STANDIN_ENGINE_WORK = 'none';
  const { url, browser, post, end } = await rig().finally(() => (was === undefined ? delete process.env.STANDIN_ENGINE_WORK : (process.env.STANDIN_ENGINE_WORK = was)));
  try {
    await post('/api/begin', { text: 'A level editor' });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(url);
    await until(page, async () => (await window.panelState()).work);
    await page.keyboard.press('Alt+Shift+P');
    await settled(page);
    const mark = (await page.locator(MARK).count()) + (await page.locator(PANEL).count());
    await page.keyboard.press('?');
    await page.waitForSelector('.keys-sheet, .sheet, [role="dialog"]');
    const listed = await page.evaluate(() => document.body.textContent.includes('Background work: on, quiet'));
    await page.keyboard.press('Escape');
    await page.keyboard.press('F1');
    await page.getByText('About', { exact: true }).first().click();
    const why = await page.waitForSelector('.help-work', { timeout: 5_000 }).then((one) => one.textContent(), () => '');
    said(mark === 0 && !listed && /needs a newer Mythwright than this one/.test(why), `a Mythwright that cannot turn work down has no mark, no key and no line for one, and About says why (${JSON.stringify({ mark, listed, why })})`);
  } finally {
    await end();
  }
}
