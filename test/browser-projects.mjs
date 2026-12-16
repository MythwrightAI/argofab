// Load project's list (browser.mjs calls it with the dialog open): the project open now is said in words, with no bar along
// its left edge, at rest and with the keyboard on it (the owner, 2026-12-15); a picture of each.

import { join } from 'node:path';
import { settled } from './rig.mjs';

export async function projectsListed({ page, said, shots }) {
  const row = page.locator('.projects-modal .interviews-one.is-open');
  await row.waitFor();
  const words = await row.textContent();
  // A bar is an inner shadow set to one side.
  const barred = () => row.evaluate((one) => /inset/.test(getComputedStyle(one).boxShadow) || parseFloat(getComputedStyle(one).borderLeftWidth) > 1);
  // At rest, the keyboard is on nothing of it: it opens on the list, or on the search where there are many projects.
  await page.evaluate(() => document.activeElement?.blur());
  await settled(page);
  const atRest = { bar: await barred(), shadow: await row.evaluate((one) => getComputedStyle(one).boxShadow) };
  await page.screenshot({ path: join(shots, '26-projects.png') });
  for (let tabs = 0; tabs < 8 && !(await row.evaluate((one) => one === document.activeElement)); tabs++) await page.keyboard.press('Tab');
  await settled(page);
  const on = { keyboard: await row.evaluate((one) => one === document.activeElement), bar: await barred(), shadow: await row.evaluate((one) => getComputedStyle(one).boxShadow) };
  await page.screenshot({ path: join(shots, '26-projects-keyboard.png') });
  said(words.includes('open now') && !atRest.bar && on.keyboard && !on.bar && on.shadow !== atRest.shadow, `Load project lists the projects, the one open now said in words with no bar at its left, and the keyboard on it shown by its glow (${JSON.stringify({ atRest, on })})`);
}
