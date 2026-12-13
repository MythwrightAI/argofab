// look.toml taken up by an open page with no reload (the owner, 2026-12-13): a value set in the data folder's file
// moves what it says at once, and one that is not a value keeps the last good, Help and settings saying why.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { settled } from './rig.mjs';

/** The slides' first line and the ‹'s distance from the column, as the page lays them out now. */
const measured = (page) =>
  page.evaluate(() => {
    const pane = document.querySelector('.pane:not([hidden])');
    const upper = pane.querySelector('.slides-track > .mg-stage-slide[data-place="here"]');
    const before = pane.querySelector('.mg-stage-nav.is-before:not(:disabled)').getBoundingClientRect();
    // The widest a slide's content may be on this window (a long list of choices' grid), as slides.css works it out.
    const root = getComputedStyle(document.documentElement);
    const frame = pane.querySelector('.mg-stage-upper').getBoundingClientRect();
    const pad = Math.min(40, Math.max(18, innerWidth * 0.03));
    const grid = Math.min(parseFloat(root.getPropertyValue('--mg-content-width') || 1080), frame.width - 2 * pad - 2 * ((parseFloat(root.getPropertyValue('--mg-stage-nav-gap')) || 14) + 36));
    const column = { left: frame.left + frame.width / 2 - grid / 2, right: frame.left + frame.width / 2 + grid / 2 };
    return {
      line: Math.round(upper.getBoundingClientRect().top + parseFloat(getComputedStyle(upper).paddingTop)),
      gap: Math.round(column.left - before.right),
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
    said(moved && after.line === 37 + 200 && after.gap === 40 && (await page.evaluate(() => window.__notReloaded === true)), `look.toml changed, the open page moves its first line (${before.line} → ${after.line}) and its chevrons (${before.gap} → ${after.gap} px from the widest content) with no reload`);
    writeFileSync(file, 'first_line_gap = 200\nchevron_gap = "wide"\n');
    // Help and settings from the column, inline or in its drawer where the column is folded.
    if (await page.locator('.rail-button').count()) await page.click('.rail-button');
    await page.click('.pane:not([hidden]) .column-help, #mg-drawer-column .column-help');
    await page.click('.mg-dialog-section:has-text("Settings")');
    const problem = await page.waitForSelector('.help-look-problem', { timeout: 5_000 }).then((one) => one.textContent(), () => '');
    await page.keyboard.press('Escape');
    said(/chevron_gap is a number of pixels .* not "wide"\. The last good look\.toml is kept/.test(problem) && (await measured(page)).gap === 40, `a value that is not one keeps the last good, and Help and settings says why (${problem})`);
  } finally {
    writeFileSync(file, was);
    await page.close();
  }
}
