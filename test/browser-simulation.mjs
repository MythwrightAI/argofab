// The played simulation (argofab-49), called by browser.mjs with the prototype's version 2 shown beside the spec, before
// approval: ▶ Play simulation stands beside "Spec · version N", disabled with why while there is none; the agent's
// `simulation` is offered, never while the person writes, and nothing moves until they say so (argofab-80); shown, it is
// played over a fresh copy of the version where the Prototype view draws it, the person's presses there reaching nothing
// else; left mid-way, they are back where they were and the agent told where; the button plays it again.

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
  // On the Prototype too: the same button beside its version.
  said((await page.locator('#pane-prototype .spec-title .play-simulation[aria-disabled="true"]').count()) === 1, 'and beside the prototype\'s version too');

  // Written by the agent as the person writes to it: nothing comes across their words. Their field left empty, a small
  // card asks, with the view as it was; nothing plays until they say so.
  const offer = '.simulation-offer';
  const chosen = () => page.evaluate(() => document.querySelector('.segments [aria-selected="true"]')?.id);
  await page.click('#seg-interview');
  const field = page.locator('.pane:not([hidden]) .slides-foot .mg-composer-field');
  await field.fill('One more thing');
  const file = join(dirname(data), 'simulation.json');
  writeFileSync(file, JSON.stringify(TOUR));
  const kept = cli(['simulation', file]);
  await until(page, async () => Boolean((await window.panelState()).session.state.simulations['2']));
  await page.waitForTimeout(1_200);
  const across = await page.locator(offer).count();
  await field.fill('');
  const asks = await page.waitForSelector(offer, { timeout: 5_000 }).then((one) => one.innerText(), () => '');
  if (shots) await page.screenshot({ path: join(shots, 'simulation-offer.png') });
  const unmoved = { view: await chosen(), playing: await page.locator('.simulation').count(), keyboard: await field.evaluate((one) => document.activeElement === one) };
  said(/simulation of prototype version 2 is kept, 4 steps/.test(kept) && across === 0 && /is ready\. Take a short tour\? 4 stops/.test(asks) && unmoved.view === 'seg-interview' && unmoved.playing === 0 && unmoved.keyboard, `the agent's simulation is offered once the person's words are out of the field, and nothing moves (${JSON.stringify({ across, asks: asks.replace(/\s+/g, ' '), unmoved })})`);

  // Not now: put away with Esc, said once where it is, and not asked again for this version.
  await page.keyboard.press('Escape');
  const noted = await page.waitForSelector('.simulation-noted:has-text("Play simulation")', { timeout: 3_000 }).then(() => true, () => false);
  await page.reload();
  await page.waitForSelector('#seg-spec');
  await page.waitForTimeout(1_500);
  const asked = await page.locator(offer).count();
  said(noted && asked === 0, `Esc puts it away, saying once where Play simulation is, and it is not asked again for that version (${JSON.stringify({ noted, asked })})`);

  // Asked afresh (this browser's memory of it taken away), Enter shows it: the Prototype view first, still, then the copy
  // exactly over its frame, then the rest dims, and only then the first stop.
  await page.evaluate(() => localStorage.removeItem('panel.simulation-asked'));
  await page.reload();
  await page.waitForSelector(offer, { timeout: 10_000 });
  await page.evaluate(() => {
    window.__in = [];
    const look = () => {
      const stands = document.querySelector('.simulation')?.dataset.stands;
      const tour = document.querySelector('.mg-tour');
      const now = [document.querySelector('.segments [aria-selected="true"]')?.id.slice(4), stands ?? '', tour ? (tour.dataset.tourStep === '-1' ? 'dims' : 'stop') : ''].filter(Boolean).join(' ');
      if (now !== window.__in.at(-1)) window.__in.push(now);
    };
    look();
    window.__inSeen = new MutationObserver(look);
    window.__inSeen.observe(document.body, { childList: true, subtree: true, attributes: true });
  });
  const from = await chosen();
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${card} [data-tour-count]:has-text("1 of 4")`, { timeout: 15_000 });
  await page.waitForSelector('.mg-tour[data-tour-step="0"]', { timeout: 15_000 });
  const way = await page.evaluate(() => (window.__inSeen.disconnect(), window.__in.filter((one) => !/ stop$/.test(one))));
  const over = await page.evaluate(() => {
    const [a, b] = ['.simulation', '#pane-prototype .prototype-frame'].map((one) => document.querySelector(one).getBoundingClientRect());
    return Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height));
  });
  said(from === 'seg-spec' && way.join(' > ').startsWith('spec > ') && /prototype coming > (prototype still > )?prototype still dims( > prototype playing dims)?$/.test(way.join(' > ')) && over < 1, `Enter shows it, a thing at a time: the prototype first, still; the copy exactly over it; the rest dimming; then the first stop (${JSON.stringify({ from, way, over })})`);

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

  // Left at its second step: the person is back at the spec they came from, and where it was left is the agent's.
  await page.waitForSelector('.mg-tour[data-tour-settled="1"]', { timeout: 15_000 });
  await page.keyboard.press('Escape');
  const gone = await page.waitForSelector('.simulation', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  const spec = (await page.locator('#seg-spec[aria-selected="true"]').count()) === 1;
  const left = await until(page, async () => (await window.panelState()).session.state.played[0], null, { timeout: 10_000 });
  said(gone && spec && left.version === 2 && left.how === 'left' && left.step === 1, `left at its second step, the person is back at the spec they came from and the step is kept (${JSON.stringify({ gone, spec, left })})`);
  said(await waitFor(() => agent?.printed.includes('left it at step 2 of 4 ("What is picked")')), "and the agent's wait says where it was left, by its step's title");

  // ▶ Play simulation beside the spec plays it again, from its start; it is not offered again. Played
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
