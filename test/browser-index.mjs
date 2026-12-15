// The column on Design is the spec's index (argofab-43), called by browser.mjs with the spec's first version shown: its
// headings and no objectives, the one in view marked and the mark on it as the page scrolls, a press and Enter going to
// a section; nothing between the project's name and the index (argofab-92).

/** The index's line names, the headings the page draws, the line in view, and where the mark and that line stand. */
const read = (shown) => ({
  names: [...document.querySelectorAll(`${shown} .spec-index .mg-outline-line .mg-outline-name`)].map((one) => one.textContent.trim()),
  headings: [...document.querySelectorAll(`${shown} .spec-page [data-section]`)].map((one) => one.textContent.trim()),
  objectives: document.querySelectorAll(`${shown} .spec-index .mg-outline-line[data-line="start"], ${shown} .spec-index .mg-outline-line-section`).length,
  inView: [...document.querySelectorAll(`${shown} .spec-index .mg-outline-line.is-in-view .mg-outline-name`)].map((one) => one.textContent.trim()),
  mark: (() => {
    const mark = document.querySelector(`${shown} .spec-index-mark`);
    const line = document.querySelector(`${shown} .spec-index .mg-outline-line.is-in-view`);
    if (!mark || mark.hidden || !line || !mark.getBoundingClientRect().height) return null;
    return Math.abs(mark.getBoundingClientRect().top - line.getBoundingClientRect().top) + Math.abs(mark.getBoundingClientRect().height - line.getBoundingClientRect().height);
  })(),
});

/** How far a heading stands from the page's top, under its bar (its scroll margin), or 0 where the page is at its end. */
const offTop = ([shown, name]) => {
  const page = document.querySelector(`${shown} .spec`);
  const heading = [...page.querySelectorAll('.spec-page [data-section]')].find((one) => one.textContent.trim() === name);
  if (page.scrollTop + page.clientHeight >= page.scrollHeight - 2) return 0;
  return Math.round(heading.getBoundingClientRect().top - page.getBoundingClientRect().top - parseFloat(getComputedStyle(heading).scrollMarginTop));
};

export async function specIndex({ page, said, shown }) {
  const marked = async (name) => {
    await page.waitForFunction(([shown, name]) => document.querySelector(`${shown} .spec-index .mg-outline-line.is-in-view .mg-outline-name`)?.textContent.trim() === name, [shown, name], { timeout: 5_000 }).catch(() => undefined);
    await page.waitForTimeout(400);
    return page.evaluate(read, shown);
  };
  const first = await page.evaluate(read, shown);
  said(first.names.length >= 10 && first.names.join('|') === first.headings.slice(1).join('|') && first.objectives === 0, `on Design the column is the spec's index, every heading but its title, and no objectives (${first.names.slice(0, 4).join(', ')}, …)`);
  said(first.inView.join() === first.names[0] && first.mark !== null && first.mark < 1.5, `at the top of the spec its first heading is marked, the mark on it (${first.inView.join()}, ${first.mark} px off)`);

  // The page scrolled to a later section: the mark follows, gliding there.
  const third = first.names[2];
  await page.evaluate(([shown, name]) => {
    const scroller = document.querySelector(`${shown} .spec`);
    const heading = [...scroller.querySelectorAll('.spec-page [data-section]')].find((one) => one.textContent.trim() === name);
    scroller.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    scroller.scrollTop += heading.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 70;
  }, [shown, third]);
  const scrolled = await marked(third);
  said(scrolled.inView.join() === third && scrolled.mark < 1.5, `the mark follows the page as it scrolls, to ${third} (${scrolled.inView.join()}, ${scrolled.mark} px off)`);

  // A press on a heading of the index scrolls to its section and marks it, the last too, which cannot reach the top.
  for (const name of [first.names[6], first.names.at(-1)]) {
    await page.click(`${shown} .spec-index .mg-outline-line:has(.mg-outline-name:text-is("${name}"))`);
    const pressed = await marked(name);
    await page.waitForTimeout(600);
    const off = await page.evaluate(offTop, [shown, name]);
    said(pressed.inView.join() === name && pressed.mark < 1.5 && off !== null && Math.abs(off) <= 4, `a press on ${name} in the index goes to its section and marks it (${pressed.inView.join()}, ${off} px from the top)`);
  }

  // Enter on the keys does the same.
  await page.focus(`${shown} .spec-index .mg-outline-line:has(.mg-outline-name:text-is("${first.names[1]}"))`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const keyed = await marked(first.names[2]);
  await page.waitForTimeout(600);
  const offKeyed = await page.evaluate(offTop, [shown, first.names[2]]);
  said(keyed.inView.join() === first.names[2] && offKeyed !== null && Math.abs(offKeyed) <= 4, `the keys move along the index and Enter goes to a section (${keyed.inView.join()}, ${offKeyed} px from the top)`);

  // No line back to the objectives (argofab-92): the index comes next under the project's name.
  const heads = await page.evaluate((shown) => [...document.querySelector(`${shown} .spec-index`).children].map((one) => one.className), shown);
  said(heads[1] === 'steprail-lines' && !/Objectives/.test(await page.textContent(`${shown} .spec-index`)), `the index stands right under the project's name, with no line back to the objectives (${heads.join(' / ')})`);
  await page.keyboard.press('Control+1');
  await page.waitForSelector('#seg-interview[aria-selected="true"]');
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  await page.waitForTimeout(400);
  const back = await page.evaluate(read, shown);
  said(back.mark !== null && back.mark < 1.5 && back.inView.length === 1, `back on Design, the mark stands on the line in view again, though the column was drawn again while Chat was shown (${back.inView.join()}, ${back.mark} px off)`);
}

/** Whether the mark is drawn on the line in view, its box the line's: called again where Design was shown once more. */
export async function markDrawn({ page, said, shown, where }) {
  await page.waitForTimeout(400);
  const now = await page.evaluate(read, shown);
  said(now.mark !== null && now.mark < 1.5 && now.inView.length === 1, `${where}, the index's mark stands on the line in view (${now.inView.join()}, ${now.mark} px off)`);
}
