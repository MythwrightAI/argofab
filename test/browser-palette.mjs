// The bar above a question's preview and its colours (decision 0040), called by test/browser-template.mjs on the look
// question its stand-in asks, each look an editor written from a template (which says its palette): with Dark chosen
// the bar lists that editor's colours; a swatch pressed opens moon glass's colour field, and the frame takes the colour
// as it moves, live; the agent's next wait carries it in words and as JSON; Reset puts the agent's colours back; a
// visual that says no palette shows no bar. The question is left open, Dark unchosen, for the checks after.

import { join } from 'node:path';
import { previewLarger } from './browser-preview.mjs';

export async function paletteLive({ page, said, shown, shots, agent }) {
  const slide = `${shown} .slide.stage`;
  await page.waitForSelector(`${slide} .card-question:has-text("Which look")`, { timeout: 20_000 });
  const dark = `${slide} button.option:has(.option-text:text-is("Dark"))`;
  await page.click(dark);
  const bar = `${slide} .mg-colourbar`;
  const listed = await page.waitForSelector(`${bar} .mg-colourbar-swatch[data-name="accent"]`, { timeout: 15_000 }).then(() => true, () => false);
  const names = listed ? await page.locator(`${bar} .mg-colourbar-swatch-name`).allTextContents() : [];
  said(listed && ['background', 'panel', 'text', 'accent'].every((one) => names.includes(one)), `with Dark chosen, a bar above its editor with that editor's colours, a swatch each with its name (${names.join(', ')})`);
  const box = await page.evaluate((slide) => {
    const one = document.querySelector(`${slide} .mg-colourbar`)?.getBoundingClientRect();
    const under = document.querySelector(`${slide} .q-visual`)?.getBoundingClientRect();
    return one && under ? { gap: Math.round(under.top - one.bottom), left: Math.round(under.left - one.left), width: Math.round(under.width - one.width) } : null;
  }, slide);
  said(box?.gap === 0 && box.left === 0 && box.width === 0, `the bar stands on the preview, as wide as it (${JSON.stringify(box)})`);

  const frame = page.frameLocator(`${slide} .q-visual iframe[data-visual="visual:dark.html"]`);
  const accent = () => frame.locator('html').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mg-accent').trim().toLowerCase());
  const until = async (check, ms = 5_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(50)) if (await check()) return true;
    return check();
  };
  const before = await accent();

  // A swatch pressed: the colour field, its picker open; moved on the square, the frame follows while the pointer is down.
  await page.click(`${bar} .mg-colourbar-swatch[data-name="accent"]`);
  const picker = await page.waitForSelector(`${slide} .mg-colourbar-editing .mg-colourpicker .mg-colour-square`, { timeout: 5_000 }).then(() => true, () => false);
  said(picker, "pressing the accent's swatch opens moon glass's colour field on it, its picker open");
  const square = await page.locator(`${slide} .mg-colourbar-editing .mg-colour-square`).boundingBox();
  await page.mouse.move(square.x + square.width * 0.9, square.y + square.height * 0.1);
  await page.mouse.down();
  await page.mouse.move(square.x + square.width * 0.8, square.y + square.height * 0.2, { steps: 4 });
  const moving = await until(async () => (await accent()) !== before);
  const midway = await accent();
  await page.mouse.up();
  said(moving, `the preview takes the colour as it is moved, before the pointer is let go (${before} → ${midway})`);

  // Typed as hex: the frame wears it at once.
  await page.locator(`${slide} .mg-colourbar-editing .mg-input`).fill('#ff3030');
  const live = await until(async () => (await accent()) === '#ff3030');
  said(live, `the hex typed recolours the frame at once (${await accent()})`);
  const glass = await frame.locator('html').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mg-panel').trim());
  await page.screenshot({ path: join(shots, '14-palette.png') });

  const heard = await until(() => /set the colours of the visual dark\.html: accent to #ff3030 \(was #[0-9a-f]{6}\)/.test(agent.printed) && agent.printed.includes('"vars":["--mg-accent"],"value":"#ff3030"'), 10_000);
  said(heard, "the agent's next wait carries the colour in words and as JSON");
  const toldLine = await page.locator(`${bar} .mg-colourbar-told`).textContent();
  said(/Your agent was told: .*accent to #ff3030/.test(toldLine ?? ''), `the bar says what the agent was told (${toldLine})`);

  // Done: the swatches again, the accent's marked as set.
  await page.click(`${bar} .mg-colourbar-done`);
  const marked = await page.locator(`${bar} .mg-colourbar-swatch[data-name="accent"]`).evaluate((one) => one.hasAttribute('data-set') && getComputedStyle(one.querySelector('.mg-colourbar-chip')).backgroundColor);
  said(marked === 'rgb(255, 48, 48)', `Done goes back to the swatches, the accent's showing the colour set (${marked})`);
  const glow = await page.locator(`${bar} .mg-colourbar-swatch[data-name="accent"]`).evaluate((one) => getComputedStyle(one).boxShadow);
  said(/^rgba?\([^)]*\) 0px -2px 0px 0px inset$/.test(glow), `what is set is a straight bar under it, no glow (${glow})`);

  // New theme: the colours as they stand, named, a choice of the question and an answer to the agent at once.
  await page.click(`${bar} .new-theme`);
  const naming = page.locator(`${bar} .new-theme-naming .mg-input`);
  await naming.waitFor();
  const focused = await page.waitForFunction(() => document.activeElement?.closest('.new-theme-naming'), null, { timeout: 3_000 }).then(() => true, () => false);
  said(focused, 'New theme asks its name in the bar, the keyboard in the box');
  await naming.fill('Ember');
  await naming.press('Enter');
  const chosen = await page.waitForSelector(`${slide} button.option:has(.option-text:text-is("Ember"))`, { timeout: 5_000 }).then(() => true, () => false);
  said(chosen, 'New theme, named Ember, is a choice of the question at once');
  const themeHeard = await until(() => /made a theme of their own from the colours of the visual dark\.html, "Ember": .*accent #ff3030/.test(agent.printed) && agent.printed.includes('"name":"Ember"'), 10_000);
  said(themeHeard, "and the agent's next wait carries it in words and as JSON, for the spec's look beside dark and light");
  await page.screenshot({ path: join(shots, '16-new-theme.png') });

  // Reset: the agent's colours back, in the frame and in the agent's wait.
  await page.click(`${bar} .mg-colourbar-reset`);
  const back = await until(async () => (await accent()) === before);
  said(back, `Reset puts the agent's colours back in the frame (${await accent()})`);
  const resetHeard = await until(() => /put the colours of the visual dark\.html back as you made them/.test(agent.printed), 10_000);
  said(resetHeard, "and the agent's next wait says so");
  said(glass !== '' && (await page.locator(`${bar} .mg-colourbar-reset`).count()) === 0, 'with nothing set, Reset is not offered');

  // A visual that says no palette: pointed at, the bar is empty and takes no room.
  await page.hover(`${slide} button.option:has-text("Follow the system")`);
  await page.waitForSelector(`${slide} .q-visual iframe[data-visual="visual:plain.html"]:not([hidden])`, { timeout: 5_000 });
  const empty = (await page.locator(bar).count()) === 0;
  said(empty, 'a visual that says no palette shows no bar');
  await page.mouse.move(0, 0);

  // The preview larger and the choices one narrow column beside it, at three widths (card argofab-22).
  await previewLarger({ page, said, shown, shots });

  // Dark unchosen again: the checks after choose as they will.
  await page.click(dark);
}
