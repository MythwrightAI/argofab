// What can be tried in the prototype (argofab-81), called by browser.mjs with its version 2 on show: the agent's list is
// beside it, a press going to the place in the page; what is only shown says why, and a must-have in neither is said to
// be missing. The controls of a copy of it no one sees were pressed, and the one that does nothing told to the agent.

import { join } from 'node:path';
import { settled, until } from './rig.mjs';

export async function triesShown({ page, said, shown, cli, shots }) {
  const found = await until(page, async () => (await window.panelState()).session.state.pressed['2'], null, { timeout: 25_000 }).catch(() => null);
  const unseen = await page.locator('.prototype-pressed').count();
  const held = await page.evaluate(() => document.activeElement?.tagName !== 'IFRAME');
  said(found?.pressed >= 5 && found.dead.length === 1 && found.dead[0].label === 'Export' && unseen === 0 && held, `every control of a copy of the version is pressed unseen, the keyboard left where it was, and the one that does nothing is found (${JSON.stringify(found)})`);

  const kept = cli(['prototype', 'try'], 'works | Place and erase tiles | #grid\nworks | See the keys | [data-view="Tiles"] >> #picked\nshown | Layers | drawn, not working yet\nworks | Save and open levels | #nowhere\n');
  said(/can try in version 2: 3, and 1 shown only/.test(kept) && /leaves out.*Undo and redo/.test(kept) && /"Export"/.test(kept), `the agent's list is kept, and it is told of the must-have left out and of the control that does nothing (${kept.trim().replace(/\n/g, ' / ')})`);
  if ((await page.locator('#seg-prototype[aria-selected="true"]').count()) === 0) await page.click('#seg-prototype');
  await page.waitForSelector(`${shown} .tries-button:has-text("You can try 3")`, { timeout: 10_000 });
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  await page.keyboard.press('y');
  await page.waitForSelector(`${shown} .tries-over .mg-drawer[data-presence="shown"]`);
  await settled(page);
  if (shots) await page.screenshot({ path: join(shots, '3-tries.png') });
  const under = await page.evaluate((shown) => Math.round(document.querySelector(`${shown} .tries-over .mg-drawer`).getBoundingClientRect().top - document.querySelector(`${shown} .spec-bar`).getBoundingClientRect().bottom), shown);
  const lists = await page.locator(`${shown} .tries-over .tries-list`).allTextContents();
  said(Math.abs(under) <= 1 && lists.length === 3 && /Place and erase tiles/.test(lists[0]) && /Layers drawn, not working yet/.test(lists[1]) && /Undo and redo/.test(lists[2]) && !/Layers/.test(lists[2]), `Y shows what can be tried, what is only shown and why, and what the spec has that is in neither, under the bar (${under} px; ${JSON.stringify(lists)})`);
  await page.click(`${shown} .tries-list button:has-text("See the keys")`);
  const outlined = await page.frameLocator(`${shown} iframe.prototype-frame`).locator('#picked').evaluate(async (one) => { for (let n = 0; n < 20 && !one.style.outline; n++) await new Promise((done) => setTimeout(done, 50)); return one.style.outline; });
  await page.click(`${shown} .tries-list button:has-text("Save and open levels")`);
  const lost = await page.waitForSelector(`${shown} .tries-list button:has-text("It is not on the page as it stands")`, { timeout: 8_000 }).then(() => true, () => false);
  said(/solid/.test(outlined) && lost, `a press goes to its place in the page, and one that is not there is said so (${outlined}, ${lost})`);
  await page.locator(`${shown} .tries-over .mg-drawer`).press('Escape');
  await page.waitForSelector(`${shown} .tries-over .mg-drawer`, { state: 'detached', timeout: 5_000 });
}
