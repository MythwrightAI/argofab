// Ask for changes in its drawer (argofab-85), called by browser.mjs with the spec and the prototype's first version out, C
// just pressed on the Prototype: it slides in beside the view, under its bar, with the keyboard in its field; what is
// written is kept as it closes and counted on the button; Approve asks first; a spot is pointed at, and the drawer comes
// back with the comment listed; Ctrl+Enter sends all of them, and the drawer says what became of them.

import { settled, until } from './rig.mjs';

export async function changesAsked({ page, said, shown, url, fetch }) {
  const drawer = '.changes-drawer';
  await page.waitForSelector(`${drawer}[data-presence="shown"]`);
  await page.waitForFunction(() => document.activeElement?.matches('.changes-drawer .mg-composer-field'), null, { timeout: 5_000 }).catch(() => undefined);
  const open = await page.evaluate((shown) => {
    const bar = document.querySelector(`${shown} .spec-bar`).getBoundingClientRect();
    const one = document.querySelector('.changes-drawer').getBoundingClientRect();
    const approve = [...document.querySelectorAll(`${shown} .spec-actions button`)].at(-1).getBoundingClientRect();
    return { under: Math.round(one.top - bar.bottom), right: Math.round(innerWidth - one.right), width: Math.round(one.width), keyboard: document.activeElement?.matches('.changes-drawer .mg-composer-field'), approve: document.elementFromPoint(approve.left + approve.width / 2, approve.top + approve.height / 2)?.closest('button')?.textContent.startsWith('Approve'), view: document.querySelector('.segments [aria-selected="true"]').id, ticked: [...document.querySelectorAll('.changes-drawer .about-choice[aria-checked="true"]')].map((each) => each.textContent) };
  }, shown);
  said(Math.abs(open.under) <= 1 && open.right === 0 && open.keyboard && open.approve && open.ticked.length === 1, `C opens the drawer at the view's right, under its bar with Approve in reach, the keyboard in its field, about the view in front (${JSON.stringify(open)})`);

  // Two things listed, one of them taken away; a line half written is kept as it closes, and counted on the button.
  const field = `${drawer} .mg-composer-field`;
  for (const words of ['Larger tiles', 'Add a minimap']) {
    await page.fill(field, words);
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${drawer} .changes-list li:has-text("${words}")`);
  }
  await page.click(`${drawer} .changes-list li:has-text("Larger tiles") button`);
  const listed = await page.locator(`${drawer} .changes-list li .changes-words`).allTextContents();
  await page.fill(field, 'half a thought');
  await page.keyboard.press('Escape');
  if (await page.locator(drawer).count()) await page.locator(drawer).press('Escape').catch(() => undefined);
  await page.waitForSelector(drawer, { state: 'detached', timeout: 5_000 }).catch(() => undefined);
  const button = (await page.locator(`${shown} .changes-button`).textContent()).trim();
  said(listed.join() === 'Add a minimap' && (await page.locator(drawer).count()) === 0 && button === 'Ask for changes, 2', `a change is listed and taken away, and what is written is kept as the drawer closes, counted on its button (${JSON.stringify({ listed, button })})`);

  // Approve asks first whether to send them; nothing is approved.
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  await page.keyboard.press('Control+Enter');
  const asks = await page.waitForSelector(`${drawer} .changes-foot [role="alert"]`, { timeout: 5_000 }).then((one) => one.textContent(), () => '');
  const phase = await page.evaluate(async () => (await window.panelState()).session.state.phase);
  said(asks === '2 changes are written and not sent. Send them first?' && phase === 'spec', `Approve with changes unsent asks whether to send them first (${JSON.stringify({ asks, phase })})`);

  // Point at it: the drawer steps aside, a spot is pressed, and it comes back with the comment in its list.
  if ((await page.locator('#seg-prototype[aria-selected="true"]').count()) === 0) await page.click('#seg-prototype');
  await page.waitForSelector(`${drawer} .changes-point`);
  await page.focus(field);
  await page.keyboard.press('Alt+m');
  await page.waitForSelector(drawer, { state: 'detached', timeout: 5_000 }).catch(() => undefined);
  const aside = (await page.locator(drawer).count()) === 0;
  await page.waitForSelector(`${shown} .prototype .mg-pins.is-active`);
  const box = await page.locator(`${shown} .prototype .mg-pins-layer`).boundingBox();
  await page.mouse.click(box.x + 160, box.y + 130);
  await page.fill(`${shown} .mg-pin-dialog .mg-composer-field`, 'This one greener');
  await page.keyboard.press('Enter');
  const back = await page.waitForSelector(`${drawer} .changes-comments li:has-text("This one greener") .changes-place`, { timeout: 10_000 }).then(() => true, () => false);
  said(aside && back, 'Point at it puts the drawer aside, and the comment placed is listed in it, with where it is');

  // Both ticked, and all of it sent with Ctrl+Enter, the half written line with the rest.
  for (const part of ['The spec', 'The prototype']) {
    const one = page.locator(`${drawer} .about-choice:has-text("${part}")`);
    if ((await one.getAttribute('aria-checked')) !== 'true') await one.click();
  }
  await page.focus(field);
  await page.fill(field, '');
  await page.keyboard.press('Control+Enter');
  const asked = await until(page, async () => (await window.panelState()).session.entries.findLast((one) => one.kind === 'changes'), null, { timeout: 10_000 });
  const became = await page.waitForSelector(`${drawer} .mg-message:has-text("Add a minimap") .changes-became`, { timeout: 10_000 }).then(() => true, () => false);
  said(asked.text === 'Add a minimap' && asked.parts.join() === 'spec,prototype' && became && (await page.locator(`${drawer} .changes-list`).count()) === 0, `Ctrl+Enter sends what is listed, about what is ticked, and the conversation over the list says what becomes of it (${JSON.stringify({ text: asked.text, parts: asked.parts, became })})`);
  const done = await page.waitForSelector(`${drawer} .changes-done:has-text("Done in the prototype, version 2")`, { timeout: 30_000 }).then(() => true, () => false);
  said(done, 'and once the agent has answered, the version it is done in, to go to');
  // Its comment resolved, for the checks of comments after this one.
  const pin = await page.evaluate(async () => (await window.panelState()).session.state.pins.find((one) => one.thread[0].text === 'This one greener')?.id);
  await fetch(`${url}/api/pin-resolve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin, resolved: true }) });
  await page.locator(drawer).press('Escape');
  await page.waitForSelector(drawer, { state: 'detached', timeout: 5_000 });
  await settled(page);
}
