// Ctrl+Tab and Ctrl+Shift+Tab along the views' pill (the owner, 2026-12-15), called by browser-side.mjs with the drawer
// open beside the views: round at both ends, one not ready yet passed over, words half written kept with the keyboard
// back in them at the same letter, and from inside the prototype's frame.

import { settled } from './rig.mjs';

const BOX = '.pane:not([hidden]) .slides-field-home .mg-composer-field, .side-box .mg-composer-field';

export async function alongTheViews({ page, said }) {
  const at = () => page.evaluate((box) => {
    const one = document.activeElement;
    return { view: document.querySelector('[id^="seg-"][aria-selected="true"]').id.slice(4), keyboard: one?.matches(box) ? `${one.value}@${one.selectionStart}` : one?.id || one?.tagName };
  }, BOX);
  const press = async (keys) => {
    await page.keyboard.press(keys);
    // The keyboard is set two frames after the view is, as the view is drawn: looked at after that.
    await settled(page);
    await settled(page);
    return at();
  };
  const ready = await page.evaluate(() => [...document.querySelectorAll('[id^="seg-"]')].filter((one) => one.getAttribute('aria-disabled') !== 'true').map((one) => one.id.slice(4)));
  await page.keyboard.press('Control+1');
  await page.focus('#seg-interview');
  await settled(page);
  const on = [];
  for (const _ of ready) on.push((await press('Control+Tab')).view);
  const back = [];
  for (const _ of ready) back.push((await press('Control+Shift+Tab')).view);
  said(ready.length >= 4 && on.join() === [...ready.slice(1), ready[0]].join() && back.join() === [...ready.slice(1)].reverse().concat(ready[0]).join(), `Ctrl+Tab goes along every view and round to the first, and Ctrl+Shift+Tab back and round to the last (${on.join(' ')}; ${back.join(' ')})`);

  // Half a thought, the keyboard after its first word: the same in each view that has the box.
  await page.fill(BOX, 'half a thought');
  await page.evaluate((box) => document.querySelector(box).setSelectionRange(4, 4), BOX);
  const words = [];
  for (const _ of ready) words.push((await press('Control+Tab')).keyboard);
  said(words.filter((one) => one === 'half a thought@4').length >= 4, `words half written go along, with the keyboard back in them at the same letter wherever the box stands (${words.join(', ')})`);
  // With the drawer shut the pill has the keyboard, and the box has it again as the person comes back to it.
  await page.keyboard.press('Control+2');
  await settled(page);
  await page.click('.view-drawer .mg-drawer-close');
  await page.keyboard.press('Control+1');
  await settled(page);
  await settled(page);
  await page.focus(BOX);
  await page.evaluate((box) => document.querySelector(box).setSelectionRange(6, 6), BOX);
  const shut = await press('Control+Tab');
  const again = await press('Control+Shift+Tab');
  said(shut.keyboard === `seg-${shut.view}` && again.keyboard === 'half a thought@6', `with no box beside the next view the keyboard is on the pill, and in the box again on the way back (${JSON.stringify({ shut, again })})`);
  await page.fill(BOX, '');

  // From inside the prototype, whose page has the keyboard.
  const inside = async (keys) => {
    await page.keyboard.press('Control+3');
    await settled(page);
    await page.frameLocator('#pane-prototype iframe.prototype-frame').locator('body').click();
    const was = await at();
    await page.keyboard.press(keys);
    await page.waitForFunction(() => document.querySelector('#seg-prototype').getAttribute('aria-selected') !== 'true', null, { timeout: 3_000 }).catch(() => undefined);
    await settled(page);
    return [was.keyboard, (await at()).view];
  };
  const here = ready.indexOf('prototype');
  const next = await inside('Control+Tab');
  const before = await inside('Control+Shift+Tab');
  said(next.join() === `IFRAME,${ready[here + 1]}` && before.join() === `IFRAME,${ready[here - 1]}`, `both keys go along from inside the prototype too (${next}; ${before})`);
  await page.keyboard.press('Control+3');
  await page.click('.chat-button');
  await settled(page);
}
