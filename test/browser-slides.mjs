// The slides held in place (the owner, 2026-12-12, at 1620×885: "when I click through the objectives, the composer and
// interview content seem to creep upwards"): clicked through ‹ and › many times, each slide comes back where it was,
// field and content alike; no slide's content rises above the views' pill (its bottom and 24 px); and in the column only
// the objective of the slide in view is highlighted, after clicking through it and moving on by the keys.

import { settled } from './rig.mjs';

/** Where the slide in view stands: its id, its content's top, the field's top, the pill's bottom, the body's scroll. */
function where(page, shown) {
  return page.evaluate((shown) => {
    const pane = document.querySelector(shown);
    const slide = pane.querySelector('.slides-track > .slide.is-here');
    const range = document.createRange();
    range.selectNodeContents(slide);
    const foot = pane.querySelector('.slides-foot > *');
    return {
      id: slide.dataset.slide,
      content: Math.round(range.getBoundingClientRect().top * 10) / 10,
      field: Math.round(foot.getBoundingClientRect().top * 10) / 10,
      pill: Math.round(document.querySelector('.session-head .segments').getBoundingClientRect().bottom * 10) / 10,
      scroll: pane.querySelector('.slides-body').scrollTop,
    };
  }, shown);
}

/** Clicks a chevron and waits for the slide it brings to have settled. */
async function step(page, shown, side) {
  await page.click(`${shown} .slides-step.is-${side}`);
  await page.waitForTimeout(60);
  await settled(page);
}

export async function slidesHold({ page, said, shown }) {
  for (const [width, height, trips] of [[1620, 885, 20], [1275, 800, 6]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    while ((await page.locator(`${shown} .slides-step.is-before`).count()) > 0) await step(page, shown, 'before');
    const first = {};
    const moved = [];
    const over = [];
    let slides = 0;
    const look = async () => {
      const now = await where(page, shown);
      if (now.content < now.pill + 24 - 1) over.push(`${now.id} at ${now.content} under ${now.pill}`);
      const was = first[now.id];
      if (!was) {
        first[now.id] = now;
        slides += 1;
      } else if (Math.abs(was.content - now.content) > 1 || Math.abs(was.field - now.field) > 1) moved.push(`${now.id}: content ${was.content}→${now.content}, field ${was.field}→${now.field}, scroll ${was.scroll}→${now.scroll}`);
    };
    await look();
    for (let trip = 0; trip < trips; trip += 1) {
      while ((await page.locator(`${shown} .slides-step.is-after`).count()) > 0) {
        await step(page, shown, 'after');
        await look();
      }
      while ((await page.locator(`${shown} .slides-step.is-before`).count()) > 0) {
        await step(page, shown, 'before');
        await look();
      }
    }
    said(slides >= 4 && !moved.length, `at ${width}x${height}, ${trips} round trips through ${slides} slides by ‹ and ›: each comes back where it was, field and content alike${moved.length ? `; moved: ${moved.slice(0, 3).join('; ')}` : ''}`);
    said(!over.length, `at ${width}x${height}, no slide's content rises above the views' pill and 24 px${over.length ? `; over it: ${over.slice(0, 3).join('; ')}` : ''}`);
  }

  // A past question answered by a choice alone shows no field for words; one with words shows them.
  const fields = await page.evaluate((shown) => ['q-q1', 'q-q2'].map((id) => document.querySelectorAll(`${shown} [data-slide="${id}"] .past-field`).length), shown);
  said(fields[0] === 0 && fields[1] === 1, `a past question answered by a choice alone draws no field for words, one answered with words draws them (${fields.join(', ')})`);

  // A window too short for the long question: it goes a type step smaller, then three lines with "more", never up
  // under the pill; "more" opens it whole.
  await page.setViewportSize({ width: 1275, height: 460 });
  await settled(page);
  while ((await page.locator(`${shown} .slides-track > .slide.is-here[data-slide="q-q2"]`).count()) === 0) {
    const side = (await page.evaluate((shown) => { const ids = [...document.querySelectorAll(`${shown} .slides-track > .slide`)].map((one) => one.dataset.slide); return ids.indexOf('q-q2') < ids.indexOf(document.querySelector(`${shown} .slides-track > .slide.is-here`).dataset.slide); }, shown)) ? 'before' : 'after';
    await step(page, shown, side);
  }
  await page.waitForTimeout(200);
  const short = await where(page, shown);
  const clamped = (await page.locator(`${shown} .slides.is-clamped`).count()) === 1 && (await page.locator(`${shown} .slide.is-here .q-more`).isVisible());
  const how = await page.evaluate((shown) => { const slides = document.querySelector(`${shown} .slides`); const body = slides.querySelector('.slides-body'); return { classes: slides.className.replace(/\s+/g, ' ').trim(), scroll: body.scrollHeight - body.clientHeight }; }, shown);
  said(clamped && short.content >= short.pill + 23, `at 1275x460, the long question is made smaller and clamped with "more", under the pill (content at ${short.content}, the pill's foot at ${short.pill}; ${JSON.stringify(how)})`);
  if (clamped) {
    await page.click(`${shown} .slide.is-here .q-more`);
    said((await page.locator(`${shown} .slides.is-expanded`).count()) === 1, '"more" opens the question whole');
  }

  // Through the column's objectives by clicks, as the owner did, 20 times round, inline (1920×1080) and in the drawer
  // (1620×885, where the column folds): each slide comes back where it was; then on by the keys, the pointer gone from
  // the column: one highlighted item, the slide in view's.
  for (const [width, height] of [[1920, 1080], [1620, 885]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    const folded = (await page.locator('.rail-button').count()) > 0;
    // Folded, the drawer closes as an objective is chosen in it: it is opened again for each.
    const open = async () => {
      if (!folded || (await page.locator('#mg-drawer-column.is-shown').count())) return;
      await page.click('.rail-button');
      await page.waitForSelector('#mg-drawer-column.is-shown .steprail-list');
      await settled(page);
    };
    await open();
    const column = folded ? '#mg-drawer-column' : `${shown} .interview-rail > .steprail`;
    const steps = await page.locator(`${column} :is(.steprail-start, .steprail-list button)`).evaluateAll((all) => all.map((one) => one.dataset.step));
    const first = {};
    const moved = [];
    for (let round = 0; round < 20; round += 1) {
      for (const one of steps) {
        await open();
        await page.click(`${column} [data-step="${one}"]`);
        await page.waitForTimeout(60);
        await settled(page);
        const now = await where(page, shown);
        const was = first[now.id];
        if (!was) first[now.id] = now;
        else if (Math.abs(was.content - now.content) > 1 || Math.abs(was.field - now.field) > 1) moved.push(`${now.id}: content ${was.content}→${now.content}, field ${was.field}→${now.field}, scroll ${was.scroll}→${now.scroll}`);
      }
    }
    said(steps.length >= 3 && !moved.length, `at ${width}x${height}, 20 times through the ${steps.length} objectives by clicks in the column${folded ? "'s drawer" : ''}: each slide comes back where it was${moved.length ? `; moved: ${moved.slice(0, 3).join('; ')}` : ''}`);
    await open();
    await page.click(`${column} [data-step="${steps.at(-1)}"]`);
    await settled(page);
    await page.mouse.move(width - 40, height / 2);
    await page.keyboard.press('ArrowLeft');
    await settled(page);
    await page.keyboard.press('ArrowLeft');
    await settled(page);
    await open();
    await page.waitForTimeout(400);
    const lit = await page.evaluate((column) =>
      [...document.querySelectorAll(`${column} :is(.steprail-list button, .steprail-start, .column-item, .column-name)`)]
        .filter((one) => {
          const style = getComputedStyle(one);
          return style.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(style.backgroundColor) || style.boxShadow !== 'none';
        })
        .map((one) => one.textContent.trim().slice(0, 24)),
    column);
    said(lit.length === 1, `at ${width}x${height}, clicking through the objectives and moving on by the keys leaves one highlighted item in the column, the slide in view's (${lit.join(', ') || 'none'})`);
    if (folded) {
      await page.keyboard.press('Escape');
      await page.waitForSelector('#mg-drawer-column', { state: 'detached' }).catch(() => {});
    }
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
}
