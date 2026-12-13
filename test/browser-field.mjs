// The glass field's words on the row's middle (the owner, 2026-12-12: "the input text is weird; it needs to be
// vertically centred"): on one line the field is exactly as tall as its words, shows no scrollbar, and its line's middle
// is the + and Send icons' middle within half a pixel, at a device pixel ratio of 1 and of 1.25 (Windows' scaling).

/** What the visible glass field says of itself with `text` in it: its heights, its scrollbar, and the middles. */
async function measure(page, text) {
  const field = page.locator('.glass .mg-composer-field:visible').first();
  await field.fill(text);
  await page.waitForTimeout(100);
  const seen = await field.evaluate((area) => {
    const style = getComputedStyle(area);
    const box = area.getBoundingClientRect();
    const row = area.closest('.mg-composer-row');
    const icons = [...row.querySelectorAll('.mg-composer-button svg')].map((one) => { const at = one.getBoundingClientRect(); return at.top + at.height / 2; });
    return { scroll: area.scrollHeight, client: area.clientHeight, bar: area.offsetWidth - area.clientWidth, line: box.top + parseFloat(style.paddingTop) + parseFloat(style.lineHeight) / 2, icons, overflow: style.overflowY };
  });
  await field.fill('');
  return seen;
}

export async function fieldCentred({ browser, url, page, said }) {
  const check = async (on, scale) => {
    for (const text of ['', 'One line of words']) {
      const seen = await measure(on, text);
      const off = seen.icons.map((one) => Math.abs(one - seen.line));
      said(seen.scroll === seen.client && seen.bar === 0 && seen.icons.length > 0 && off.every((one) => one <= 0.5), `at a pixel ratio of ${scale}, the glass field ${text ? 'with one line typed' : 'empty'} is as tall as its line (${seen.scroll} of ${seen.client} px), shows no scrollbar, and its line's middle is the icons' within 0.5 px (${off.map((one) => one.toFixed(2)).join(', ')} px off)`);
    }
  };
  await check(page, 1);
  const context = await browser.newContext({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 });
  const scaled = await context.newPage();
  await scaled.goto(url);
  await scaled.waitForSelector('.glass .mg-composer-field:visible');
  await check(scaled, 1.25);
  await context.close();
}
