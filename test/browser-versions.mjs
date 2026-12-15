// The prototype's versions (argofab-26) and ▶ Run (argofab-44), called by test/browser.mjs once the prototype has come
// back as version 2: the head's menu lists every version, an earlier one is shown read only and marked, Latest returns;
// Run starts the version shown in moon glass's window (stood in for), and with none found opens a new tab in a browser,
// and in the panel's own window (stood in for, as browser-window.mjs does), which opens no tab, the prototype alone
// filling it, with Back.

import { chmodSync, copyFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { root, until, windowAt } from './rig.mjs';

export async function versionsAndAlone({ page, said, shown, data }) {
  const pick = `${shown} .spec-title .version-pick`;
  await page.waitForSelector(pick);
  // A quiet word button (argofab-30): "v2 · latest ▾" in the head's type, no ring and no box, pointed at, reached by the
  // keys or pressed; only its words lighten.
  const quiet = () => page.evaluate((at) => { const button = document.querySelector(at); const style = getComputedStyle(button); return { words: button.textContent.trim(), ring: style.outlineStyle === 'none' || parseFloat(style.outlineWidth) === 0 || /, 0\)$|^transparent$/.test(style.outlineColor) ? 'none' : style.outline, shadow: style.boxShadow, border: parseFloat(style.borderTopWidth), ground: style.backgroundColor, ink: style.color, visible: button.matches(':focus-visible') }; }, pick);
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
  const comment = (await page.locator(`${shown} .spec-actions button:has-text("Comment"):not([aria-disabled])`).count()) === 1;
  const first = await page.frameLocator(`${shown} iframe.prototype-frame`).locator('#changed').count();
  await page.click(`${shown} .spec-title .tag.older button:has-text("Latest")`);
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="2"]`);
  said(
    listed.length === 2 && listed[0] === 'Version 2 latest' && /^Version 1 /.test(listed[1]) && older === 1 && comment && first === 0 && (await page.locator(`${shown} .spec-title .tag.older`).count()) === 0,
    `the head lists every version, an earlier one is shown as it was, marked, with Comment still there, and Latest returns (${JSON.stringify({ listed, older, comment, first })})`,
  );

  await commentOnEarlier({ page, said, shown });
  await runs({ page, said, shown, data });
}

/**
 * A comment on an earlier version (argofab-48): made on version 1 with version 2 the latest, it keeps version 1, is
 * drawn there alone, and is listed on the latest, a press there showing version 1 with its thread open.
 */
async function commentOnEarlier({ page, said, shown }) {
  await page.click(`${shown} .spec-title .version-pick`);
  await page.click('.mg-menu .mg-menu-item:has-text("Version 1")');
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="1"]`);
  await page.click(`${shown} .spec-actions button:has-text("Comment")`);
  await page.waitForSelector(`${shown} .mg-pins.is-active`);
  const box = await page.locator(`${shown} .prototype .mg-pins-layer`).boundingBox();
  await page.mouse.click(box.x + 120, box.y + 90);
  await page.fill(`${shown} .mg-pin-dialog .mg-composer-field`, 'Keep the old toolbar');
  await page.keyboard.press('Enter');
  const id = await until(page, async () => (await window.panelState()).session.state.pins.find((one) => one.thread[0]?.text === 'Keep the old toolbar')?.id, null, { timeout: 10_000 });
  const kept = await page.evaluate(async (id) => (await window.panelState()).session.state.pins.find((one) => one.id === id)?.version, id);
  const onIt = await page.locator(`${shown} .mg-pin[data-pin="${id}"]`).count();
  await page.keyboard.press('Escape');
  await page.click(`${shown} .spec-title .tag.older button:has-text("Latest")`);
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="2"]`);
  const offLatest = await page.locator(`${shown} .mg-pin[data-pin="${id}"]`).count();
  const listed = (await page.locator(`${shown} .spec-actions .earlier-pins`).textContent().catch(() => '')).trim();
  said(kept === 1 && onIt === 1 && offLatest === 0 && listed === '1 comment on earlier versions ▾', `Comment on version 1 with version 2 the latest: the pin keeps version 1, is drawn there alone, and the latest says it is there (${JSON.stringify({ kept, onIt, offLatest, listed })})`);
  await page.click(`${shown} .spec-actions .earlier-pins`);
  await page.click(`.mg-menu .mg-menu-item:has-text("Pin")`);
  const back = await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="1"]`, { timeout: 5_000 }).then(() => true, () => false);
  const open = await page.waitForSelector(`${shown} .mg-pin.is-open[data-pin="${id}"]`, { timeout: 5_000 }).then(() => true, () => false);
  said(back && open, `pressed there, it shows version 1 with the comment's thread open (${JSON.stringify({ back, open })})`);
  await page.keyboard.press('Escape');
  await page.click(`${shown} .spec-title .tag.older button:has-text("Latest")`);
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="2"]`);
}

/**
 * ▶ Run (argofab-44, decision 0043), with moon glass's window stood in (rig.mjs's windowAt): the version shown started
 * as an application of its own, R the same; with no window found, said, and the prototype opened in a tab as Open alone
 * did, and in the panel's own window over the whole window, with Back.
 */
async function runs({ page, said, shown, data }) {
  const scratch = dirname(data);
  const log = join(scratch, 'window.jsonl');
  const started = async (count) => {
    for (let wait = 0; wait < 100 && (!existsSync(log) || readFileSync(log, 'utf8').trim().split('\n').length < count); wait += 1) await page.waitForTimeout(100);
    return existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : [];
  };
  const before = (await started(0)).length;
  const button = `${shown} .spec-actions button.run-button`;
  const looks = await page.evaluate((at) => ({ words: document.querySelector(at)?.textContent.trim(), icon: Boolean(document.querySelector(`${at} svg.run-icon`)) }), button);
  await page.click(button);
  const [first] = (await started(before + 1)).slice(before);
  await page.waitForSelector(`${shown} .run-told:not([hidden])`);
  const told = await page.textContent(`${shown} .run-told`);
  said(
    looks.words === 'Run' && looks.icon && first?.status === 200 && /, prototype v2$/.test(first.title) && first.named === first.title && /frame-src 'self'/.test(first.policy) && first.inside?.status === 200 && /sandbox allow-scripts/.test(first.inside.policy) && /-v2$/.test(first.id) && /^Version 2 runs in a window of its own\. It is saved in .*-v2\.$/.test(told),
    `▶ Run starts the version shown in a window of its own, named after the project, shown its page held as a prototype is, and says where it is saved (${JSON.stringify({ looks, first, told })})`,
  );

  // R runs the version shown: version 1, chosen in the head.
  await page.click(`${shown} .spec-title .version-pick`);
  await page.click('.mg-menu .mg-menu-item:has-text("Version 1")');
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="1"]`);
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  await page.keyboard.press('r');
  const [keyed] = (await started(before + 2)).slice(before + 1);
  said(keyed?.status === 200 && /-v1$/.test(keyed.id) && /, prototype v1$/.test(keyed.title), `R runs the version shown, an earlier one too (${keyed?.id})`);
  await page.click(`${shown} .spec-title .tag.older button:has-text("Latest")`);
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="2"]`);

  // No window found: said, and the prototype opened in a new tab, the version shown.
  rmSync(windowAt(scratch), { force: true });
  try {
    const [tab] = await Promise.all([page.context().waitForEvent('page', { timeout: 10_000 }).catch(() => null), page.click(button)]);
    const opened = tab ? tab.url() : '';
    await tab?.close();
    await page.waitForFunction((at) => /^No window to run it in was found/.test(document.querySelector(at)?.textContent ?? ''), `${shown} .run-told`, { timeout: 5_000 }).catch(() => undefined);
    const missing = await page.textContent(`${shown} .run-told`);
    said(/\/prototype\/[0-9-a-f]+\/2\?by=[A-Za-z0-9_-]+$/.test(opened) && /^No window to run it in was found \(.*\)\. It is saved in .*-v2; it opens here meanwhile\.$/.test(missing), `with no window to run it in, Run says so and where it is saved, and opens the prototype in a new tab (${opened}; ${missing})`);

    // In the panel's own window, stood in for: no tab, but the prototype alone over the whole window; Back returns.
    await page.evaluate(() => {
      window.moonglassDesktop = { frame: 'page', platform: 'linux', id: 'check', version: '0', safe: { top: 0, left: 0, right: 0 }, state: {} };
      window.ipc = { postMessage() {} };
    });
    await page.click(button);
    const alone = await page.waitForSelector('.prototype-alone iframe.prototype-alone-frame', { timeout: 5_000 }).then(() => true, () => false);
    const whole = alone && (await page.evaluate(() => { const box = document.querySelector('.prototype-alone').getBoundingClientRect(); return box.width === innerWidth && box.height === innerHeight; }));
    await page.click('.prototype-alone button:has-text("Back")').catch(() => {});
    const back = (await page.locator('.prototype-alone').count()) === 0;
    await page.evaluate(() => {
      delete window.moonglassDesktop;
      delete window.ipc;
    });
    said(alone && whole && back, `in the panel's own window with no window to run it in, the prototype alone fills the window, and Back returns (${JSON.stringify({ alone, whole, back })})`);
  } finally {
    copyFileSync(join(root, 'test', 'standin-window.mjs'), windowAt(scratch));
    chmodSync(windowAt(scratch), 0o755);
  }
}
