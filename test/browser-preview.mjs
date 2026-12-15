// A question's preview larger, its choices narrower in one column (card argofab-22), called by
// test/browser-palette.mjs on the look question, Dark chosen, its editor drawn from a template: at 1920, 1440 and 1280 wide the
// preview takes most of the row (it took 1.25 parts of 2.25 before, about 55%), the field stays in sight under it, the
// choices are one column, and a choice too long for it ends in an ellipsis, its whole words in a tip and its name.
// A shot at each width goes to target/shots/15-preview-<width>.png.

import { join } from 'node:path';
import { settled } from './rig.mjs';

const SIZES = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
];
/** The least share of the row the preview takes beside its choices now. */
const LEAST_SHARE = 0.68;
const LONG = 'Follow the system, as the computer it runs on is set from morning to evening';

export async function previewLarger({ page, said, shown, shots }) {
  const slide = `${shown} .slide.stage`;
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await settled(page);
    const seen = await page.evaluate((slide) => {
      const box = (selector) => document.querySelector(`${slide} ${selector}`)?.getBoundingClientRect();
      const row = box('.q-shows');
      const preview = box('.q-preview');
      const options = box('.options');
      const field = document.querySelector('.pane:not([hidden]) .slides-foot .mg-composer-row')?.getBoundingClientRect();
      const lefts = new Set([...document.querySelectorAll(`${slide} .options .option`)].map((one) => Math.round(one.getBoundingClientRect().left)));
      if (!row || !preview || !options || !field) return null;
      return {
        share: Math.round((preview.width / row.width) * 100) / 100,
        preview: `${Math.round(preview.width)}x${Math.round(preview.height)}`,
        choices: Math.round(options.width),
        beside: preview.right <= options.left + 1,
        columns: lefts.size,
        under: Math.round(field.top - preview.bottom),
        fieldFoot: Math.round(field.bottom),
        window: innerHeight,
        // The stage fades its edges only where a slide is too tall for it: the preview must be whole.
        whole: !document.querySelector('.pane:not([hidden]) .slides-track[data-overflowing]'),
      };
    }, slide);
    said(Boolean(seen?.beside && seen.share >= LEAST_SHARE && seen.columns === 1), `at ${width}x${height}, the preview takes ${Math.round((seen?.share ?? 0) * 100)}% of the row beside one narrow column of choices (${JSON.stringify(seen)})`);
    said(Boolean(seen && seen.under >= 0 && seen.whole && seen.fieldFoot <= seen.window), `at ${width}x${height}, the preview is whole, the field under it and in sight (its foot at ${seen?.fieldFoot} of ${seen?.window})`);
    await page.screenshot({ path: join(shots, `15-preview-${width}.png`) });
  }

  // A choice too long for the column: one line ending in …, its words whole in a tip as it is pointed at, and its name.
  const long = `${slide} button.option:has-text("Follow the system")`;
  const cut = await page.locator(long).evaluate((one) => {
    const text = one.querySelector('.option-text');
    return { cut: text.scrollWidth > text.clientWidth, ending: getComputedStyle(text).textOverflow, lines: Math.round(text.getBoundingClientRect().height / parseFloat(getComputedStyle(text).lineHeight || '20')), tip: one.dataset.tip ?? '' };
  });
  said(cut.cut && cut.ending === 'ellipsis' && cut.tip === LONG, `a long choice ends in an ellipsis on one line, its words in its tip (${JSON.stringify(cut)})`);
  await page.hover(long);
  const tipped = await page.waitForSelector(`.mg-tip:has-text("${LONG}")`, { timeout: 5_000 }).then(() => true, () => false);
  said(tipped, 'pointed at, it shows its whole words');
  said((await page.getByRole('radio', { name: LONG, exact: true }).count()) === 1, 'and a screen reader hears them whole');
  const short = await page.locator(`${slide} button.option:has(.option-text:text-is("Dark"))`).evaluate((one) => one.dataset.tip ?? null);
  said(short === null, 'a choice that fits has no tip');
  await page.mouse.move(0, 0);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settled(page);
}
