// The views' pill: its one chosen pane glides from the segment chosen before to the one chosen now (the owner,
// 2026-12-13), between the two at about 140 ms and on the new one by 400 ms; at once with animations off.

/** The glide's box and a segment's, in the page. */
const boxes = (page, id) =>
  page.evaluate((id) => {
    const at = (one) => { const box = one.getBoundingClientRect(); return { left: box.left, width: box.width }; };
    return { glide: at(document.querySelector('.session-head .glide')), to: at(document.querySelector(`#seg-${id}`)) };
  }, id);

export async function pillGlides({ page, said }) {
  await page.click('#seg-spec');
  await page.waitForTimeout(500);
  const from = (await boxes(page, 'spec')).to;
  await page.click('#seg-plan');
  const how = await page.evaluate(() => ({ motion: document.documentElement.dataset.motion, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, running: document.querySelector('.session-head .glide')?.getAnimations().length }));
  await page.waitForTimeout(140);
  const midway = await boxes(page, 'plan');
  await page.waitForTimeout(260);
  const there = await boxes(page, 'plan');
  const between = midway.glide.left > Math.min(from.left, midway.to.left) + 1 && midway.glide.left < Math.max(from.left, midway.to.left) - 1;
  const landed = Math.abs(there.glide.left - there.to.left) <= 1 && Math.abs(there.glide.width - there.to.width) <= 1;
  said(between && landed, `the pill's chosen pane glides from Design to Plan: between the two at 140 ms (${midway.glide.left.toFixed(1)}, from ${from.left.toFixed(1)} to ${midway.to.left.toFixed(1)}), on Plan by 400 ms (${there.glide.left.toFixed(1)}, ${there.glide.width.toFixed(1)} wide; ${JSON.stringify(how)})`);
  await page.keyboard.press('Alt+a');
  await page.click('#seg-spec');
  await page.waitForTimeout(40);
  const now = await boxes(page, 'spec');
  said(Math.abs(now.glide.left - now.to.left) <= 1, `with animations off it is on the new segment at once (${now.glide.left.toFixed(1)} against ${now.to.left.toFixed(1)})`);
  await page.keyboard.press('Alt+a');
  await page.click('#seg-plan');
  await page.waitForTimeout(500);
}
