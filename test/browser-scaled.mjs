// A question's picture scaled whole into its box (argofab-41), called by browser.mjs on the look question with the
// stand-in's taller picture (other.html) shown: at 1920, 1440 and 1280 wide it is laid out at its natural size and
// scaled down to fit both ways, centred, its own scrolling off, so no scrollbar is drawn and nothing is cut; at under
// half its size it says so, with Open alone, which opens it whole in a tab, scrolling as a page does. One that fits
// (calm.html) fills the box as before.

import { join } from 'node:path';
import { settled } from './rig.mjs';

/** A little under how long the pointer rests before another picture is shown (look.toml's preview_after, 120 ms). */
const RESTED_MS = 100;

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
    // At a hand's pace: a pointer still for as long as look.toml's preview_after has rested, and rightly shows where it is.
    // So where this machine held a move back that long, the way is gone again from its beginning.
    let held = Infinity;
    for (let tries = 0; tries < 6 && held >= RESTED_MS; tries += 1) {
      if (tries) {
        await page.mouse.move(5, 5);
        await page.hover(`${stage} button.option >> nth=1`);
        await page.waitForFunction((stage) => document.querySelector(`${stage} .q-visual iframe:not([hidden])`)?.dataset.visual.endsWith('other.html'), stage, { timeout: 5_000 }).catch(() => undefined);
      }
      await page.evaluate(() => {
        window.moves = [];
        window.onmousemove = () => window.moves.push(performance.now());
      });
      for (let nth = 0; nth <= 30; nth += 1) {
        await page.mouse.move(from.x + ((to.x - from.x) * nth) / 30, from.y + ((to.y - from.y) * nth) / 30);
        crossed.add(await page.evaluate(() => document.querySelector('.option:hover .option-text')?.textContent ?? ''));
        await page.waitForTimeout(20);
      }
      held = await page.evaluate(() => {
        window.onmousemove = null;
        return Math.max(...window.moves.slice(1).map((at, nth) => at - window.moves[nth]));
      });
    }
    // The tall picture draws late. Its button moves when the panel fits the frame (argofab-141).
    const picture = `${stage} .q-visual iframe[data-visual$="other.html"]:not([hidden])[data-scaled]`;
    await page.locator(picture).waitFor({ timeout: 10_000 });
    const there = await page.evaluate((stage) => ({ said: document.querySelector(`${stage} .q-visual-said`)?.textContent, marked: [...document.querySelectorAll(`${stage} .option[data-shown] .option-text`)].map((one) => one.textContent), chosen: document.querySelectorAll(`${stage} .option[aria-checked="true"]`).length }), stage);
    const inside = page.frameLocator(picture).locator('button#press');
    // The same frame survives both widths. Require a fresh result from one real press at each (argofab-141).
    await inside.evaluate((button) => (button.textContent = 'Press'));
    await inside.click();
    await inside.filter({ hasText: /^Pressed$/ }).waitFor({ timeout: 5_000 });
    const pressed = await inside.textContent();
    said(
      pointed && crossed.has('Keep both as they are') && (await visible()).endsWith('other.html') && there.said === 'Change the light look' && JSON.stringify(there.marked) === JSON.stringify(['Change the light look']) && there.chosen === 0 && pressed === 'Pressed',
      `at ${width}x${height}, the second choice's picture stays as the pointer goes to it over the first choice and the gap, its name and mark with it and none chosen, and a control in it is pressed (${JSON.stringify({ pointed, crossed: [...crossed], held: Math.round(held), there, pressed })})`,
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

/** The picture uses the room there is (argofab-74): whole under a question of two lines, with the composer close under every
 *  slide since (argofab-91), so at 1255 by 870 no less than 230 px; whole over the chevrons, with the question's first line not faded; and large, over the page with its choices at hand,
 *  by V and by the button on it, the page in it going on as it was, and Esc back. */
export async function previewLarge({ page, said, shown, shots }) {
  const stage = `${shown} .slide.stage`;
  const was = page.viewportSize();
  const read = () =>
    page.evaluate((stage) => {
      const at = (selector) => document.querySelector(`${stage} ${selector}`).getBoundingClientRect();
      const pane = document.querySelector('.pane:not([hidden])');
      const slide = pane.querySelector('.slides-track > [data-place="here"]');
      const mask = getComputedStyle(slide).maskImage;
      const solid = mask === 'none' ? 0 : parseFloat(mask.match(/rgb\(0, 0, 0\) (?:calc\()?([\d.]+)px/)?.[1] ?? 'NaN');
      const choices = [...document.querySelectorAll(`${stage} .options .option`)].map((one) => one.getBoundingClientRect());
      return { box: [Math.round(at('.q-visual').width), Math.round(at('.q-visual').height)], foot: Math.round(slide.getBoundingClientRect().bottom - at('.q-visual').bottom), overflows: slide.scrollHeight > slide.clientHeight + 1, whole: !(solid > parseFloat(getComputedStyle(slide).paddingTop)), choices: Math.round(Math.max(...choices.map((one) => one.right)) - Math.min(...choices.map((one) => one.left))), large: Boolean(document.querySelector('.q-shows.is-large')) };
    }, stage);
  const sizes = {};
  for (const [width, height] of [[1255, 870], [1920, 1080], [1135, 656]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    await settled(page);
    sizes[`${width}x${height}`] = await read();
    await page.screenshot({ path: join(shots, `19-preview-${width}.png`) });
  }
  said(sizes['1255x870'].box[1] >= 230 && Object.values(sizes).every((one) => one.foot >= 0 && one.foot <= 16 && !one.overflows && one.whole), `the picture takes the room there is, whole over the chevrons, the question's first line not faded (${JSON.stringify(sizes)})`);
  await page.setViewportSize({ width: 1255, height: 870 });
  await settled(page);
  await page.focus(`${stage} button.option >> nth=1`);
  const press = page.frameLocator(`${stage} .q-visual iframe[data-visual$="other.html"]`).locator('button#press');
  await press.waitFor({ timeout: 10_000 }).catch(() => undefined);
  await press.evaluate((one) => (one.textContent = 'Kept'));
  const small = await read();
  await page.keyboard.press('v');
  await page.waitForSelector('.q-shows.is-large', { timeout: 5_000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  const large = await read();
  await page.screenshot({ path: join(shots, '19-preview-large.png') });
  // Its choices at hand: one is pressed there, and let go again.
  const second = page.locator('.q-shows.is-large button.option >> nth=1');
  const marks = [await second.getAttribute('aria-checked')];
  for (let press = 0; press < 2; press++) {
    await second.click();
    marks.push(await second.getAttribute('aria-checked'));
  }
  const chosen = marks[0] !== marks[1] && marks[0] === marks[2];
  const words = await press.textContent({ timeout: 5_000 }).catch(() => '');
  await page.keyboard.press('Escape');
  const back = await page.waitForSelector('.q-shows.is-large', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  await page.click(`${stage} .q-visual-large`);
  const byButton = await page.waitForSelector('.q-shows.is-large', { timeout: 5_000 }).then(() => true, () => false);
  await page.click('.q-shows.is-large .q-visual-large');
  await page.waitForSelector('.q-shows.is-large', { state: 'detached', timeout: 5_000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  const after = await read();
  said(
    large.large && large.box[1] > small.box[1] * 1.8 && large.box[0] > small.box[0] && chosen && words === 'Kept' && back && byButton && JSON.stringify(after.box) === JSON.stringify(small.box),
    `V and the button on it show the picture large with its choices at hand, the page in it as it was, and Esc or the button comes back (${JSON.stringify({ small: small.box, large: large.box, chosen, words, back, byButton, after: after.box })})`,
  );
  await page.setViewportSize(was);
  await settled(page);
}
