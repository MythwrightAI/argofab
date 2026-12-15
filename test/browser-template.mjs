// The browser check's last part (test/browser.mjs calls it): a new project whose agent starts the prototype from moon
// glass's video editor template as the interview begins. The Prototype view comes forward with the template in it;
// the person drags the Inspector's tab to the left edge of the Media panel, and the agent's wait hears the change in
// words; the question beside it shows the template open at the Inspector, marked.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slidesHold } from './browser-slides.mjs';
import { paletteLive } from './browser-palette.mjs';
import { modelsAsked, modelsListed } from './browser-model.mjs';
import { until } from './rig.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function fromTemplate({ page, said, shown, url, shots, standin, fetch }) {
  await page.click('.away button:has-text("New project")');
  await page.click('.projects-modal.confirm button:has-text("Start new project")');
  await page.waitForSelector('.front-line');
  await modelsListed({ page, said, url, fetch, shots });
  const invited = await (await fetch(`${url}/api/invitation`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json();
  const agent = standin(invited.code, 'standin-template.mjs');
  await page.waitForSelector('.front .agent-line.is-listening:has-text("Template agent")', { timeout: 15_000 });

  await modelsAsked({ page, said, shots });

  // The project named on the front screen before the first message: a click makes the name a field, Esc leaves it as
  // it was, Enter keeps what is typed; the project is made with that name, and the agent's title is refused.
  await page.click('.front-column .column-name');
  await page.waitForSelector('.front-column .column-name-field[placeholder="Name your project"]');
  await page.keyboard.type('Never kept');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.front-column .column-name');
  said((await page.locator('.front-column .column-name').textContent()) === 'Untitled project', 'a click on Untitled project makes it a field, "Name your project", and Esc leaves it as it was');
  // Its name and Help and settings a little apart (the owner, 2026-12-13): look.toml's front_foot_gap, 18 px by default.
  const apart = await page.evaluate(() => {
    const name = document.querySelector('.front-column .column-name').getBoundingClientRect();
    const help = document.querySelector('.front-column .column-help').getBoundingClientRect();
    return { gap: Math.round(help.top - name.bottom), centres: Math.round(help.top + help.height / 2 - (name.top + name.height / 2)) };
  });
  said(Math.abs(apart.gap - 18) <= 1, `on the front screen, Help and settings stands ${apart.gap} px under the project's name (${apart.centres} px centre to centre)`);
  await page.click('.front-column .column-name');
  await page.waitForSelector('.front-column .column-name-field');
  await page.keyboard.type('Promo Cutter');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.front-column .column-name:has-text("Promo Cutter")');
  said(true, 'Enter keeps the name given on the front screen');
  await page.locator('.front .mg-composer-field').focus();
  await page.keyboard.type('A video editor for cutting trailers');
  await page.keyboard.press('Enter');

  const named = await until(page, async () => (await window.panelState()).session?.state.brief !== null, null, { timeout: 10_000 }).then(() => true, () => false);
  const title = (await (await fetch(`${url}/api/state`)).json()).session.state.title;
  said(named && title?.text === 'Promo Cutter' && title.by === 'person', `the project begins with the name given before the first message, as the person's (${JSON.stringify(title)})`);

  // The prototype comes from the template within moments, and comes forward, the pill's segment lit.
  const forward = await page.waitForSelector('#seg-prototype[aria-selected="true"]', { timeout: 20_000 }).then(() => true, () => false);
  said(forward, 'a prototype started from a template, before any spec, comes forward in the Prototype view');
  said((await page.getAttribute('#seg-prototype', 'aria-disabled')) !== 'true', 'and its segment of the pill is lit');
  const inside = page.frameLocator('iframe.prototype-frame');
  await inside.locator('[data-group="side"] [role="tab"]:has-text("Inspector")').waitFor({ timeout: 15_000 });
  said((await inside.locator('[data-view="timeline"]').count()) === 1 && (await inside.locator('[data-view="media"]').count()) === 1, 'the Prototype view shows the video editor template: Media, Preview, Inspector, Timeline');
  said(/title \(refused\) → .*named the project "Promo Cutter" themselves/.test(agent.printed), "and the agent's title is refused: the person's name stands");
  const written = (agent.printed.match(/prototype from → (.*)/) ?? [])[1] ?? '';
  said(written.includes('video-editor template'), `the agent found the template from the first message and wrote it with one command (${written.slice(0, 80)})`);
  await page.screenshot({ path: join(shots, '12-template.png') });

  // The person drags the Inspector's tab to the left edge of the Media panel: it docks there.
  const tab = await inside.locator('[data-group="side"] [role="tab"]:has-text("Inspector")').boundingBox();
  const media = await inside.locator('[data-group="browser"]').boundingBox();
  await page.mouse.move(tab.x + tab.width / 2, tab.y + tab.height / 2);
  await page.mouse.down();
  for (let step = 1; step <= 12; step++) await page.mouse.move(tab.x + (media.x + 12 - tab.x) * (step / 12), tab.y + (media.y + media.height / 2 - tab.y) * (step / 12));
  await page.mouse.up();
  const moved = await inside.locator('[data-group="side"]').count().then((count) => count === 0);
  said(moved, 'the Inspector, dragged to the left edge of Media, docks there');
  const told = await page.waitForSelector(`${shown} .layout-told:not([hidden])`, { timeout: 10_000 }).then(() => true, () => false);
  const line = told ? await page.locator(`${shown} .layout-told`).textContent() : '';
  said(/moved Inspector to the (top )?left/.test(line), `the panel says what the agent was told: ${line}`);
  const heard = await waitFor(() => /changed the prototype's layout \(video-editor\): moved Inspector to the (top )?left/.test(agent.printed) && agent.printed.includes('"template":"video-editor"'));
  said(heard, "the agent's wait receives the change in words, and the layout as JSON");
  await page.screenshot({ path: join(shots, '13-template-moved.png') });

  // The question beside it shows the template at the Inspector, marked; answered, the agent ends.
  // The keyboard is in the prototype's frame after the drag: the segment is clicked.
  await page.click('#seg-interview');
  const visual = `${shown} .slide.stage .q-visual iframe[data-visual="prototype#inspector"]`;
  await page.waitForSelector(visual, { timeout: 10_000 });
  const marked = await page
    .frameLocator(visual)
    .locator('.mg-group[data-shown="1"] [data-view="inspector"]')
    .waitFor({ state: 'attached', timeout: 10_000 })
    .then(() => true, () => false);
  said(marked, 'a question with --show prototype#inspector shows the template with the Inspector open and marked');
  await page.locator(`${shown} .slide.stage button.option:has-text("Yes")`).click();
  await page.keyboard.press('Enter');

  // A long question with three choices, answered with a choice and words; then the slides clicked through.
  await page.waitForSelector(`${shown} .slide.stage .card-question:has-text("When a trailer is cut")`, { timeout: 15_000 });
  await page.locator(`${shown} .slide.stage button.option >> nth=2`).click();
  await page.locator(`${shown} .slides-foot .mg-composer-field`).fill('and show me the beats');
  await page.keyboard.press('Enter');
  // The look question: each look's colours set over its preview, live (decision 0040).
  await paletteLive({ page, said, shown, shots, agent });
  await looksWhole({ page, said, shown, shots });
  await themesTrue({ page, said, shots });
  await page.waitForSelector(`${shown} .slide.stage .card-question:has-text("Anything else")`, { timeout: 15_000 });
  // The agent's long remark, under the field: two lines and "more", which opens it whole.
  const remark = page.locator(`${shown} .slides-foot .remark.is-long`).first();
  const below = await page.evaluate((shown) => { const pane = document.querySelector(shown); const field = pane.querySelector('.slides-foot .mg-composer-row').getBoundingClientRect(); const said = pane.querySelector('.slides-foot .remark').getBoundingClientRect(); return { field: Math.round(field.bottom), remark: Math.round(said.top) }; }, shown);
  said(below.remark >= below.field, `the agent's remark stands under the field (its top ${below.remark}, the field's foot ${below.field})`);
  const clamped = await remark.evaluate((one) => { const text = one.querySelector('.remark-text'); const style = getComputedStyle(text); const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.25; return { lines: Math.round(text.getBoundingClientRect().height / line), more: Boolean(one.querySelector('.remark-more')) }; }).catch(() => null);
  await remark.click().catch(() => {});
  const opened = await remark.evaluate((one) => one.classList.contains('is-open') && !one.querySelector('.remark-more')).catch(() => false);
  said(clamped?.lines === 2 && clamped.more && opened, `a remark longer than 200 characters stands as two lines with "more", and opens whole on a click (${JSON.stringify(clamped)})`);
  await slidesHold({ page, said, shown, shots });
  await page.keyboard.press('Escape');
  await page.locator(`${shown} .slides-foot .mg-composer-field`).fill('No, go ahead');
  await page.keyboard.press('Enter');
  said((await Promise.race([agent.ended, new Promise((done) => setTimeout(() => done('still running'), 20_000))])) === 0, 'the agent, answered, ends');
  return agent;
}

/**
 * The look question (argofab-23): each choice an editor the agent wrote from a template in that look. At 1920, 1440
 * and 1280 wide, moving through the choices by the arrows shows one whole editor at a time, laid out at a screen's
 * size and scaled into the box, nothing cut and nothing scrolled, the question in view above it; a shot at each.
 */
async function looksWhole({ page, said, shown, shots }) {
  await page.waitForSelector(`${shown} .slide.stage .card-question:has-text("Which look")`, { timeout: 20_000 });
  const look = () =>
    page.evaluate((shown) => {
      const stage = document.querySelector(`${shown} .slide.stage`);
      const box = stage.querySelector('.q-visual').getBoundingClientRect();
      const question = stage.querySelector('.card-question').getBoundingClientRect();
      const slide = stage.closest('.mg-stage-slide') ?? stage;
      const frames = [...stage.querySelectorAll('.q-visual iframe')].filter((one) => getComputedStyle(one).display !== 'none' && getComputedStyle(one).visibility !== 'hidden');
      const one = frames[0]?.getBoundingClientRect();
      const inside = one && one.left >= box.left - 1 && one.top >= box.top - 1 && one.right <= box.right + 1 && one.bottom <= box.bottom + 1;
      const view = slide.getBoundingClientRect();
      const upper = stage.closest('.mg-stage-upper')?.getBoundingClientRect();
      return {
        uncut: Boolean(upper) && box.bottom <= upper.bottom + 1,
        frames: frames.map((each) => `${each.dataset.visual.split('/').pop()}${each.dataset.screen ? ' (screen)' : ''}`),
        inside: Boolean(inside),
        scale: one ? Math.round((one.width / 1440) * 100) / 100 : 0,
        question: question.top >= view.top - 1 && question.bottom <= box.top + 1 && question.bottom > 0,
        scrolled: Math.round(slide.scrollTop),
        said: stage.querySelector('.q-visual-said')?.textContent ?? '',
      };
    }, shown);
  const settle = async () => {
    await page.waitForFunction((shown) => document.querySelector(`${shown} .slide.stage .q-visual iframe[data-screen]`), shown, { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(600);
  };
  // None pointed at or chosen: the first choice's picture, captioned with it, none marked chosen (argofab-38); pointing
  // at the third shows the third, which stays as the pointer leaves the choices (argofab-72).
  await page.mouse.move(5, 5);
  await settle();
  const resting = await look();
  const marked = await page.locator(`${shown} .slide.stage button.option[aria-checked="true"]`).count();
  await page.hover(`${shown} .slide.stage button.option >> nth=2`);
  await settle();
  const third = await look();
  await page.mouse.move(5, 5);
  await settle();
  const back = await look();
  said(resting.frames[0]?.startsWith('visual:dark.html') && resting.said === 'Dark' && marked === 0 && third.frames[0]?.startsWith('visual:plain.html') && back.frames[0]?.startsWith('visual:plain.html'), `with no choice pointed at or chosen, the first choice's picture is shown, captioned, none chosen; pointing shows another, which stays as the pointer leaves (${JSON.stringify({ resting: [resting.frames, resting.said], marked, third: third.frames, back: back.frames })})`);
  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    // From another choice: the keyboard may be on the first already, and is told of as it comes.
    await page.locator(`${shown} .slide.stage button.option >> nth=1`).focus();
    await page.locator(`${shown} .slide.stage button.option >> nth=0`).focus();
    await settle();
    const dark = await look();
    await page.keyboard.press('ArrowDown');
    await settle();
    const light = await look();
    await page.screenshot({ path: join(shots, `looks-${width}.png`) });
    const whole = (seen, name) => seen.frames.length === 1 && seen.frames[0].startsWith(`visual:${name}`) && seen.frames[0].endsWith('(screen)') && seen.inside && seen.uncut && seen.scale > 0 && seen.scale < 1 && seen.question && seen.scrolled === 0;
    said(whole(dark, 'dark.html') && dark.said === 'Dark' && whole(light, 'light.html') && light.said === 'Light', `at ${width}x${height}, each look one whole editor scaled into the box, the question above, nothing scrolled (${JSON.stringify({ dark, light })})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.locator(`${shown} .slide.stage button.option:has-text("Dark")`).click();
  await page.locator(`${shown} .slides-foot .mg-composer-field`).focus();
  await page.keyboard.press('Enter');
}

/**
 * Each theme drawn as `template:<id>{...}` draws it (argofab-24), its ground read in the browser: every theme dark as
 * written, each light variant light, `system` as the browser asks; and the instructions call light exactly the themes
 * that are light by this measure.
 */
export async function themesTrue({ page, said, shots }) {
  const { writeTemplate } = await import('../cli/templates.ts');
  const { THEMES } = await import('../../moonglass/src/core/tiers.ts');
  const folder = join(shots, '..', 'themes');
  mkdirSync(folder, { recursive: true });
  // A page of its own, apart from the panel's (whose context takes no second page).
  const tab = await page.context().browser().newPage();
  const ground = async (theme, look, scheme = 'dark') => {
    const file = join(folder, `${theme}-${look}.html`);
    writeFileSync(file, writeTemplate('image-editor', { options: JSON.stringify(look ? { theme, look } : { theme }) }).html);
    await tab.emulateMedia({ colorScheme: scheme });
    await tab.goto(`file://${file}`);
    await tab.waitForTimeout(300);
    return tab.evaluate(() => {
      const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
      return Math.round(((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * 100) / 100;
    });
  };
  // Every look is dark and light (moon glass 0.159): "look" hands the template that choice; with none it follows the
  // system, as every editor does by default (argofab-28).
  const measured = {};
  for (const theme of THEMES) measured[theme] = { dark: await ground(theme, 'dark'), light: await ground(theme, 'light') };
  const system = { light: await ground('system', undefined, 'light'), dark: await ground('system', undefined, 'dark') };
  await tab.close();
  const told = readFileSync(join(root, 'AGENT-INSTRUCTIONS.md'), 'utf8').match(/Every theme ships dark and light \(([^)]*)\)/)?.[1] ?? '';
  const called = [...told.matchAll(/`([a-z-]+)`/g)].map((one) => one[1]).sort();
  const both = THEMES.every((theme) => measured[theme].dark < 0.2 && measured[theme].light > 0.6);
  said(both && system.light > 0.6 && system.dark < 0.2 && called.join() === [...THEMES].sort().join(), `every theme drawn dark and light as said, one with no look following the system, and the instructions name every theme (${JSON.stringify({ measured, system, called })})`);
}

async function waitFor(check, ms = 10_000) {
  for (const until = Date.now() + ms; Date.now() < until; await new Promise((done) => setTimeout(done, 100))) if (check()) return true;
  return check();
}
