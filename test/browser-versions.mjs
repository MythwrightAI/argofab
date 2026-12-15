// The prototype's versions and Open alone (argofab-26), called by test/browser.mjs once the prototype has come back as
// version 2: the head's menu lists every version, an earlier one is shown read only and marked, Latest returns; Open
// alone opens a new tab in a browser, and in the panel's own window (stood in for, as browser-window.mjs does), which
// opens no tab, the prototype alone filling it, with Back.

import { join } from 'node:path';
import { root } from './rig.mjs';

export async function versionsAndAlone({ page, said, shown }) {
  const pick = `${shown} .spec-title .version-pick`;
  await page.waitForSelector(pick);
  // A quiet word button (argofab-30): "v2 · latest ▾" in the head's type, no ring and no box, pointed at, reached by the
  // keys or pressed; only its words lighten.
  const quiet = () => page.evaluate((at) => { const button = document.querySelector(at); const style = getComputedStyle(button); return { words: button.textContent.trim(), ring: style.outlineStyle === 'none' || parseFloat(style.outlineWidth) === 0 ? 'none' : style.outline, shadow: style.boxShadow, border: parseFloat(style.borderTopWidth), ground: style.backgroundColor, ink: style.color, visible: button.matches(':focus-visible') }; }, pick);
  const resting = await quiet();
  await page.click(pick);
  const pressed = await quiet();
  const menu = await page.waitForSelector('.mg-menu[role="menu"]', { timeout: 5_000 }).then(() => true, () => false);
  const lines = await page.evaluate(() => [...document.querySelectorAll('.mg-menu .mg-menu-item')].map((one) => ({ label: one.querySelector('.mg-menu-label')?.textContent, said: one.querySelector('.mg-menu-said')?.textContent ?? '', checked: one.getAttribute('aria-checked'), faint: getComputedStyle(one.querySelector('.mg-menu-said') ?? one).color !== getComputedStyle(one.querySelector('.mg-menu-label')).color })));
  // A shot of the head with the menu open under it, to look at (target/shots/versions-menu.png).
  const head = await page.evaluate((at) => { const one = document.querySelector(at).closest('.spec-bar').getBoundingClientRect(); const list = document.querySelector('.mg-menu').getBoundingClientRect(); return { x: Math.max(0, one.left), y: Math.max(0, one.top - 8), width: Math.min(innerWidth - one.left, 720), height: list.bottom - one.top + 24 }; }, pick);
  await page.waitForSelector('.mg-menu-layer[data-presence="shown"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(root, 'target', 'shots', 'versions-menu.png'), clip: head });
  // Solid over the frame, not glass the prototype shows through.
  const ground = await page.evaluate(() => { const [r, g, b, a = 1] = getComputedStyle(document.querySelector('.mg-menu')).backgroundColor.match(/[\d.]+/g).map(Number); return { light: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, solid: a === 1 }; });
  await page.keyboard.press('Escape');
  const shut = await page.waitForSelector('.mg-menu', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  // By the keys: back on the button, its ring still none; Enter opens it, ↓ and Enter choose version 1.
  await page.focus(pick);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const reached = await quiet();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-menu .mg-menu-item');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const listed = lines.map((one) => `${one.label}${one.said ? ` ${one.said}` : ''}`);
  const none = (one) => one.ring === 'none' && (one.shadow === 'none' || one.shadow === '') && one.border === 0 && /rgba\(0, 0, 0, 0\)|transparent/.test(one.ground);
  said(
    resting.words === 'v2 · latest ▾' && none(resting) && none(pressed) && none(reached) && reached.visible && reached.ink !== resting.ink,
    `the head says "v2 · latest ▾" as a quiet word button: no ring and no box at rest, pressed or reached by the keys, where only its words lighten (${JSON.stringify({ resting, pressed, reached })})`,
  );
  said(
    menu && shut && lines.length === 2 && lines[0].label === 'Version 2' && lines[0].said === 'latest' && lines[0].checked === 'true' && lines[1].label === 'Version 1' && lines[1].said.length > 0 && lines[1].checked === 'false' && lines.every((one) => one.faint) && ground.light < 0.2 && ground.solid,
    `pressed, it opens moon glass's menu, dark and solid as the panel (${ground.light.toFixed(2)}${ground.solid ? '' : ', see-through'}): each line a version with "latest" or when faint at its end, the one shown checked, and Esc shuts it (${JSON.stringify({ lines, shut })})`,
  );
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="1"]`);
  const older = await page.locator(`${shown} .spec-title .tag.older`).count();
  const noComment = (await page.locator(`${shown} .spec-actions button:has-text("Comment")`).count()) === 0;
  const first = await page.frameLocator(`${shown} iframe.prototype-frame`).locator('#changed').count();
  await page.click(`${shown} .spec-title .tag.older button:has-text("Latest")`);
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="2"]`);
  said(
    listed.length === 2 && listed[0] === 'Version 2 latest' && /^Version 1 /.test(listed[1]) && older === 1 && noComment && first === 0 && (await page.locator(`${shown} .spec-title .tag.older`).count()) === 0,
    `the head lists every version, an earlier one is shown as it was, marked and read only, and Latest returns (${JSON.stringify({ listed, older, noComment, first })})`,
  );

  // In a browser: a new tab, the version shown.
  const [tab] = await Promise.all([page.context().waitForEvent('page', { timeout: 10_000 }).catch(() => null), page.click(`${shown} button:has-text("Open alone")`)]);
  const opened = tab ? tab.url() : '';
  await tab?.close();
  said(/\/prototype\/[0-9-a-f]+\/2\?by=[A-Za-z0-9_-]+$/.test(opened), `in a browser, Open alone opens the prototype in a new tab (${opened})`);

  // In the panel's own window, stood in for: no tab, but the prototype alone over the whole window; Back returns.
  await page.evaluate(() => {
    window.moonglassDesktop = { frame: 'page', platform: 'linux', id: 'check', version: '0', safe: { top: 0, left: 0, right: 0 }, state: {} };
    window.ipc = { postMessage() {} };
  });
  await page.click(`${shown} button:has-text("Open alone")`);
  const alone = await page.waitForSelector('.prototype-alone iframe.prototype-alone-frame', { timeout: 5_000 }).then(() => true, () => false);
  const whole = alone && (await page.evaluate(() => { const box = document.querySelector('.prototype-alone').getBoundingClientRect(); return box.width === innerWidth && box.height === innerHeight; }));
  await page.click('.prototype-alone button:has-text("Back")').catch(() => {});
  const back = (await page.locator('.prototype-alone').count()) === 0;
  await page.evaluate(() => {
    delete window.moonglassDesktop;
    delete window.ipc;
  });
  said(alone && whole && back, `in the panel's own window, Open alone shows the prototype alone over the whole window, and Back returns (${JSON.stringify({ alone, whole, back })})`);
}
