// Help and settings' Profile, first of its sections (the owner, 2026-12-13: "add a profile line item here too"): reached
// and filled in by the keyboard alone, kept in the data folder's profile.toml, and taken up by the page as the file
// changes with no reload.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { connectorsBare } from './browser-connectors.mjs';
import { root, settled } from './rig.mjs';

export async function profileKept({ browser, url, data, said, shots }) {
  const page = await browser.newPage({ viewport: { width: 1275, height: 800 } });
  try {
    await page.goto(url);
    await page.waitForSelector('.front-line');
    await settled(page);
    await page.locator('.front-column .column-help').focus();
    await page.keyboard.press('F1');
    await page.waitForSelector('.mg-dialog .mg-dialog-section[aria-selected="true"]');
    said((await page.locator('.mg-dialog-section').first().textContent()) === 'Profile' && (await page.locator('.mg-dialog-section[aria-selected="true"]').textContent()) === 'Profile', 'Profile is the first of Help and settings\' sections, and the one it opens on');
    // From the section's list into its fields by Tab alone.
    for (let tabs = 0; tabs < 6 && !(await page.evaluate(() => document.activeElement?.matches('.help-name'))); tabs++) await page.keyboard.press('Tab');
    said(await page.evaluate(() => document.activeElement?.matches('.help-name')), 'Tab reaches Your name');
    await page.keyboard.type('Ada');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Solo creator, new to video editing');
    await page.keyboard.press('Tab');
    await page.waitForSelector('#help-profile-said:has-text("Kept")', { timeout: 5_000 }).catch(() => {});
    // Each field is kept as it is left, so "Kept" may be said of the first: the file is looked at until it has both.
    const file = join(data, 'profile.toml');
    let written = '';
    for (const end = Date.now() + 5_000; Date.now() < end && !written.includes('about = "Solo'); await page.waitForTimeout(50)) written = readFileSync(file, 'utf8');
    said(written.includes('name = "Ada"') && written.includes('about = "Solo creator, new to video editing"'), 'what is written there is kept in profile.toml as the field is left');
    if (shots) await page.screenshot({ path: join(shots, '0-profile.png') });
    writeFileSync(file, 'name = "Ada Lovelace"\nabout = "Solo creator, new to video editing"\n');
    const taken = await page.waitForFunction(() => document.querySelector('.help-name')?.value === 'Ada Lovelace', null, { timeout: 5_000 }).then(() => true, () => false);
    said(taken, 'the file changed by hand is taken up by the open dialog with no reload');
    writeFileSync(file, 'name = 7\n');
    const problem = await page.waitForSelector('.help-problem', { timeout: 5_000 }).then((one) => one.textContent(), () => '');
    said(/name is a "string"\. The last good profile\.toml is kept/.test(problem) && (await page.inputValue('.help-name')) === 'Ada Lovelace', `a file that cannot be read keeps the last good profile and says why (${problem})`);
    writeFileSync(file, written);
    // The Mythwright inside is said in About alone (argofab-64), by its version, with nothing asked of the person.
    await page.click('.mg-dialog-section:has-text("About")');
    const about = await page.waitForSelector('.help-engine:has-text("version")', { timeout: 15_000 }).then((one) => one.textContent(), () => '');
    const asks = await page.evaluate(() => /grant|terminal/i.test(document.body.innerText));
    const tested = readFileSync(join(root, 'checked-with.toml'), 'utf8').match(/^mythwright\s*=\s*"([^"]+)"/m)?.[1];
    const name = readFileSync(join(root, 'brand.toml'), 'utf8').match(/^name\s*=\s*"([^"]+)"/m)?.[1];
    const differs = await page.$('.help-engine-differs');
    said(about === `The open-source engine ${name} builds with, version ${tested}, inside this app.` && !differs && !asks, `About says it is powered by Mythwright, the version it was tested with, nothing differing, and nothing asks for a key (${about})`);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.mg-dialog', { state: 'detached', timeout: 5_000 });
    await connectorsBare({ page, said, data, shots });
  } finally {
    await page.close();
  }
}
