// The bar above a question's preview and its colours (decision 0040), called by test/browser-template.mjs on the look
// question its stand-in asks, each look an editor written from a template (which says its palette): with Dark chosen
// the bar lists that editor's every colour; a swatch pressed opens moon glass's picker under it, every swatch staying in
// place (its 0.162), and the frame takes the colour as it moves, live; the agent's next wait carries it in words and as JSON; Reset puts the agent's colours back; a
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
  said(listed && names.join() === 'background,panel,raised,line,text,dim text,accent', `with Dark chosen, its file with no palette line of its own, a bar above its editor with its look's every colour, a swatch each with its name (${names.join(', ')})`);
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
  // Every swatch in sight, the preview whole under the bar, where they fit on one row and where they do not (argofab-34).
  const sizes = [];
  for (const width of [1440, 1280, 700, 420]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(400);
    sizes.push(
      await page.evaluate(
        ({ slide, width }) => {
          const one = document.querySelector(`${slide} .mg-colourbar`).getBoundingClientRect();
          const under = document.querySelector(`${slide} .q-visual`).getBoundingClientRect();
          const inside = [...document.querySelectorAll(`${slide} .mg-colourbar-swatch`)].map((each) => each.getBoundingClientRect()).filter((each) => each.left >= one.left && each.right <= one.right + 1 && each.top >= one.top - 1 && each.bottom <= one.bottom + 1);
          return { width, bar: `${Math.round(one.width)}x${Math.round(one.height)}`, seen: inside.length, rows: new Set(inside.map((each) => Math.round(each.top))).size, gap: Math.round(under.top - one.bottom), preview: Math.round(under.height) };
        },
        { slide, width },
      ),
    );
    await page.screenshot({ path: join(shots, `14-swatches-${width}.png`) });
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(400);
  said(sizes.every((one) => one.seen === 7 && one.gap === 0 && one.preview > 60) && sizes[0].bar.endsWith('x34') && sizes.at(-1).rows > 1, `every colour is in sight at each width, on another row where one is too short, the preview under them (${JSON.stringify(sizes)})`);

  // The background changed recolours the editor's own ground.
  const picked = '.mg-swatch-picker';
  const ground = () => frame.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor);
  const was = await ground();
  await page.click(`${bar} .mg-colourbar-swatch[data-name="background"]`);
  await page.locator(`${picked} .mg-input`).fill('#203a5c');
  const recoloured = await until(async () => (await ground()) === 'rgb(32, 58, 92)');
  said(recoloured, `the background changed recolours the editor's ground at once (${was} → ${await ground()})`);
  await page.locator(`${picked} .mg-input`).press('Enter');
  await page.waitForSelector(picked, { state: 'detached', timeout: 5_000 });
  await page.click(`${bar} .mg-colourbar-reset`);
  await until(async () => (await ground()) === was);

  const before = await accent();

  // A swatch pressed: its picker under it, the bar as it was with every colour still there; moved on the square, the frame follows while the pointer is down.
  await page.click(`${bar} .mg-colourbar-swatch[data-name="accent"]`);
  const picker = await page.waitForSelector(`${picked} .mg-colour-square`, { timeout: 5_000 }).then(() => true, () => false);
  const still = await page.locator(`${bar} .mg-colourbar-swatch-name`).allTextContents();
  const held = picker && (await page.evaluate((at) => { const box = document.querySelector(at).getBoundingClientRect(); return [...document.querySelectorAll(`${at} .mg-input, ${at} .mg-colour-square`)].every((one) => one.getBoundingClientRect().right <= box.right); }, picked));
  said(held, 'what is in the picker keeps inside it');
  said(picker && still.join() === names.join(), `pressing the accent's swatch opens its picker, and every other colour stays in the bar (${still.join(', ')})`);
  const square = await page.locator(`${picked} .mg-colour-square`).boundingBox();
  await page.mouse.move(square.x + square.width * 0.9, square.y + square.height * 0.1);
  await page.mouse.down();
  await page.mouse.move(square.x + square.width * 0.8, square.y + square.height * 0.2, { steps: 4 });
  const moving = await until(async () => (await accent()) !== before);
  const midway = await accent();
  await page.mouse.up();
  said(moving, `the preview takes the colour as it is moved, before the pointer is let go (${before} → ${midway})`);

  // Typed as hex: the frame wears it at once.
  await page.locator(`${picked} .mg-input`).fill('#ff3030');
  const live = await until(async () => (await accent()) === '#ff3030');
  said(live, `the hex typed recolours the frame at once (${await accent()})`);
  const glass = await frame.locator('html').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mg-panel').trim());
  await page.screenshot({ path: join(shots, '14-palette.png') });

  const heard = await until(() => /set the colours of the visual dark\.html: accent to #ff3030 \(was #[0-9a-f]{6}\)/.test(agent.printed) && agent.printed.includes('"vars":["--mg-accent"],"value":"#ff3030"'), 10_000);
  said(heard, "the agent's next wait carries the colour in words and as JSON");
  const toldLine = await page.locator(`${bar} .mg-colourbar-told`).textContent();
  said(/Your agent was told: .*accent to #ff3030/.test(toldLine ?? ''), `the bar says what the agent was told (${toldLine})`);

  // Enter keeps it and shuts the picker, the accent's swatch showing the colour set.
  await page.locator(`${picked} .mg-input`).press('Enter');
  await page.waitForSelector(picked, { state: 'detached', timeout: 5_000 });
  const marked = await page.locator(`${bar} .mg-colourbar-swatch[data-name="accent"]`).evaluate((one) => one.hasAttribute('data-set') && getComputedStyle(one.querySelector('.mg-swatch-chip')).backgroundColor);
  said(marked === 'rgb(255, 48, 48)', `Enter keeps the colour, the accent's swatch showing it (${marked})`);
  const glow = await page.locator(`${bar} .mg-colourbar-swatch[data-name="accent"]`).evaluate((one) => getComputedStyle(one).boxShadow);
  said(glow === 'none', `what is set has no line under it and no glow (${glow})`);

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
  const putBack = () => (agent.printed.match(/put the colours of the visual dark\.html back as you made them/g) ?? []).length;
  const resets = putBack();
  await page.click(`${bar} .mg-colourbar-reset`);
  const back = await until(async () => (await accent()) === before);
  said(back, `Reset puts the agent's colours back in the frame (${await accent()})`);
  const resetHeard = await until(() => putBack() > resets, 10_000);
  said(resetHeard, "and the agent's next wait says so");
  said(glass !== '' && (await page.locator(`${bar} .mg-colourbar-reset`).isDisabled()), 'with nothing set, Reset is not offered');

  // A visual that says no palette: pointed at, the bar is empty and takes no room.
  await page.hover(`${slide} button.option:has-text("Neither")`);
  await page.waitForSelector(`${slide} .q-visual iframe[data-visual="visual:plain.html"]:not([hidden])`, { timeout: 5_000 });
  const empty = (await page.locator(bar).count()) === 0;
  said(empty, 'a visual that says no palette shows no bar');
  // It stays as the pointer leaves (argofab-72); Dark pointed at again for what follows.
  await page.hover(dark);
  await page.waitForSelector(`${slide} .q-visual iframe[data-visual="visual:dark.html"]:not([hidden])`, { timeout: 5_000 });
  await page.mouse.move(0, 0);

  // The preview larger and the choices one narrow column beside it, at three widths (card argofab-22).
  await previewLarger({ page, said, shown, shots });

  // Dark unchosen again: the checks after choose as they will.
  await page.click(dark);
}
