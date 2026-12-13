// The glass field's words on the row's middle (the owner, 2026-12-13: "fix the text alignment"): measured on the
// letters themselves, not the field's box. A copy of the field's first line is laid out where the field is, with its
// font, and the middle of its lower-case letters (half the x-height above the baseline) is compared with the row's
// middle and with the + and Send icons' centres; on one line the field is as tall as its words with no scrollbar. At a
// device pixel ratio of 1 and 1.25, empty (the placeholder) and with one line typed, in every glass field shown.

/** Where the letters of the visible glass field's first line sit, against its row and its icons. */
async function measure(page, text) {
  const field = page.locator('.glass .mg-composer-field:visible').first();
  await field.fill(text);
  await page.waitForTimeout(120);
  const seen = await field.evaluate((area) => {
    const style = getComputedStyle(area);
    const box = area.getBoundingClientRect();
    const row = area.closest('.mg-composer-row').getBoundingClientRect();
    // A copy of the first line where the field's text is drawn: the same font, padding and line height.
    const copy = document.createElement('div');
    for (const key of ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight', 'paddingTop', 'paddingLeft', 'borderTopWidth', 'borderLeftWidth', 'borderTopStyle', 'borderLeftStyle']) copy.style[key] = style[key];
    Object.assign(copy.style, { position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, margin: '0', whiteSpace: 'pre', visibility: 'hidden', boxSizing: 'border-box' });
    const words = document.createElement('span');
    words.textContent = area.value || area.placeholder || 'x';
    copy.append(words);
    document.body.append(copy);
    const glyphs = words.getBoundingClientRect();
    const canvas = document.createElement('canvas').getContext('2d');
    canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const x = canvas.measureText('x');
    const all = canvas.measureText(words.textContent);
    // The inline box's top is the font's ascent above the baseline; half the x-height above the baseline is the middle.
    const baseline = glyphs.top + all.fontBoundingBoxAscent;
    const middle = baseline - x.actualBoundingBoxAscent / 2;
    copy.remove();
    const icons = [...area.closest('.mg-composer-row').querySelectorAll('.mg-composer-button svg')].map((one) => { const at = one.getBoundingClientRect(); return at.top + at.height / 2; });
    return { scroll: area.scrollHeight, client: area.clientHeight, bar: area.offsetWidth - area.clientWidth, middle, row: row.top + row.height / 2, icons };
  });
  await field.fill('');
  return seen;
}

export async function fieldCentred({ browser, url, page, said, where = 'the field' }) {
  const check = async (on, scale) => {
    for (const text of ['', 'One line of words']) {
      const seen = await measure(on, text);
      const off = [seen.row, ...seen.icons].map((one) => Math.abs(one - seen.middle));
      said(seen.scroll === seen.client && seen.bar === 0 && seen.icons.length > 0 && off.every((one) => one <= 0.51), `at a pixel ratio of ${scale}, ${where} ${text ? 'with one line typed' : 'empty'}: as tall as its line (${seen.scroll} of ${seen.client} px), no scrollbar, and its letters' middle within half a pixel of the row's middle and the icons' (${off.map((one) => one.toFixed(2)).join(', ')} px off)`);
    }
  };
  await check(page, 1);
  const context = await browser.newContext({ viewport: { width: 824, height: 700 }, deviceScaleFactor: 1.25 });
  const scaled = await context.newPage();
  await scaled.goto(url);
  await scaled.waitForSelector('.glass .mg-composer-field:visible');
  await check(scaled, 1.25);
  await context.close();
}
