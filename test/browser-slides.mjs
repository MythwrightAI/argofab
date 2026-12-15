// The slides held in place (the owner, 2026-12-12, at 1620×885: "when I click through the objectives, the composer and
// interview content seem to creep upwards"): clicked through ‹ and › many times, each slide comes back where it was,
// field and content alike; no slide's content rises above the views' pill (its bottom and 24 px); and in the column only
// the objective of the slide in view is highlighted, after clicking through it and moving on by the keys.

import { settled } from './rig.mjs';

/** Where the slide in view stands: its id, its content's top, the field's top, the pill's bottom, the body's scroll. */
function where(page, shown) {
  return page.evaluate((shown) => {
    const pane = document.querySelector(shown);
    const slide = pane.querySelector('.slides-track .slide.is-here');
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
  await page.click(`${shown} .mg-stage-nav.is-${side}:not(:disabled)`);
  await page.waitForTimeout(60);
  await settled(page);
}

/** What must not move between slides: the chevrons' middles, the field's box, and the pill; and how far over the
 *  agent's line the slide's content ends (argofab-91). */
function fixed(page, shown) {
  return page.evaluate((shown) => {
    const pane = document.querySelector(shown);
    const slide = pane.querySelector('.slides-track .slide.is-here');
    const range = document.createRange();
    range.selectNodeContents(slide);
    const middle = (one) => { if (!one) return null; const box = one.getBoundingClientRect(); return { x: Math.round((box.left + box.width / 2) * 10) / 10, y: Math.round((box.top + box.height / 2) * 10) / 10 }; };
    const field = pane.querySelector('.slides-field').getBoundingClientRect();
    const upper = pane.querySelector('.slides-track > .mg-stage-slide[data-place="here"]');
    const line = upper.getBoundingClientRect().top + parseFloat(getComputedStyle(upper).paddingTop);
    const row = pane.querySelector('.slides-foot .mg-composer-row')?.getBoundingClientRect();
    // What of the slide is drawn where, cut by the slide's own box: none of it may be under a chevron.
    const stage = upper.getBoundingClientRect();
    const drawn = [...slide.querySelectorAll('.option, .q-visual, .card-question, .past-said-words, .past-change, .card-why, img')].map((one) => one.getBoundingClientRect()).filter((box) => box.width && box.top < stage.bottom);
    const over = (chevron) => drawn.some((box) => box.left < chevron.right && box.right > chevron.left && box.top < chevron.bottom && Math.min(box.bottom, stage.bottom) > chevron.top);
    const before = pane.querySelector('.mg-stage-nav.is-before:not(:disabled)')?.getBoundingClientRect();
    const after = pane.querySelector('.mg-stage-nav.is-after:not(:disabled)')?.getBoundingClientRect();
    return {
      line: Math.round(line),
      // The chevrons' distance from the field's edges, how far their middles stand over the composer's top line, and
      // whether anything of the slide is under one; `wide`, the slide's content being wider than the field.
      gaps: [before ? Math.round(field.left - before.right) : null, after ? Math.round(after.left - field.right) : null],
      rise: row ? [before, after].filter(Boolean).map((box) => Math.round(row.top - (box.top + box.bottom) / 2)) : [],
      under: [before, after].filter(Boolean).some((box) => over(box) || (row && row.left < box.right && row.right > box.left && row.top < box.bottom && row.bottom > box.top)),
      wide: drawn.some((box) => box.right > field.right + 1),
      id: slide.dataset.slide,
      first: Math.round(range.getBoundingClientRect().top * 10) / 10,
      over: Math.round((field.top - slide.querySelector('.stage-inner, .slide-inner').getBoundingClientRect().bottom) * 10) / 10,
      pictured: Boolean(slide.querySelector('.q-shows')),
      before: middle(pane.querySelector('.mg-stage-nav.is-before:not(:disabled)')),
      after: middle(pane.querySelector('.mg-stage-nav.is-after:not(:disabled)')),
      field: `${Math.round(field.top)},${Math.round(field.height)}`,
      // The one composer (argofab-71): its box, and how many are drawn in the pane, on whichever slide.
      composer: row ? [row.left, row.top, row.width, row.height].map(Math.round).join(',') : '',
      composers: [...pane.querySelectorAll('.mg-composer-row')].filter((one) => one.getBoundingClientRect().width && getComputedStyle(one).visibility !== 'hidden').length,
      pill: Math.round(document.querySelector('.session-head .segments').getBoundingClientRect().bottom),
    };
  }, shown);
}

/** Walks back to the first slide and home again: the composer's box and both chevrons, the same on every one. */
export async function heldAcross({ page, shown }) {
  const all = [await fixed(page, shown)];
  for (const side of ['before', 'after'])
    while ((await page.locator(`${shown} .mg-stage-nav.is-${side}:not(:disabled)`).count()) > 0) {
      await step(page, shown, side);
      all.push(await fixed(page, shown));
    }
  const one = (side) => new Set(all.map((each) => each[side] && `${Math.round(each[side].x)},${Math.round(each[side].y)}`).filter(Boolean));
  const boxes = new Set(all.map((each) => `${each.composer} ×${each.composers}`));
  return { slides: new Set(all.map((each) => each.id)).size, held: !all.some((each) => each.under) && boxes.size === 1 && all[0].composers === 1 && one('before').size === 1 && one('after').size <= 1, boxes: [...boxes], before: [...one('before')], after: [...one('after')] };
}

/**
 * The stage holds still (the owner, 2026-12-13, at 1135×656): across every slide, after each has settled, the chevrons'
 * middles and the field's box are the same within 1 px, and each slide's content ends 56 px over the agent's line, one
 * too tall for that, or with a picture, taking the rest of the stage, then scrolling in it (argofab-91); and midway through a move nothing
 * outside the stage has moved.
 */
async function stageHolds({ page, said, shown }) {
  // The narrowest leaves no room beside the field: the chevrons stand in the page's margin, over neither.
  for (const [width, height] of [[820, 760], [1135, 656], [1593, 825], [1620, 885], [1920, 1080]]) {
    const narrow = width < 860;
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await settled(page);
    while ((await page.locator(`${shown} .mg-stage-nav.is-before:not(:disabled)`).count()) > 0) await step(page, shown, 'before');
    const all = [await fixed(page, shown)];
    const moved = [];
    const go = async (side) => {
      const was = await fixed(page, shown);
      await page.click(`${shown} .mg-stage-nav.is-${side}:not(:disabled)`);
      await page.waitForTimeout(200);
      const midway = await fixed(page, shown);
      if (midway.field !== was.field || midway.pill !== was.pill) moved.push(`midway to the slide ${side}, the field ${was.field}→${midway.field}`);
      await settled(page);
      all.push(await fixed(page, shown));
    };
    while ((await page.locator(`${shown} .mg-stage-nav.is-after:not(:disabled)`).count()) > 0) await go('after');
    while ((await page.locator(`${shown} .mg-stage-nav.is-before:not(:disabled)`).count()) > 0) await go('before');
    const near = (a, b) => Math.abs(a - b) <= 1;
    const ends = all.map((one) => one.over);
    const low = all.every((one) => near(one.over, 56) || (one.over < 56 && (one.pictured || one.first <= one.line + 26)));
    const fields = new Set(all.map((one) => one.field));
    const sides = (side) => all.map((one) => one[side]).filter(Boolean);
    const still = (points) => points.every((one) => near(one.x, points[0].x) && near(one.y, points[0].y));
    const boxes = new Set(all.map((one) => `${one.composer} ×${one.composers}`));
    const same = low && fields.size === 1 && boxes.size === 1 && all[0].composers === 1 && still(sides('before')) && still(sides('after'));
    if (narrow) said(all.every((one) => !one.under), `at ${width}x${height}, with no room beside the field, the chevrons stand over neither it nor a slide's content (${all[0].gaps.join(', ')} px from the field's edges)`);
    const placed = all.every((one) => one.line - one.pill >= 28 && one.gaps.every((gap) => gap === null || (gap >= 24 && gap <= 28)) && one.rise.every((rise) => rise >= 22 && rise <= 26) && !one.under);
    if (!narrow) said(placed && all.some((one) => one.wide), `at ${width}x${height}, the first line stands at least 28 px under the pill (${all[0].line - all[0].pill}), and the chevrons 24 to 28 px outside the field (${[...new Set(all.flatMap((one) => one.gaps))].join(', ')}), their middles over the composer's top line (${[...new Set(all.flatMap((one) => one.rise))].join(', ')} px), with nothing of a slide under one, the ones wider than the field too (${all.filter((one) => one.under).map((one) => one.id).join(', ') || 'none'}; ${new Set(all.filter((one) => one.wide).map((one) => one.id)).size} wider)`);
    said(all.length > 4 && same && !moved.length, `at ${width}x${height}, across ${new Set(all.map((one) => one.id)).size} slides the content ends 56 px over the agent's line or fills the stage (${[...new Set(ends)].join(', ')}), the chevrons' middles, the field's box (${[...fields].join(' | ')}) and the one composer's (${[...boxes].join(' | ')}) stay put, back to the first slide too, and midway through a move nothing outside the stage moves${moved.length ? `; ${moved.slice(0, 2).join('; ')}` : ''}`);
  }
}

/**
 * Each question's type as it should be, slide by slide, at the owner's size and in their small window (the owner,
 * 2026-12-13): the size the stylesheet gives a question (last.css: it reads as a question, not a headline), measured on
 * a question of the same slide set apart from the fitting, and a step smaller (0.86) only on a fitted slide. A question
 * placed into a slide already fitted, which moon glass 0.36 set smaller still, is held to the same.
 */
async function questionsMeasure({ page, said, shown }) {
  for (const [width, height] of [[1920, 1080], [1000, 605]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await settled(page);
    while ((await page.locator(`${shown} .mg-stage-nav.is-before:not(:disabled)`).count()) > 0) await step(page, shown, 'before');
    const seen = [];
    for (;;) {
      seen.push(await page.evaluate((shown) => {
        const slide = document.querySelector(`${shown} .slides-track > .mg-stage-slide[data-place="here"]`);
        const question = slide?.querySelector('.card-question');
        if (!question) return null;
        // The same element unfitted, beside it: what the stylesheet says a question is here.
        const twin = document.createElement(question.tagName);
        twin.className = 'card-question';
        twin.textContent = 'A';
        question.parentElement.append(twin);
        const natural = parseFloat(getComputedStyle(twin).fontSize);
        twin.remove();
        const round = (value) => Math.round(value * 10) / 10;
        return { id: slide.querySelector('.slide')?.dataset.slide ?? slide.dataset.slide, size: round(parseFloat(getComputedStyle(question).fontSize)), natural: round(natural), fit: Number(slide.dataset.fit ?? 0) };
      }, shown));
      if ((await page.locator(`${shown} .mg-stage-nav.is-after:not(:disabled)`).count()) === 0) break;
      await step(page, shown, 'after');
    }
    const asked = seen.filter(Boolean);
    const wrong = asked.filter((one) => Math.abs(one.size - (one.fit ? one.natural * 0.86 : one.natural)) > 0.5);
    said(asked.length >= 3 && !wrong.length, `at ${width}x${height}, every question at the stylesheet's size, a step smaller only where its slide is fitted (${asked.map((one) => `${one.id} ${one.size}${one.fit ? ` fit ${one.fit} of ${one.natural}` : ''}`).join(', ')})`);
  }
}

export async function slidesHold({ page, said, shown }) {
  await stageHolds({ page, said, shown });
  await questionsMeasure({ page, said, shown });
  for (const [width, height, trips] of [[1620, 885, 20], [1275, 800, 6]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    while ((await page.locator(`${shown} .mg-stage-nav.is-before:not(:disabled)`).count()) > 0) await step(page, shown, 'before');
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
      while ((await page.locator(`${shown} .mg-stage-nav.is-after:not(:disabled)`).count()) > 0) {
        await step(page, shown, 'after');
        await look();
      }
      while ((await page.locator(`${shown} .mg-stage-nav.is-before:not(:disabled)`).count()) > 0) {
        await step(page, shown, 'before');
        await look();
      }
    }
    said(slides >= 4 && !moved.length, `at ${width}x${height}, ${trips} round trips through ${slides} slides by ‹ and ›: each comes back where it was, field and content alike${moved.length ? `; moved: ${moved.slice(0, 3).join('; ')}` : ''}`);
    said(!over.length, `at ${width}x${height}, no slide's content rises above the views' pill and 24 px${over.length ? `; over it: ${over.slice(0, 3).join('; ')}` : ''}`);
  }

  // A past question answered by a choice alone shows no words; one with words shows them.
  const fields = await page.evaluate((shown) => ['q-q1', 'q-q2'].map((id) => document.querySelectorAll(`${shown} [data-slide="${id}"] .past-said-words`).length), shown);
  said(fields[0] === 0 && fields[1] === 1, `a past question answered by a choice alone shows no words, one answered with words shows them (${fields.join(', ')})`);

  // A window too short for the long question: it goes a type step smaller, then three lines with "more", never up
  // under the pill; "more" opens it whole.
  await page.setViewportSize({ width: 1275, height: 460 });
  // The stage measures its fit again once a resize has rested.
  await page.waitForTimeout(300);
  await settled(page);
  while ((await page.locator(`${shown} .slides-track .slide.is-here[data-slide="q-q2"]`).count()) === 0) {
    const side = (await page.evaluate((shown) => { const ids = [...document.querySelectorAll(`${shown} .slides-track .slide`)].map((one) => one.dataset.slide); return ids.indexOf('q-q2') < ids.indexOf(document.querySelector(`${shown} .slides-track .slide.is-here`).dataset.slide); }, shown)) ? 'before' : 'after';
    await step(page, shown, side);
  }
  await page.waitForTimeout(200);
  const short = await where(page, shown);
  const here = `${shown} .slides-track > .mg-stage-slide[data-place="here"]`;
  const clamped = (await page.locator(`${here}[data-fit="2"]`).count()) === 1 && (await page.locator(`${here} .card-question + .mg-more`).isVisible());
  const how = await page.evaluate((here) => { const slide = document.querySelector(here); const body = slide.closest('.slides-body'); return { fit: slide.dataset.fit ?? '0', scroll: body.scrollHeight - body.clientHeight }; }, here);
  said(clamped && short.content >= short.pill + 23, `at 1275x460, the long question is made smaller and clamped with "more", under the pill (content at ${short.content}, the pill's foot at ${short.pill}; ${JSON.stringify(how)})`);
  if (clamped) {
    await page.click(`${here} .card-question + .mg-more`);
    said((await page.locator(`${here} .card-question[data-opened]`).count()) === 1, '"more" opens the question whole');
  }

  // Through the column's objectives by clicks, as the owner did, 20 times round, inline (1920×1080) and in the drawer
  // (1620×885, where the column folds): each slide comes back where it was; then on by the keys, the pointer gone from
  // the column: one highlighted item, the slide in view's.
  for (const [width, height] of [[1920, 1080], [1620, 885]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await settled(page);
    const folded = (await page.locator('.rail-button').count()) > 0;
    // Folded, the drawer closes as an objective is chosen in it: it is opened again for each.
    const open = async () => {
      if (!folded || (await page.locator('#mg-drawer-column.is-shown').count())) return;
      await page.click('.rail-button');
      await page.waitForSelector('#mg-drawer-column.is-shown .steprail .mg-outline-tree');
      await settled(page);
    };
    await open();
    const column = folded ? '#mg-drawer-column' : `${shown} .interview-rail > .steprail`;
    const steps = await page.locator(`${column} .mg-outline-line:not([data-kind])`).evaluateAll((all) => all.map((one) => one.dataset.line));
    const first = {};
    const moved = [];
    for (let round = 0; round < 20; round += 1) {
      for (const one of steps) {
        await open();
        await page.click(`${column} .mg-outline-line[data-line="${one}"]`);
        await page.waitForTimeout(60);
        await settled(page);
        const now = await where(page, shown);
        const was = first[now.id];
        if (!was) first[now.id] = now;
        else if (Math.abs(was.content - now.content) > 1 || Math.abs(was.field - now.field) > 1) moved.push(`${now.id}: content ${was.content}→${now.content}, field ${was.field}→${now.field}, scroll ${was.scroll}→${now.scroll}`);
      }
    }
    said(steps.length >= 3 && !moved.length, `at ${width}x${height}, 20 times through the ${steps.length} objectives by clicks in the column${folded ? "'s drawer" : ''}: each slide comes back where it was${moved.length ? `; moved: ${moved.slice(0, 3).join('; ')}` : ''}`);
    // What looks chosen: a fill or the straight accent bar; the keyboard's focus ring alone is not.
    const lit = () =>
      page.evaluate((column) =>
        [...document.querySelectorAll(`${column} :is(.mg-outline-line:not([data-kind]), .column-item, .column-name)`)]
          .filter((one) => {
            const style = getComputedStyle(one);
            return style.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(style.backgroundColor) || /inset/.test(style.boxShadow);
          })
          .map((one) => one.textContent.trim().slice(0, 24)),
      column);
    for (const by of folded ? ['keys'] : ['keys', 'chevrons']) {
      await open();
      await page.click(`${column} .mg-outline-line[data-line="${steps.at(-1)}"]`);
      await settled(page);
      if (by === 'keys') {
        await page.mouse.move(width - 40, height / 2);
        await page.keyboard.press('ArrowLeft');
        await settled(page);
        await page.keyboard.press('ArrowLeft');
      } else {
        await page.click(`${shown} .mg-stage-nav.is-before:not(:disabled)`);
        await settled(page);
        await page.click(`${shown} .mg-stage-nav.is-before:not(:disabled)`);
        await page.mouse.move(width - 40, height - 40);
      }
      await settled(page);
      await open();
      await page.waitForTimeout(400);
      const seen = await lit();
      said(seen.length === 1, `at ${width}x${height}, an objective clicked and then moved on from by the ${by} leaves one item looking chosen in the column, the slide in view's (${seen.join(', ') || 'none'})`);
    }
    if (folded) {
      await page.keyboard.press('Escape');
      await page.waitForSelector('#mg-drawer-column', { state: 'detached' }).catch(() => {});
    }
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
}

/**
 * Where the interview stands with no question open (the owner, 2026-12-15, at 1919×1079: the message and the composer
 * "should be much closer together"): its short group ends 56 px over the agent's line, at each size, and the two
 * together stand about the middle of the window (lower in a short one, where a picture needs the room over it).
 */
export async function statusLow({ page, said, shown, what }) {
  const placed = [];
  for (const [width, height] of [[1593, 825], [1135, 656], [1255, 870], [1919, 1079]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    await settled(page);
    placed.push(await page.evaluate(({ shown, size }) => {
      const pane = document.querySelector(shown);
      const line = pane.querySelector('.slides-field').getBoundingClientRect().top;
      const composer = pane.querySelector('.slides-foot .mg-composer-row').getBoundingClientRect();
      const kids = [...pane.querySelectorAll('.slides-track .slide.is-here.is-status .stage-inner > *')].map((one) => one.getBoundingClientRect()).filter((box) => box.height > 0);
      const top = Math.min(...kids.map((box) => box.top));
      const bottom = Math.max(...kids.map((box) => box.bottom));
      return { size, over: Math.round(line - bottom), middle: Math.round(((top + composer.bottom) / 2 / innerHeight) * 100) };
    }, { shown, size: `${width}x${height}` }));
  }
  said(placed.every((one) => Math.abs(one.over - 56) <= 1 && one.middle >= 42 && one.middle <= (one.size === '1135x656' ? 65 : 60)), `${what}: its group ends 56 px over the agent's line, and with the composer stands about the window's middle (${placed.map((one) => `${one.size} ${one.over} px, ${one.middle}% down`).join(', ')})`);
}

/** How far the composer stands from its place: under the front screen's (`frontTop`, by window size) by the room a picture
 *  takes, or lower in a short window, where three choices and a picture have 390 px from the first line, or what the window has. */
export const offPlaceIn = (page, frontTop) => async (top, size, height) => {
  const lower = Math.min(0.04 * height, 200);
  const room = await page.evaluate(() => {
    const stage = document.querySelector('.pane:not([hidden]) .slides-track');
    return stage.clientHeight - parseFloat(getComputedStyle(stage.querySelector('[data-place="here"]')).paddingTop);
  });
  return room <= 391 && top >= frontTop[size] + lower - 4 ? 0 : Math.round(Math.abs(top - frontTop[size] - lower));
};

/** The composer's box at one window size, question after question, one with a picture among them (argofab-74): it has one
 *  place through the whole interview. `at` reads it with a question open, `end` says whether it ever moved. */
export function composerHeld({ page, said, shown }) {
  const boxes = {};
  return {
    at: async (asked) => {
      const was = page.viewportSize();
      await page.setViewportSize({ width: 1255, height: 870 });
      await settled(page);
      boxes[asked] = await page.evaluate((shown) => {
        const box = document.querySelector(`${shown} .slides-field-home .mg-composer-row`).getBoundingClientRect();
        return `${[box.left, box.top, box.width, box.height].map(Math.round).join()}${document.querySelector(`${shown} .slide.stage .q-visual`) ? ' picture' : ''}`;
      }, shown);
      await page.setViewportSize(was);
      await settled(page);
    },
    end: () => {
      const all = Object.values(boxes);
      const places = new Set(all.map((one) => one.replace(' picture', '')));
      said(all.length === 4 && places.size === 1 && all.some((one) => one.endsWith('picture')) && all.some((one) => !one.endsWith('picture')), `the composer stands in one place from question to question, with a picture and without (${JSON.stringify(boxes)})`);
    },
  };
}
