// The panel in moonglass-window (`serve --window`, moon glass's decision 0049), with the window stood in for as moon
// glass's own test/desktop.mjs stands it in: what the window puts in the page before its script, a channel that keeps
// what the page asks, and the event that says what changed. In a browser nothing of the window's is drawn; in the
// window the header claims the window's top, the three buttons end it at the top right corner, its empty parts move
// the window and its buttons do not.

import { settled } from './rig.mjs';
import { clearOfTop } from './browser-column.mjs';

/** What the window would put in a page before its own script. */
export const windowSays = () => {
  window.asked = [];
  window.ipc = { postMessage: (message) => window.asked.push(JSON.parse(message).window) };
  Object.defineProperty(window, 'moonglassDesktop', {
    value: { frame: 'system', platform: 'windows', id: 'argofab', version: '0.1.0', safe: { top: 0, left: 0, right: 0 }, state: { maximized: false, fullscreen: false, focused: true } },
    writable: false,
  });
};
const asked = (page) => page.evaluate(() => window.asked.splice(0));
const drawn = (page) =>
  page.evaluate(() => ({
    root: document.documentElement.hasAttribute('data-desktop-chrome'),
    slot: document.querySelectorAll('.bar .mg-window-slot').length,
    strip: document.querySelectorAll('.window-top[data-drag-region]').length,
    buttons: [...document.querySelectorAll('.bar .mg-window-button')].map((one) => ({ label: one.getAttribute('aria-label'), box: one.getBoundingClientRect().toJSON() })),
  }));

export async function inWindow({ browser, url, said }) {
  const plain = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  try {
    await plain.goto(url);
    await plain.waitForSelector('.front-line');
    const seen = await drawn(plain);
    said(!seen.root && seen.slot === 0 && seen.strip === 0 && seen.buttons.length === 0, `in a browser nothing of the window's is drawn (${JSON.stringify(seen)})`);
  } finally {
    await plain.close();
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  try {
    await page.addInitScript(windowSays);
    await page.goto(url);
    await page.waitForSelector('.front-line');
    await settled(page);
    const first = await asked(page);
    said(first.some((one) => one?.chrome === true) && first.includes('state'), `in the window the header claims the window's top and asks how the window is (${JSON.stringify(first)})`);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('moonglass-desktop', { detail: { frame: 'page', maximized: false, fullscreen: false, focused: true, safe: { top: 0, left: 0, right: 0 } } })));
    await settled(page);
    const now = await drawn(page);
    const close = now.buttons.at(-1)?.box;
    said(now.root && now.strip === 1 && now.buttons.map((one) => one.label).join() === 'Minimise,Maximise,Close' && close && Math.abs(close.right - 1440) < 0.5 && Math.abs(close.top) < 0.5, `given the top, the three buttons end the header flush with the top right corner (${now.buttons.map((one) => one.label).join(', ')}; close at ${close?.right}, ${close?.top})`);
    await clearOfTop(page, said, 'in the window, on the front screen');
    // An empty part of the header moves the window; the column's items and the buttons do not.
    await page.mouse.move(1000, 20);
    await page.mouse.down();
    await page.mouse.up();
    const fromEmpty = await asked(page);
    const help = await page.locator('.front-column .column-help').boundingBox();
    const top = await page.locator('.front-column .column-item').first().boundingBox();
    await page.mouse.click(top.x + top.width / 2, top.y + top.height / 2);
    const fromItem = await asked(page);
    await page.keyboard.press('Escape');
    await page.click('.bar .mg-window-button[aria-label="Minimise"]');
    const fromButton = await asked(page);
    said(fromEmpty.includes('drag') && !fromItem.includes('drag') && fromButton.includes('minimize') && !fromButton.includes('drag') && help !== null, `a press on the header's empty part moves the window (${JSON.stringify(fromEmpty)}); on the column's first item (${JSON.stringify(fromItem)}) or Minimise (${JSON.stringify(fromButton)}) it does not`);
  } finally {
    await page.close();
  }
}
