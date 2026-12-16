// What should change is said in the drawer beside the view (argofab-88), called by browser.mjs with the spec and the
// prototype's first version out, C just pressed on the Prototype: the drawer slides in under the bar with its box at its
// foot and the keyboard in it, no second button for it; a spot is pointed at from the + menu and is in the conversation
// as its own line, with where; a list half written in the drawer before this one is in the box, sent to nobody; Enter
// sends at once, the agent told what is in front, and the version that came is in the conversation, to go to.

import { settled, until } from './rig.mjs';

export async function changesAsked({ page, said, shown, url, fetch }) {
  const drawer = '.view-drawer.chat-drawer';
  const field = `${drawer} .side-box .mg-composer-field`;
  await page.waitForSelector(`${drawer}[data-presence="shown"]`);
  await page.waitForFunction((at) => document.activeElement?.matches(at), field, { timeout: 5_000 }).catch(() => undefined);
  await settled(page);
  const open = await page.evaluate(([shown, field]) => {
    const bar = document.querySelector(`${shown} .spec-bar`).getBoundingClientRect();
    const one = document.querySelector('.view-drawer').getBoundingClientRect();
    const approve = [...document.querySelectorAll(`${shown} .spec-actions button`)].at(-1).getBoundingClientRect();
    const box = document.querySelector('.view-drawer .side-box').getBoundingClientRect();
    const last = [...document.querySelectorAll('.view-drawer .mg-message')].at(-1)?.getBoundingClientRect();
    return { under: Math.round(one.top - bar.bottom), right: Math.round(innerWidth - one.right), keyboard: Boolean(document.activeElement?.matches(field)), approve: document.elementFromPoint(approve.left + approve.width / 2, approve.top + approve.height / 2)?.closest('button')?.textContent.startsWith('Approve'), foot: Math.round(one.bottom - box.bottom), over: last ? Math.round(box.top - last.bottom) : -1, others: [...document.querySelectorAll(`${shown} .spec-actions button`)].some((each) => /Ask for changes/.test(each.textContent)), chips: document.querySelectorAll('.view-drawer :is([role="checkbox"], .side-where)').length };
  }, [shown, field]);
  said(Math.abs(open.under) <= 1 && open.right === 0 && open.keyboard && open.approve && open.foot === 0 && open.over >= 0 && open.over <= 40 && !open.others && !open.chips, `C opens the chat at the view's right, under its bar with Approve in reach, its box at the foot with the newest just over it and the keyboard in it, nothing to tick (${JSON.stringify(open)})`);

  // Pointed at from the + menu: the drawer steps aside, a spot is pressed, and it is in the conversation with where.
  await page.click(`${drawer} .side-box .mg-composer-plus button`);
  await page.click('.mg-composer-menu [role="menuitem"]:has-text("Point at it")');
  await page.waitForSelector(drawer, { state: 'detached', timeout: 5_000 }).catch(() => undefined);
  const aside = (await page.locator(drawer).count()) === 0;
  await page.waitForSelector(`${shown} .prototype .mg-pins.is-active`);
  const box = await page.locator(`${shown} .prototype .mg-pins-layer`).boundingBox();
  await page.mouse.click(box.x + 160, box.y + 130);
  await page.fill(`${shown} .mg-pin-dialog .mg-composer-field`, 'This one greener');
  await page.keyboard.press('Enter');
  const back = await page.waitForSelector(`${drawer} .mg-message:has-text("This one greener") .side-on .side-place`, { timeout: 10_000 }).then((one) => one.evaluate((each) => each.closest('.side-on').textContent), () => '');
  const keyboard = await page.waitForFunction((at) => document.activeElement?.matches(at), field, { timeout: 5_000 }).then(() => true, () => false);
  said(aside && /On the prototype, version 1/.test(back) && keyboard, `Point at it, in the + menu, puts the drawer aside, and what is said there is a line of the conversation with a small picture of where, the keyboard back in the box (${JSON.stringify({ back, keyboard })})`);

  // Half written once in the list the drawer had: in the box, after what is there, and sent to nobody.
  const before = await page.evaluate(async () => (await window.panelState()).session.entries.length);
  await page.evaluate(async () => localStorage.setItem(`panel.changes:${(await window.panelState()).session.id}`, JSON.stringify({ items: [{ text: 'Larger tiles', files: [] }], text: 'and a ruler' })));
  await page.keyboard.press('Escape');
  await page.waitForSelector(drawer, { state: 'detached', timeout: 5_000 });
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  await page.keyboard.press('Alt+c');
  await page.waitForSelector(field);
  const kept = await until(page, (at) => document.querySelector(at)?.value || null, field, { timeout: 5_000 }).catch(() => '');
  const sent = (await page.evaluate(async () => (await window.panelState()).session.entries.length)) - before;
  said(kept === 'Larger tiles\nand a ruler' && sent === 0, `what was half written in the list of before is in the box, and nothing of it sent (${JSON.stringify({ kept, sent })})`);

  // Enter sends at once, and the agent is told what is in front; the version that came is there to go to.
  await page.fill(field, 'Add a minimap');
  await page.keyboard.press('Enter');
  const asked = await until(page, async () => (await window.panelState()).session.entries.findLast((one) => one.kind === 'message' && one.text === 'Add a minimap'), null, { timeout: 10_000 });
  const line = await page.waitForSelector(`${drawer} .mg-message:has-text("Add a minimap")`, { timeout: 5_000 }).then(() => true, () => false);
  said(/^the prototype, version 1/.test(asked.where ?? '') && line, `Enter sends what should change at once, the agent told what is in front (${JSON.stringify({ where: asked.where, line })})`);
  const done = await page.waitForSelector(`${drawer} .mg-message:has-text("The prototype is made, version 2.") .side-on`, { timeout: 30_000 }).then(() => true, () => false);
  said(done, 'and the version the agent made of it is in the conversation, to go to');
  // Its comment resolved, for the checks of comments after this one.
  const pin = await page.evaluate(async () => (await window.panelState()).session.state.pins.find((one) => one.thread[0].text === 'This one greener')?.id);
  await fetch(`${url}/api/pin-resolve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin, resolved: true }) });
  await page.locator(drawer).press('Escape');
  await page.waitForSelector(drawer, { state: 'detached', timeout: 5_000 });
  await settled(page);
}
