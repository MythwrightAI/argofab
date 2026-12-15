// look.toml taken up by an open page with no reload (the owner, 2026-12-13): a value set in the data folder's file
// moves what it says at once, and one that is not a value keeps the last good, Help and settings saying why.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { settled } from './rig.mjs';

/** The slides' first line and the ‹'s distance from the field, as the page lays them out now. */
const measured = (page) =>
  page.evaluate(() => {
    const pane = document.querySelector('.pane:not([hidden])');
    const upper = pane.querySelector('.slides-track > .mg-stage-slide[data-place="here"]');
    const before = pane.querySelector('.mg-stage-nav.is-before:not(:disabled)').getBoundingClientRect();
    const field = pane.querySelector('.slides-field').getBoundingClientRect();
    return {
      line: Math.round(upper.getBoundingClientRect().top + parseFloat(getComputedStyle(upper).paddingTop)),
      gap: Math.round(field.left - before.right),
    };
  });

export async function lookLive({ browser, url, data, said }) {
  const file = join(data, 'look.toml');
  const was = readFileSync(file, 'utf8');
  const page = await browser.newPage({ viewport: { width: 1593, height: 825 } });
  try {
    await page.goto(url);
    await page.waitForSelector('.pane:not([hidden]) .mg-stage-nav.is-before:not(:disabled)');
    await settled(page);
    await page.evaluate(() => (window.__notReloaded = true));
    const before = await measured(page);
    writeFileSync(file, 'first_line_gap = 200\nchevron_gap = 40\n');
    const moved = await page.waitForFunction((before) => {
      const pane = document.querySelector('.pane:not([hidden])');
      const upper = pane.querySelector('.slides-track > .mg-stage-slide[data-place="here"]');
      return upper.getBoundingClientRect().top + parseFloat(getComputedStyle(upper).paddingTop) > before.line + 50;
    }, before, { timeout: 5_000 }).then(() => true, () => false);
    await settled(page);
    const after = await measured(page);
    said(moved && after.line === 37 + 200 && after.gap === 40 && (await page.evaluate(() => window.__notReloaded === true)), `look.toml changed, the open page moves its first line (${before.line} → ${after.line}) and its chevrons (${before.gap} → ${after.gap} px from the field) with no reload`);
    // The room between the views' tabs (argofab-84): 8 px, as the file says it, and less in a narrow window; the pill
    // centred on the window whatever it is.
    const tabs = () => page.evaluate(() => {
      const all = [...document.querySelectorAll('.session-head .segment')].map((one) => one.getBoundingClientRect());
      const pill = document.querySelector('.session-head .segments').getBoundingClientRect();
      return { gap: Math.round(all[1].left - all[0].right), off: Math.round(Math.abs(pill.left + pill.width / 2 - innerWidth / 2)), width: Math.round(all[0].width) };
    });
    const usual = await tabs();
    writeFileSync(file, 'first_line_gap = 200\nchevron_gap = 40\ntab_gap = 20\n');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.session-head .segments')).columnGap === '20px', null, { timeout: 5_000 }).catch(() => undefined);
    const set = await tabs();
    await page.setViewportSize({ width: 980, height: 825 });
    await settled(page);
    const narrow = await tabs();
    await page.setViewportSize({ width: 1593, height: 825 });
    await settled(page);
    said(usual.gap === 8 && set.gap === 20 && narrow.gap === 2 && usual.off <= 1 && set.off <= 1 && set.width === usual.width, `the views' tabs stand 8 px apart, as tab_gap says, the pill centred and each tab as wide, and closer in a narrow window (${JSON.stringify({ usual, set, narrow })})`);
    writeFileSync(file, 'first_line_gap = 200\nchevron_gap = "wide"\n');
    // Help and settings from the column, inline or in its drawer where the column is folded.
    if (await page.locator('.rail-button').count()) await page.click('.rail-button');
    await page.click('.pane:not([hidden]) .column-help, #mg-drawer-column .column-help');
    await page.click('.mg-dialog-section:has-text("Profile")');
    const problem = await page.waitForSelector('.help-look-problem', { timeout: 5_000 }).then((one) => one.textContent(), () => '');
    await page.keyboard.press('Escape');
    said(/chevron_gap is a number of pixels .* not "wide"\. The last good look\.toml is kept/.test(problem) && (await measured(page)).gap === 40, `a value that is not one keeps the last good, and Help and settings says why (${problem})`);
  } finally {
    writeFileSync(file, was);
    await page.close();
  }
}
