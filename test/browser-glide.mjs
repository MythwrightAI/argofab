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
  // The glide it starts is kept, so it is read even where a busy machine let it finish before the check looked.
  await page.evaluate(() => {
    const glide = document.querySelector('.session-head .glide');
    const animate = glide.animate.bind(glide);
    glide.animate = (...args) => (window.__going = animate(...args));
  });
  await page.click('#seg-plan');
  const how = await page.evaluate(() => ({ motion: document.documentElement.dataset.motion, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, running: document.querySelector('.session-head .glide')?.getAnimations().length }));
  // Read by the glide's own clock, not the check's (a busy machine's round trips took longer than the glide): held at
  // 140 ms of it, read, and let go; then read once it has finished, within 400 ms of its own and 3 s of the page's.
  const midway = await page.evaluate(async () => {
    const glide = document.querySelector('.session-head .glide');
    const began = performance.now();
    while (!window.__going && performance.now() - began < 1_000) await new Promise((done) => requestAnimationFrame(done));
    const going = window.__going;
    if (!going) return { glide: { left: NaN }, to: { left: NaN } };
    going.pause();
    going.currentTime = 140;
    const box = glide.getBoundingClientRect();
    going.play();
    return { glide: { left: box.left }, to: { left: document.querySelector('#seg-plan').getBoundingClientRect().left }, ms: Number(going.effect.getTiming().duration) };
  });
  await page.evaluate(() => Promise.race([window.__going?.finished, new Promise((done) => setTimeout(done, 3_000))]));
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
