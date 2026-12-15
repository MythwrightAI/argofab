// A dropdown in the prototype stays open after a click and release (argofab-53), called by browser.mjs with the prototype
// in front. The stand-in's prototype has what closed the owner's: tabs marked `data-view`, taken by a handler on the whole
// page, one of which gives the keyboard to the drawing. It says its view in its head, so no click on the page is inside a
// tab but a tab's own. As a control, the same page with the mark on its body too, as agents were once told to put it,
// closes the dropdown on release: the check would see it.

export async function dropdownStays({ page, said }) {
  const frame = await (await page.waitForSelector('iframe.prototype-frame')).contentFrame();
  const box = await (await frame.$('#theme')).boundingBox();
  const open = () => frame.evaluate(() => document.querySelector('#theme').matches(':open'));
  const press = async () => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(120);
    const held = await open();
    await page.mouse.up();
    const after = [];
    for (let nth = 0; nth < 10; nth += 1) {
      await page.waitForTimeout(100);
      after.push(await open());
    }
    return { held, after: after.every(Boolean), any: after.some(Boolean) };
  };
  const stays = await press();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const chosen = await frame.evaluate(() => document.querySelector('#theme').value);
  said(stays.held && stays.after && chosen === 'Dark', `a dropdown in the prototype opened by a click and release stays open for a second, and one is chosen from it (${JSON.stringify(stays)}, ${chosen})`);

  await frame.evaluate(() => (document.body.dataset.view = 'Level'));
  const marked = await press();
  await frame.evaluate(() => delete document.body.dataset.view);
  await page.keyboard.press('Escape');
  said(marked.held && !marked.any, `with a tab's mark on its body the same press closes it, so the check sees it (${JSON.stringify(marked)})`);
}
