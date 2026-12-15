// Where the keyboard is (argofab-61), called by browser.mjs on the front screen, in the interview and on the spec: Tab
// goes through everything there, and what has focus glows softly, as moon glass draws it (--mg-focus-glow), with no solid
// ring at full, and looks different from how it does at rest; at flat it is a plain ring, so focus is never lost. A
// field draws neither: its caret says where the words go (last.css).

import { join } from 'node:path';

/** What the one with the keyboard looks like now, marked so the same can be read of it at rest. */
const look = (at) => {
  const one = typeof at === 'number' ? document.querySelector(`[data-tabbed="${at}"]`) : document.activeElement;
  if (!one || one === document.body || one === document.documentElement) return null;
  const read = (element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    const clear = /^rgba\([^)]*, 0\)$|^transparent$/.test(style.outlineColor);
    return { ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0 && !clear ? `${style.outlineWidth} ${style.outlineColor}` : '', glow: style.boxShadow === 'none' ? '' : style.boxShadow, rest: [style.color, style.backgroundColor, style.backgroundImage, style.borderColor, style.opacity].join(' ') };
  };
  const own = read(one);
  // In a row with a mark that glides, the focus is drawn on the mark.
  const mark = one.closest('[data-glide-focus]')?.querySelector(':scope > [data-glide]');
  const drawn = mark ? read(mark, '::after') : { ring: '', glow: '' };
  const tabbed = Number(one.dataset.tabbed ?? -1);
  return {
    tabbed,
    name: (one.getAttribute('aria-label') || one.textContent || one.tagName).trim().replace(/\s+/g, ' ').slice(0, 40),
    kind: one.className?.baseVal ?? one.className,
    field: one.matches('input, textarea, [contenteditable="true"]'),
    frame: one.tagName === 'IFRAME',
    ring: own.ring || drawn.ring,
    whole: JSON.stringify([own, drawn]),
  };
};

/** Everything Tab reaches from the top of the page, each once. */
async function walked(page) {
  const seen = [];
  await page.evaluate(() => {
    document.querySelectorAll('[data-tabbed]').forEach((one) => delete one.dataset.tabbed);
    // From the top of the page, whatever had the keyboard before.
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute('tabindex');
    getSelection()?.removeAllRanges();
  });
  for (let nth = 0; nth < 90; nth += 1) {
    await page.keyboard.press('Tab');
    // Once it has finished fading in.
    await page.waitForTimeout(260);
    const now = await page.evaluate(look);
    if (now?.frame) continue;
    if (!now || now.tabbed >= 0) break;
    await page.evaluate((at) => (document.activeElement.dataset.tabbed = String(at)), seen.length);
    seen.push({ ...now, tabbed: seen.length });
  }
  return seen;
}

export async function focusGlows({ page, said, shots, where, shot }) {
  await page.mouse.move(1, 1);
  const was = await page.evaluateHandle(() => document.activeElement);
  const tierWas = await page.evaluate(() => document.documentElement.dataset.tier);
  await page.evaluate(() => (document.documentElement.dataset.tier = 'full'));
  const seen = await walked(page);
  const ringed = seen.filter((one) => one.ring);
  said(seen.length >= 3 && ringed.length === 0, `${where}: Tab reaches ${seen.length} things and none has a solid ring${ringed.length ? `: ${JSON.stringify(ringed.map(({ name, kind, ring }) => ({ name, kind, ring })))}` : ''}`);
  // A shot of each kind of control named, focused by the keys, to look at.
  for (const [name, selector] of Object.entries(shot ?? {})) {
    const there = page.locator(`${selector} >> visible=true`).first();
    if (!(await there.count())) continue;
    await there.focus();
    await page.waitForTimeout(260);
    const box = await there.boundingBox();
    const size = page.viewportSize();
    if (box) await page.screenshot({ path: join(shots, `focus-${name}.png`), clip: { x: Math.max(0, box.x - 24), y: Math.max(0, box.y - 24), width: Math.min(size.width - Math.max(0, box.x - 24), box.width + 48), height: Math.min(size.height - Math.max(0, box.y - 24), box.height + 48) } });
  }
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.waitForTimeout(400);
  const same = [];
  for (const one of seen.filter((each) => !each.field)) {
    const rest = await page.evaluate(look, one.tabbed);
    if (rest && rest.whole === one.whole) same.push({ name: one.name, kind: one.kind });
  }
  said(same.length === 0, `${where}: everything reached looks different from how it does at rest${same.length ? `, but not ${JSON.stringify(same)}` : ''}`);
  // At flat nothing glows: each has the plain ring.
  await page.evaluate(() => (document.documentElement.dataset.tier = 'flat'));
  const flat = await walked(page);
  const lost = flat.filter((one) => !one.field && !one.ring);
  said(flat.length >= 3 && lost.length === 0, `${where}: at flat each has a plain ring instead${lost.length ? `, but not ${JSON.stringify(lost.map(({ name, kind }) => ({ name, kind })))}` : ''}`);
  await page.evaluate((tier) => {
    document.documentElement.dataset.tier = tier;
    document.querySelectorAll('[data-tabbed]').forEach((one) => delete one.dataset.tabbed);
    document.activeElement?.blur?.();
  }, tierWas);
  await was.evaluate((one) => one?.focus?.());
}

/** Pointed at, a button has no line lit at its edge and nothing of moon glass's cyan (argofab-93): the main one a soft
 *  glow outside it, any other only its ground. */
export async function pointedAt({ page, said, shown }) {
  const seen = {};
  for (const [name, at] of [['main', '.mg-button.primary'], ['other', '.mg-button:not(.primary)']]) {
    const button = page.locator(`${shown} ${at} >> visible=true`).first();
    const ground = await button.evaluate((one) => getComputedStyle(one).backgroundColor);
    await button.hover();
    await page.waitForTimeout(400);
    // Each shadow that draws something: its colour, how far it is blurred and spread, and whether it is within.
    seen[name] = await button.evaluate((one, ground) => {
      const style = getComputedStyle(one);
      const drawn = style.boxShadow.split(/,(?![^(]*\))/).filter((each) => each !== 'none' && !/rgba\(0, 0, 0, 0\)/.test(each));
      return { tier: document.documentElement.dataset.tier, drawn: drawn.map((each) => each.trim()), lighter: style.backgroundColor !== ground };
    }, ground);
  }
  await page.mouse.move(2, 2);
  const lines = [...seen.main.drawn, ...seen.other.drawn].filter((one) => /inset/.test(one) || / 0px 0px 0px [1-9]/.test(one));
  said(!lines.length && seen.main.drawn.length === 1 && / 0px 0px 14px 0px/.test(seen.main.drawn[0]) && !seen.other.drawn.length && seen.main.lighter && seen.other.lighter, `a button pointed at has no bright line at its edge: the main one a soft glow outside it, the others only a lighter ground (${JSON.stringify(seen)})`);
}
