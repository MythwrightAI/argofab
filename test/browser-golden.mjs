// Layout: Golden ratio (decision 0039, card argofab-21), read from the boxes as drawn: with a question open that shows a
// preview beside its choices, at 1920×1080, 1440×900 and 1280×800, each proportion holds within a pixel. The steps column
// is as wide as its words need, from 200 px to 200·φ and within its 1 : φ² share of the window, and the stage the rest;
// the views' pill at the window's middle (decision 0042); the preview and its choices φ : 1 across the stage's content width; the
// question block's centre 1/φ² down the stage; the field 1/φ of the content width, centred under it. Usual is left to
// the rest of test/browser.mjs, which holds it as before.
//
// `goldenHeld` is called by test/browser.mjs with the look question open; `node test/golden.mjs` calls it too, and shoots
// both layouts at the three sizes into docs/shots/golden/.

import { heldAcross } from './browser-slides.mjs';
import { settled } from './rig.mjs';

const PHI = (1 + Math.sqrt(5)) / 2;
export const SIZES = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
];

/** Opens the panel at a size in a layout, the open question's preview drawn, the backdrop off so only the layout differs. */
export async function opened(browser, url, layout, [width, height]) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(30_000);
  await page.evaluate(() => localStorage.setItem('panel.background', 'none'));
  await page.goto(`${url}/?layout=${layout}`);
  await page.waitForSelector('.pane:not([hidden]) .slide.stage .q-visual iframe:not([hidden])');
  await page.mouse.move(1, height - 1);
  await settled(page);
  return page;
}

/** The boxes the proportions are read from, and what each should be. */
export function measure(page) {
  return page.evaluate((PHI) => {
    const pane = document.querySelector('.pane:not([hidden])');
    const box = (selector) => {
      const one = pane.querySelector(selector)?.getBoundingClientRect();
      return one ? { left: one.left, top: one.top, width: one.width, height: one.height, right: one.right, bottom: one.bottom } : null;
    };
    const W = innerWidth;
    // What the column's words need: its width with its least and most let go for a moment.
    const rail = pane.querySelector('.interview-rail > .steprail');
    rail.style.minWidth = '0';
    rail.style.maxWidth = 'none';
    const words = rail.getBoundingClientRect().width;
    rail.style.minWidth = '';
    rail.style.maxWidth = '';
    const column = box('.interview-rail > .steprail');
    const pill = document.querySelector('.session-head .segments').getBoundingClientRect();
    const stage = box('.interview-rail > .interview');
    const shows = box('.slide.stage .q-shows');
    const preview = box('.slide.stage .q-visual');
    const choices = box('.slide.stage .q-shows .options');
    const block = box('.slide.stage .card-choices');
    const field = box('.slides-foot');
    const content = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mg-content-width')) || 1080;
    // The stage's content width as moon glass lays it: the content's width, within the room ‹ and › (13 px gap, 36 px
    // button) and the page's margin (34 px) leave either side.
    const wide = Math.min(content, stage.width - 2 * (13 + 36 + 34));
    const share = W / (1 + PHI * PHI);
    const most = 200 * PHI;
    return {
      layout: document.documentElement.dataset.layout ?? 'usual',
      size: [W, innerHeight],
      folded: Boolean(document.querySelector('.rail-button')),
      column: { width: column.width, want: Math.max(200, Math.min(words, most, share)), words, share, most, left: column.left, ratio: stage.width / column.width, whole: column.width + stage.width, overflows: rail.scrollWidth > rail.clientWidth + 1 },
      pill: { centre: pill.left + pill.width / 2, want: W / 2 },
      content: { width: shows.width, want: wide },
      preview: { width: preview.width, choices: choices.width, want: choices.width * PHI, ratio: preview.width / choices.width, height: preview.height },
      question: { centre: block.top + block.height / 2 - stage.top, want: stage.height / (PHI * PHI), stage: stage.height, top: block.top, bottom: block.bottom },
      field: { width: field.width, want: wide / PHI, centre: field.left + field.width / 2, middle: shows.left + shows.width / 2, top: field.top - stage.top, page: field.top, at: (field.top - stage.top) / stage.height },
    };
  }, PHI);
}

/** Whether each proportion holds within a pixel, as one line each; `said(ok, line)` is the check's own. */
export function held(m, said) {
  const near = (x, y) => Math.abs(x - y) <= 1;
  const r = (n) => Math.round(n * 10) / 10;
  const at = `at ${m.size.join('×')}, Golden ratio:`;
  said(m.layout === 'golden' && !m.folded, `${at} the root says data-layout="golden" and the column stands beside the stage, not folded`);
  said(near(m.column.width, m.column.want) && near(m.column.left, 0) && near(m.column.whole, m.size[0]) && !m.column.overflows, `${at} the column ${r(m.column.width)} px: its words need ${r(m.column.words)}, held to 200..${r(m.column.most)} and its 1 : φ² share ${r(m.column.share)}; the stage the rest (${m.column.ratio.toFixed(3)} : 1)`);
  said(near(m.pill.centre, m.pill.want), `${at} the views' pill at the window's middle (${r(m.pill.centre)}, ${r(m.pill.want)})`);
  said(near(m.content.width, m.content.want), `${at} the preview and its choices span the content width, ${r(m.content.width)} px (${r(m.content.want)})`);
  said(near(m.preview.width, m.preview.want), `${at} the preview ${r(m.preview.width)} px to its choices' ${r(m.preview.choices)}, φ : 1 (${m.preview.ratio.toFixed(3)})`);
  said(near(m.question.centre, m.question.want), `${at} the question block's centre ${r(m.question.centre)} px down the stage's ${r(m.question.stage)}, 1/φ² is ${r(m.question.want)}`);
  said(near(m.field.width, m.field.want) && near(m.field.centre, m.field.middle), `${at} the field ${r(m.field.width)} px, 1/φ of the content width (${r(m.field.want)}), centred under it (${r(m.field.centre)} and ${r(m.field.middle)})`);
  said(m.question.bottom <= m.field.page + 1, `${at} the question block ends above the field (${r(m.question.bottom)} px, the field at ${r(m.field.page)})`);
}

/** With the look question open: Golden ratio at each size, its boxes held to its proportions. */
export async function goldenHeld(browser, url, said) {
  const measured = [];
  for (const size of SIZES) {
    const page = await opened(browser, url, 'golden', size);
    const m = await measure(page);
    held(m, said);
    measured.push(m);
    const across = await heldAcross({ page, shown: '.pane:not([hidden])' });
    said(across.slides >= 4 && across.held, `at ${size.join('×')}, Golden ratio: back to the first slide and home, the one composer and both chevrons keep their places (${JSON.stringify(across)})`);
    if (size === SIZES.at(-1)) await chosenInSettings(page, said);
    await page.close();
  }
  return measured;
}

/** The address's `?layout=golden` is kept as a choice and taken out of the address; Help and settings' Layout says it,
 *  and Usual and Golden ratio there change the page at once and are kept across a reload. */
export async function chosenInSettings(page, said) {
  const now = () => page.evaluate(() => ({ layout: document.documentElement.dataset.layout ?? 'usual', address: location.search, folded: Boolean(document.querySelector('.rail-button')) }));
  said((await now()).address === '', 'the address\'s ?layout=golden is kept as the choice and taken out of the address');
  const settings = async () => {
    // Help and settings from the column's foot, beside the stage under Golden ratio.
    await page.click('.pane:not([hidden]) .steprail .column-foot button');
    await page.click('.mg-dialog-section:has-text("Appearance")');
    await page.waitForSelector('.help-layout');
  };
  await settings();
  said((await page.getAttribute('[data-layout-choice="golden"]', 'aria-checked')) === 'true', 'Help and settings says Layout: Golden ratio');
  await page.click('[data-layout-choice="usual"]');
  const usual = await now();
  said(usual.layout === 'usual' && usual.folded && (await page.getAttribute('[data-layout-choice="usual"]', 'aria-checked')) === 'true', `Usual there puts the usual layout back at once, the column folded at this width as before (${JSON.stringify(usual)})`);
  await page.click('[data-layout-choice="golden"]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog', { state: 'detached' });
  await page.reload();
  await page.waitForSelector('.pane:not([hidden]) .slide.stage .q-visual');
  const again = await now();
  said(again.layout === 'golden' && !again.folded, `Golden ratio there is kept across a reload (${JSON.stringify(again)})`);
}
