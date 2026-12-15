// The played simulation (argofab-49), called by browser.mjs with the prototype's version 2 shown beside the spec, before
// approval: ▶ Play simulation stands beside "Spec · version N", disabled with why while there is none; the agent's
// `simulation` is played by itself over a fresh copy of the version, filling the panel, the person's presses there
// reaching nothing else; left mid-way, the spec is shown and the agent told where; the button plays it again.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { until } from './rig.mjs';

const TOUR = {
  pace: 60000,
  steps: [
    { target: '#tile-stone', do: 'press', title: 'Pick stone', says: 'The tiles are on the left; press the one to draw with.' },
    { target: '#picked', title: 'What is picked', says: 'The tile picked is said under them.' },
    { target: '#grid', title: 'Place it on the level', says: 'Click a cell of the level to place it.' },
    { title: 'That is the level editor', says: 'Save the level when it is done.' },
  ],
};

/**
 * Whether what the tour draws is on top where it is drawn (argofab-58): what the page finds at the card's middle is the
 * card, and at the pointer's middle the pointer (made to take presses for the asking, as it never does), or the card
 * where the card is placed over it, never the simulation's frame under them. None where no pointer is drawn.
 */
const onTop = (page) =>
  page.evaluate(() => {
    const at = (one) => {
      const box = one.getBoundingClientRect();
      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    };
    const card = document.querySelector('.mg-tour-card');
    const pointer = document.querySelector('.mg-tour-pointer');
    const was = pointer?.style.pointerEvents;
    if (pointer) pointer.style.pointerEvents = 'auto';
    const seen = { card: Boolean(card && at(card)?.closest('.mg-tour-card')), pointer: pointer ? Boolean(at(pointer)?.closest('.mg-tour-pointer, .mg-tour-card')) : null, under: card ? `${at(card)?.tagName}.${at(card)?.className}` : '' };
    if (pointer) pointer.style.pointerEvents = was ?? '';
    return seen;
  });

export async function simulationPlayed({ page, said, shown, cli, data, agent, shots }) {
  const button = '#pane-spec .spec-title .play-simulation';
  const card = '.mg-tour-card';
  const playedOf = () => page.evaluate(async () => (await window.panelState()).session.state.played);
  const before = await page.evaluate((at) => { const one = document.querySelector(at); return one && { off: one.getAttribute('aria-disabled'), tip: one.dataset.tip }; }, button);
  said(before?.off === 'true' && /no simulation of prototype version 2 yet/.test(before.tip), `▶ Play simulation stands beside the spec's version, disabled, saying why, while there is none (${JSON.stringify(before)})`);

  // Written by the agent: it plays by itself, the version's page filling the panel and the tour over it.
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  const file = join(dirname(data), 'simulation.json');
  writeFileSync(file, JSON.stringify(TOUR));
  const kept = cli(['simulation', file]);
  const shows = await page.waitForSelector('.simulation iframe.simulation-frame', { timeout: 10_000 }).then(() => true, () => false);
  await page.waitForSelector(`${card} [data-tour-count]:has-text("1 of 4")`, { timeout: 15_000 });
  const whole = await page.evaluate(() => { const box = document.querySelector('.simulation').getBoundingClientRect(); return box.width === innerWidth && box.height === innerHeight; });
  said(/simulation of prototype version 2 is kept, 4 steps/.test(kept) && shows && whole, `the agent's simulation is kept and plays by itself, the prototype filling the panel (${kept.split('\n')[0]}; ${JSON.stringify({ shows, whole })})`);

  // Its first step presses a tile in the simulation's own copy; the Prototype view's frame is untouched.
  await page.waitForSelector('.mg-tour[data-tour-settled="0"]', { timeout: 15_000 });
  const first = await onTop(page);
  if (shots) await page.screenshot({ path: join(shots, 'simulation-step.png') });
  said(first.card && first.pointer === true, `the tour's card and pointer are drawn over the simulation's frame, not under it (${JSON.stringify(first)})`);
  const pressed = await page.frameLocator('.simulation-frame').locator('#picked').textContent();
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector(`${card} .mg-tour-title:has-text("What is picked")`);
  const own = await page.frameLocator('#pane-prototype iframe.prototype-frame').locator('#picked').textContent();
  said(pressed === 'Picked: stone' && own === 'Picked: grass', `the tour presses inside its own copy of the page, the prototype shown in the panel untouched (${pressed}; ${own})`);

  // Left at its second step: the spec is shown, and where it was left is the agent's.
  await page.waitForSelector('.mg-tour[data-tour-settled="1"]', { timeout: 15_000 });
  await page.keyboard.press('Escape');
  const gone = await page.waitForSelector('.simulation', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  const spec = (await page.locator('#seg-spec[aria-selected="true"]').count()) === 1;
  const left = await until(page, async () => (await window.panelState()).session.state.played[0], null, { timeout: 10_000 });
  said(gone && spec && left.version === 2 && left.how === 'left' && left.step === 1, `left at its second step, the spec is shown and the step is kept (${JSON.stringify({ gone, spec, left })})`);
  said(await waitFor(() => agent?.printed.includes('left it at step 2 of 4 ("What is picked")')), "and the agent's wait says where it was left, by its step's title");

  // ▶ Play simulation beside the spec plays it again, from its start; it does not play by itself a second time. Played
  // through to its end this time, its card and pointer on top at every step.
  await page.click(button);
  const again = await page.waitForSelector(`${card} [data-tour-count]:has-text("1 of 4")`, { timeout: 15_000 }).then(() => true, () => false);
  const steps = [];
  for (let at = 0; at < TOUR.steps.length; at += 1) {
    await page.waitForSelector(`.mg-tour[data-tour-settled="${at}"]`, { timeout: 15_000 });
    steps.push(await onTop(page));
    await page.keyboard.press('ArrowRight');
  }
  await page.waitForSelector('.simulation', { state: 'detached', timeout: 5_000 });
  said(steps.every((one, at) => one.card && one.pointer !== false && (!TOUR.steps[at].target || one.pointer === true)), `at every step the card is on top, and the pointer, where one is drawn, over the frame (${JSON.stringify(steps.map((one) => [one.card, one.pointer]))})`);
  const done = await until(page, async () => (await window.panelState()).session.state.played[1], null, { timeout: 10_000 }).catch(() => null);
  const twice = (await playedOf()).length;
  said(again && twice === 2 && done?.how === 'done', `▶ Play simulation plays it again from its start, and its end is told as done (${JSON.stringify({ again, twice, done })})`);
}

/** Waits up to ten seconds for something of this process to hold. */
async function waitFor(holds) {
  for (const end = Date.now() + 10_000; Date.now() < end; await new Promise((done) => setTimeout(done, 200))) if (holds()) return true;
  return false;
}
