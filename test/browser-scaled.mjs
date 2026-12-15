// A question's picture scaled whole into its box (argofab-41), called by browser.mjs on the look question with the
// stand-in's taller picture (other.html) shown: at 1920, 1440 and 1280 wide it is laid out at its natural size and
// scaled down to fit both ways, centred, its own scrolling off, so no scrollbar is drawn and nothing is cut; at under
// half its size it says so, with Open alone, which opens it whole in a tab, scrolling as a page does. One that fits
// (calm.html) fills the box as before.

import { settled } from './rig.mjs';

export async function scaledWhole({ page, said, shown }) {
  const stage = `${shown} .slide.stage`;
  const read = () =>
    page.evaluate((stage) => {
      const box = document.querySelector(`${stage} .q-visual`).getBoundingClientRect();
      const frame = [...document.querySelectorAll(`${stage} .q-visual iframe`)].find((one) => !one.hidden && getComputedStyle(one).visibility !== 'hidden');
      const at = frame?.getBoundingClientRect();
      return {
        visual: frame?.dataset.visual ?? '',
        scaled: Number(frame?.dataset.scaled ?? 1),
        inside: Boolean(at) && at.left >= box.left - 1 && at.top >= box.top - 1 && at.right <= box.right + 1 && at.bottom <= box.bottom + 1,
        centred: Boolean(at) && Math.abs(at.left - box.left - (box.right - at.right)) <= 2 && Math.abs(at.top - box.top - (box.bottom - at.bottom)) <= 2,
        small: document.querySelector(`${stage} .q-visual-small`)?.textContent ?? '',
      };
    }, stage);
  const overflow = () => page.frameLocator(`${stage} .q-visual iframe[data-visual$="other.html"]`).locator('html').evaluate((html) => getComputedStyle(html).overflow);
  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    await page.focus(`${stage} button.option >> nth=1`);
    await page.waitForFunction((stage) => document.querySelector(`${stage} .q-visual iframe[data-visual$="other.html"]`)?.dataset.scaled, stage, { timeout: 10_000 }).catch(() => undefined);
    const tall = await read();
    const hidden = await overflow();
    said(tall.visual.endsWith('other.html') && tall.scaled > 0 && tall.scaled < 1 && tall.inside && tall.centred && hidden === 'hidden', `at ${width}x${height}, a picture taller than its box is scaled whole into it, centred, with no scrollbar (${JSON.stringify({ ...tall, hidden })})`);
    await page.focus(`${stage} button.option >> nth=0`);
    const fits = await read();
    said(fits.visual.endsWith('calm.html') && fits.scaled === 1 && fits.inside, `and one that fits fills the box as before (${JSON.stringify(fits)})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settled(page);
  await page.focus(`${stage} button.option >> nth=1`);
  const tall = await read();
  if (tall.scaled < 0.5) {
    const [tab] = await Promise.all([page.context().waitForEvent('page', { timeout: 10_000 }).catch(() => null), page.click(`${stage} .q-visual-small button`)]);
    const opened = tab ? tab.url() : '';
    await tab?.close();
    said(/^At \d+% of its size/.test(tall.small) && /\/visual\/.+other\.html\?by=.+&whole=1$/.test(opened), `under half its size it says so, and Open alone opens it whole in a tab (${tall.small}; ${opened})`);
  } else said(tall.small === '', `at ${Math.round(tall.scaled * 100)}% of its size, nothing more is said`);
}

/** The picture beside the choices is the one last looked at (argofab-72): pointed at, the second's is shown; on the way
 *  to it the pointer crosses the first choice and the gap and it stays, its name and the mark on its choice with it; a
 *  control in it is pressed; and choosing another later does not pull it back while one is looked at. At two widths. */
export async function previewStays({ page, said, shown, visible }) {
  const stage = `${shown} .slide.stage`;
  const was = page.viewportSize();
  for (const [width, height] of [[1920, 1080], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    await page.mouse.move(5, 5);
    await page.hover(`${stage} button.option >> nth=1`);
    const pointed = await page.waitForFunction((stage) => document.querySelector(`${stage} .q-visual iframe:not([hidden])`)?.dataset.visual.endsWith('other.html'), stage, { timeout: 5_000 }).then(() => true, () => false);
    const box = async (selector) => page.locator(`${stage} ${selector}`).first().boundingBox();
    const [second, first, preview] = [await box('button.option >> nth=1'), await box('button.option >> nth=0'), await box('.q-visual')];
    // From the second choice's far end, up over the first and left into the picture, at a hand's pace.
    const from = { x: second.x + second.width - 8, y: second.y + 4 };
    const to = { x: preview.x + preview.width - 60, y: first.y + first.height / 2 - 6 };
    const crossed = new Set();
    for (let nth = 0; nth <= 30; nth += 1) {
      await page.mouse.move(from.x + ((to.x - from.x) * nth) / 30, from.y + ((to.y - from.y) * nth) / 30);
      crossed.add(await page.evaluate(() => document.querySelector('.option:hover .option-text')?.textContent ?? ''));
      await page.waitForTimeout(20);
    }
    await page.waitForTimeout(300);
    const there = await page.evaluate((stage) => ({ said: document.querySelector(`${stage} .q-visual-said`)?.textContent, marked: [...document.querySelectorAll(`${stage} .option[data-shown] .option-text`)].map((one) => one.textContent), chosen: document.querySelectorAll(`${stage} .option[aria-checked="true"]`).length }), stage);
    const inside = page.frameLocator(`${stage} .q-visual iframe[data-visual$="other.html"]`).locator('button#press');
    await inside.click({ timeout: 5_000 }).catch(() => undefined);
    const pressed = await inside.textContent().catch(() => '');
    said(
      pointed && crossed.has('Keep both as they are') && (await visible()).endsWith('other.html') && there.said === 'Change the light look' && JSON.stringify(there.marked) === JSON.stringify(['Change the light look']) && there.chosen === 0 && pressed === 'Pressed',
      `at ${width}x${height}, the second choice's picture stays as the pointer goes to it over the first choice and the gap, its name and mark with it and none chosen, and a control in it is pressed (${JSON.stringify({ pointed, crossed: [...crossed], there, pressed })})`,
    );
  }
  // Chosen while another is looked at, a choice does not pull its picture back.
  await page.focus(`${stage} button.option >> nth=1`);
  await page.evaluate((stage) => document.querySelector(`${stage} button.option`).click(), stage);
  const kept = await visible();
  await page.evaluate((stage) => document.querySelector(`${stage} button.option`).click(), stage);
  said(kept.endsWith('other.html'), `a choice chosen does not pull the picture back while another is looked at (${kept})`);
  await page.mouse.move(5, 5);
  await page.setViewportSize(was);
  await settled(page);
}
