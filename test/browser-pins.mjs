// A comment pinned to a spot of the prototype, called by browser.mjs with the prototype shown: comment mode, a click on
// the frame, Post; the thread stays open after Send with the words in it and the keyboard in its Answer box
// (argofab-47); the agent answers there; files reach it (-pinfiles); a press outside, Esc, a press in the prototype or
// leaving the view closes it; resolve folds it away.

import { attachTo, pinFiles } from './browser-pinfiles.mjs';

export async function pinnedOnPrototype({ page, said, shown, shots, url, fetch }) {
  const marker = `${shown} .mg-pin[data-pin="p1"]`;
  const dialog = `${shown} .mg-pin-dialog`;
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('m');
  await page.waitForSelector(`${shown} .mg-pins.is-active`);
  const box = await page.locator(`${shown} .prototype .mg-pins-layer`).boundingBox();
  await page.mouse.click(box.x + 60, box.y + 60);
  await page.waitForSelector(`${dialog} .mg-composer-field`);
  await page.fill(`${dialog} .mg-composer-field`, 'Make the tiles bigger');
  const bytes = await attachTo(page, dialog, 'palette.png');
  await page.locator(`${dialog} .mg-composer-field`).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector(marker);
  said((await page.locator(`${shown} .mg-pins.is-active`).count()) === 0, 'comment mode, a click on the prototype, and Post pin a numbered marker there');
  const pinned = (await (await fetch(`${url}/api/state`)).json()).session.state.pins[0];
  said(pinned.spot?.path.includes('aside') && pinned.view === 'Level', `the pin keeps what was at the spot, and the view the prototype says in its head (${pinned.spot?.role} ${pinned.spot?.path}, ${pinned.view})`);

  // Sent, the thread stays open where the box was, the words in it and the keyboard in its Answer box (argofab-47).
  const kept = await page.waitForSelector(`${marker}.is-open`, { timeout: 5_000 }).then(() => true, () => false);
  await page.waitForFunction((at) => document.activeElement?.closest(at) !== null && document.activeElement?.matches('textarea'), dialog, { timeout: 5_000 }).catch(() => undefined);
  const said1 = await page.locator(`${dialog} .mg-pin-thread li.is-person`).first().textContent().catch(() => '');
  const focused = await page.evaluate((at) => Boolean(document.activeElement?.closest(at)) && document.activeElement?.matches('textarea'), dialog);
  said(kept && said1.includes('Make the tiles bigger') && focused, `sent, the pin's thread stays open with the words in it, the keyboard in its Answer box (${JSON.stringify({ kept, said1, focused })})`);

  // Taken by the agent's wait, it is at work on it under the thread, until it answers there (argofab-25).
  const atWork = await page.waitForSelector(`${shown} .mg-pin-note:has-text("is at work on it")`, { timeout: 8_000 }).then(() => true, () => false);
  await page.waitForSelector(`${shown} .mg-pin-thread li.is-other:has-text("I will make that larger")`);
  said(atWork && (await page.locator(`${shown} .mg-pin-note:has-text("at work")`).count()) === 0, 'the agent is seen at work under the pin\'s thread, and answers there, the line gone');
  await pinFiles({ page, said, shown, shots, bytes });

  // It closes on a press outside it, on Esc, on a press in the prototype, and on leaving the view.
  const closes = async (how) => {
    if ((await page.locator(`${marker}.is-open`).count()) === 0) await page.click(marker);
    await page.waitForSelector(`${marker}.is-open`);
    // Its thread drawn whole, as a person would see it before pressing anything.
    await page.waitForSelector(`${dialog}[data-presence="shown"]`);
    await how();
    return page.waitForSelector(`${marker}.is-open`, { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  };
  const outside = await closes(() => page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } }));
  const esc = await closes(() => page.keyboard.press('Escape'));
  const frame = await closes(async () => {
    const at = await page.locator(`${shown} iframe.prototype-frame`).boundingBox();
    await page.mouse.click(at.x + at.width - 40, at.y + at.height - 40);
  });
  const left = await closes(async () => {
    await page.keyboard.press('Control+1');
    await page.waitForSelector('#seg-interview[aria-selected="true"]');
    await page.keyboard.press('Control+3');
    await page.waitForSelector('#seg-prototype[aria-selected="true"]');
  });
  said(outside && esc && frame && left, `an open thread closes on a press outside it, Esc, a press in the prototype and leaving the view (${JSON.stringify({ outside, esc, frame, left })})`);

  await page.click(marker);
  await page.click(`${shown} .mg-pin-resolve`);
  await page.waitForSelector(marker, { state: 'detached' });
  said((await page.locator(`${shown} .mg-pins-resolved`).textContent()).includes('Show resolved (1)'), 'resolve folds it away, kept');
}
