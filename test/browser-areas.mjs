// Comments on an area (argofab-46; drawn by moon glass's Pins since its 0.180, argofab-59), called by browser.mjs after
// browser-pins with the prototype's version 1 shown: in
// Comment mode a drag draws a box and the comment is on that area, drawn as its box with its number at the corner and
// lit while open, and the agent is told the area and what lies in it; Esc while dragging leaves it; the keys draw one
// (arrows, Enter, Enter); a figure of the spec takes one too; a click is still a spot.

import { until } from './rig.mjs';

/** The pin whose first words are `text`, as the page has it. */
const pinOf = (page, text) => until(page, async (text) => (await window.panelState()).session.state.pins.find((one) => one.thread[0]?.text === text), text, { timeout: 10_000 });

export async function areasCommented({ page, said, shown, url, fetch, agent }) {
  const layer = `${shown} .prototype .mg-pins-layer`;
  const comment = async (text) => {
    await page.waitForSelector(`${shown} .mg-pin-dialog .mg-composer-field`, { timeout: 5_000 });
    await page.fill(`${shown} .mg-pin-dialog .mg-composer-field`, text);
    await page.keyboard.press('Enter');
    return pinOf(page, text);
  };
  const commenting = async () => {
    await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
    await page.keyboard.press('m');
    await page.waitForSelector(`${shown} .mg-pins.is-active`);
  };

  // A drag draws a box; the comment is on that area.
  await commenting();
  const box = await page.locator(layer).boundingBox();
  await page.mouse.move(box.x + 200, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 350, box.y + 160, { steps: 6 });
  const drawing = (await page.locator(`${shown} .mg-pin-area.is-drawing`).count()) === 1;
  await page.mouse.move(box.x + 500, box.y + 260, { steps: 6 });
  await page.mouse.up();
  const area = await comment('Make this area calmer');
  const near = (a, b) => Math.abs(a - b) < 0.01;
  const fits = near(area.x, 200 / box.width) && near(area.y, 60 / box.height) && near(area.w, 300 / box.width) && near(area.h, 200 / box.height);
  const drawn = await page.evaluate(([shown, id]) => {
    const one = document.querySelector(`${shown} .mg-pin-area[data-pin="${id}"]`)?.getBoundingClientRect();
    const marker = document.querySelector(`${shown} .mg-pin[data-pin="${id}"]`)?.getBoundingClientRect();
    return one && marker && { width: Math.round(one.width), height: Math.round(one.height), corner: Math.round(Math.hypot(marker.left + marker.width / 2 - one.left, marker.top + marker.height / 2 - one.top)), lit: document.querySelector(`${shown} .mg-pin-area[data-pin="${id}"]`).classList.contains('is-lit') };
  }, [shown, area.id]);
  said(drawing && fits && area.inside?.length > 0 && drawn?.width === 300 && drawn?.height === 200 && drawn.corner <= 24 && drawn.lit, `a drag in Comment mode draws a box, and the comment is on that area: kept as its box with what lies in it, drawn as it with its number at the corner, lit while open (${JSON.stringify({ drawing, x: area.x, w: area.w, inside: area.inside?.map((one) => one.role), drawn })})`);
  const told = await waitFor(() => agent?.printed.includes(`commented at pin ${area.id} on the prototype (version 1; Level view; an area`) && /in it: /.test(agent.printed));
  said(told, "the agent's wait says the area, its box and what lies in it");
  await page.keyboard.press('Escape');
  await page.waitForSelector(`${shown} .mg-pin-area[data-pin="${area.id}"]:not(.is-lit)`);

  // Esc while dragging leaves it: no comment box opens.
  await commenting();
  await page.mouse.move(box.x + 120, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + 380, { steps: 6 });
  const during = await page.evaluate(([shown, x, y]) => ({ under: `${document.elementFromPoint(x, y)?.tagName}.${document.elementFromPoint(x, y)?.className}`, active: document.querySelectorAll('.mg-pins.is-active').length, drawing: document.querySelectorAll(`${shown} .mg-pin-area.is-drawing`).length, focus: `${document.activeElement?.tagName}.${document.activeElement?.className}`, dialogs: document.querySelectorAll(`${shown} .mg-pin-dialog`).length }), [shown, box.x + 200, box.y + 340]);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  const left = await page.waitForSelector(`${shown} .mg-pin-dialog`, { timeout: 1_000 }).then(() => false, () => true);
  const after = (await page.locator(`${shown} .mg-pin-area.is-drawing`).count()) === 0;
  said(left && after, `Esc while dragging leaves the box, and no comment opens (${JSON.stringify({ during, left, after })})`);
  if (!left) await page.keyboard.press('Escape');

  // By the keys: the arrows move a cursor, Enter starts a box, Enter again ends it.
  await page.keyboard.press('Escape');
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  if ((await page.locator(`${shown} .mg-pins.is-active`).count()) === 0) await page.keyboard.press('m');
  await page.waitForSelector(`${shown} .mg-pins.is-active`);
  // The keyboard on the surface, as Tab brings it there in Comment mode.
  await page.focus(`${layer}`);
  for (let at = 0; at < 3; at += 1) await page.keyboard.press('ArrowRight');
  const cursor = (await page.locator(`${shown} .mg-pin-cursor`).count()) === 1;
  await page.keyboard.press('Enter');
  for (let at = 0; at < 5; at += 1) await page.keyboard.press('ArrowRight');
  for (let at = 0; at < 5; at += 1) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const keyed = await comment('Drawn by the keys');
  said(cursor && near(keyed.x, 0.56) && near(keyed.y, 0.5) && near(keyed.w, 0.1) && near(keyed.h, 0.1), `by the keys, the arrows move a cursor and Enter, Enter draws a box (${JSON.stringify({ cursor, x: keyed.x, y: keyed.y, w: keyed.w, h: keyed.h })})`);
  await page.keyboard.press('Escape');

  // A figure of the spec takes an area too; and a click is still a spot.
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  const before = await page.evaluate(() => [...document.querySelectorAll('#pane-spec .spec-page figure img')].map((one) => one.getAttribute('src')));
  // Its own Comment, at its corner as it is pointed at (argofab-86).
  await page.locator('#pane-spec .figure-open').first().scrollIntoViewIfNeeded();
  await page.locator('#pane-spec .figure-open').first().hover();
  await page.locator('#pane-spec .picture-comment').first().click();
  const surface = page.locator('#pane-spec .mg-pins.is-active .mg-pins-layer').first();
  await surface.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const figure = await surface.boundingBox();
  await page.mouse.move(figure.x + figure.width / 4, figure.y + figure.height / 4);
  await page.mouse.down();
  await page.mouse.move(figure.x + (figure.width * 3) / 4, figure.y + (figure.height * 3) / 4, { steps: 6 });
  await page.mouse.up();
  await page.waitForSelector('#pane-spec .mg-pin-dialog .mg-composer-field', { timeout: 5_000 });
  await page.fill('#pane-spec .mg-pin-dialog .mg-composer-field', 'This half of the level');
  await page.keyboard.press('Enter');
  const onFigure = await pinOf(page, 'This half of the level');
  // As the session goes on (this comment, the agent's answers), the figure's address stays as it was: it is never
  // fetched and drawn again under the pointer, only when the figure itself arrives again (argofab-56).
  await until(page, async (id) => (await window.panelState()).session.state.pins.find((one) => one.id === id)?.thread.length > 1, onFigure.id, { timeout: 15_000 }).catch(() => undefined);
  const sources = await page.evaluate(() => [...document.querySelectorAll('#pane-spec .spec-page figure img')].map((one) => one.getAttribute('src')));
  said(sources.length > 0 && sources.join() === before.join(), `a figure's address stays as it was while the session goes on (${before.length} figures, ${before.join() === sources.join() ? 'unchanged' : `${before.join()} became ${sources.join()}`})`);
  const spot = await pinOf(page, 'Make the tiles bigger');
  said(onFigure.target === 'figure' && near(onFigure.w, 0.5) && !('w' in spot), `a figure of the spec takes an area as well, and a click is still a spot (${JSON.stringify({ figure: [onFigure.target, onFigure.x, onFigure.w], spot: 'w' in spot, figureBox: figure })})`);
  await page.keyboard.press('Escape');

  // Folded away, so the versions after this count only their own.
  for (const one of [area, keyed, onFigure]) await fetch(`${url}/api/pin-resolve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: one.id, resolved: true }) });
  await page.keyboard.press('Control+3');
  await page.waitForSelector('#seg-prototype[aria-selected="true"]');
}

/** Waits up to fifteen seconds for something of this process to hold. */
async function waitFor(holds) {
  for (const end = Date.now() + 15_000; Date.now() < end; await new Promise((done) => setTimeout(done, 200))) if (holds()) return true;
  return false;
}
