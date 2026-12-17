// What the person may look under (argofab-116, decision 0049), called by browser.mjs once the plan is on the board: a
// card's details have How it is built, folded, for everyone; with Developer tools on, its id and Mythwright's answers
// under it, and Developer tools' second part the project as Mythwright has it: a channel of it read and posted to as the
// person, its pages, tables and what runs; switched off, all of it goes.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { toggleDeveloper } from './browser-devtools.mjs';

export async function projectHood({ page, said, data }) {
  // A channel of the project, as its fleet's would be in Mythwright.
  const project = await page.evaluate(async () => (await window.panelState()).session.state.project);
  const engine = `http://127.0.0.1:${readFileSync(join(data, 'engine', 'port'), 'utf8').trim()}`;
  const key = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
  await fetch(`${engine}/api/channels`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ name: project, project }) });

  await page.keyboard.press('Control+4');
  await page.waitForSelector('#seg-plan[aria-selected="true"]');
  await page.click('#pane-plan [role="radiogroup"][aria-label="Show the plan as"] [role="radio"]:has-text("Board")');
  await page.click('#pane-plan .plan-card:has-text("Tile canvas")');
  await page.waitForSelector('.view-drawer.plan-details .plan-details-built');
  const folded = await page.locator('.plan-details-built').evaluate((one) => !one.open);
  await page.click('.plan-details-built > summary');
  await page.waitForSelector('.plan-details-built .built-parts');
  const heads = await page.locator('.plan-details-built .built-parts h5').allTextContents();
  const branch = await page.locator('.plan-details-built .built-branch').innerText();
  const raw = await page.locator('.plan-details-built .built-raw').count();
  said(folded && heads.join() === 'Its branch,Its review,Its rounds,What happened to it' && /no branch of its own/.test(branch) && raw === 0, `a card's details have How it is built, folded; opened, its branch, review, rounds and history, in words and no ids (${JSON.stringify({ folded, heads, raw })})`);

  await toggleDeveloper(page, true);
  // Read again as it is opened again: now with what Developer tools adds.
  await page.click('.plan-details-built > summary');
  await page.click('.plan-details-built > summary');
  const id = await page.waitForSelector('.plan-details-built .built-raw summary code', { timeout: 10_000 }).then((one) => one.textContent(), () => '');
  said(id.startsWith(`${project}-`), `with Developer tools on, under it the card's id in Mythwright and its answers whole (${id})`);
  await page.keyboard.press('Escape');

  await page.click('#seg-devtools');
  await page.waitForSelector('#seg-devtools[aria-selected="true"]');
  const parts = '#pane-devtools [role="radiogroup"][aria-label="Developer tools shows"]';
  await page.click(`${parts} [role="radio"]:has-text("Its Mythwright project")`);
  await page.waitForSelector('#pane-devtools .hood .hood-item, #pane-devtools .hood .devtools-empty:not(:has-text("Reading"))');
  const channel = `#pane-devtools .hood-item:has-text("#${project}")`;
  await page.click(channel);
  await page.fill('#pane-devtools .hood-post textarea', 'Which card is first?');
  await page.keyboard.press('Control+Enter');
  const posted = await page.waitForSelector('#pane-devtools .hood-messages li:has-text("Which card is first?")', { timeout: 10_000 }).then(() => true, () => false);
  const at = await page.locator('#pane-devtools .hood-channel .hood-address code').textContent();
  said(posted && at.includes('/channels/'), `Developer tools shows the project's channels, one read and posted to as you, with its address in Mythwright (${at})`);
  const shown = {};
  for (const [part, words] of [['Pages', /page/i], ['Tables', /table/i], ['What runs', /Processes/]]) {
    await page.click(`#pane-devtools .hood [role="radio"]:has-text("${part}")`);
    shown[part] = await page.locator('#pane-devtools .hood').innerText();
    said(words.test(shown[part]), `and its ${part.toLowerCase()} (${shown[part].replace(/\s+/g, ' ').slice(0, 120)})`);
  }
  await page.keyboard.press('Control+4');
  await page.waitForSelector('#seg-plan[aria-selected="true"]');
  await toggleDeveloper(page, false);
  const gone = await page.waitForSelector('#seg-devtools', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  said(gone, 'switched off, Developer tools leaves the pill, its project part with it');
}
