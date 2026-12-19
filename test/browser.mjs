// The panel in a headless Chromium, with the stand-in agent at the other end: the invitation shown, the agent
// connecting, its questions appearing as cards, an answer and a question going back, notes filling "What we know so
// far", and the spec drawn, changed once and approved; from there, the plan, the setup and the team are
// test/browser-plan.mjs, called in turn. Screenshots go to target/shots/.
//
//   node test/browser.mjs
//
// Not part of ./check: it needs a browser. It builds the panel, starts a server of its own on a free port with data
// under target/ (never the one on 7794), and stops both when it ends. It borrows playwright-core from the node_modules
// ./build borrows, and runs the Chromium named by BROWSER, or else the newest headless shell in Playwright's cache.
// BROWSER_LIBS names directories of shared libraries it needs, colon-separated, where the system lacks them.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rig, root, settled, typedIn, until } from './rig.mjs';
import { planAndTeam } from './browser-plan.mjs';
import { fromTemplate } from './browser-template.mjs';
import { versionsAndAlone } from './browser-versions.mjs';
import { wordsJudged } from './browser-words.mjs';
import { quietAgent } from './browser-quiet.mjs';
import { modelChosen } from './browser-model.mjs';
import { projectsListed } from './browser-projects.mjs';
import { discsClear } from './browser-clear.mjs';
import { clearOfTop, oneEdge } from './browser-column.mjs';
import { bubbleTurns } from './browser-jitter.mjs';
import { fieldCentred } from './browser-field.mjs';
import { motionKept } from './browser-motion.mjs';
import { changesAsked } from './browser-asked.mjs';
import { triesShown } from './browser-tries.mjs';
import { composerHeld, offPlaceIn, statusLow } from './browser-slides.mjs';
import { lookLive } from './browser-look.mjs';
import { groupsAtApproval, groupsFold } from './browser-groups.mjs';
import { profileKept } from './browser-profile.mjs';
import { inWindow } from './browser-window.mjs';
import { rootLog, watchRoot } from './browser-root.mjs';
import { connectLines } from './browser-lines.mjs';
import { onTheirOwn } from './browser-own.mjs';
import { countFlaky, flaky, flakyLines } from './again.mjs';
import { goldenHeld } from './browser-golden.mjs';
import { pillHeld } from './browser-pill.mjs';
import { pinnedOnPrototype } from './browser-pins.mjs';
import { areasCommented } from './browser-areas.mjs';
import { dropdownStays } from './browser-dropdown.mjs';
import { noFlash } from './browser-flash.mjs';
import { markDrawn, specIndex } from './browser-index.mjs';
import { simulationPlayed } from './browser-simulation.mjs';
import { devTools } from './browser-devtools.mjs';
import { projectHood } from './browser-hood.mjs';
import { previewLarge, previewStays, scaledWhole } from './browser-scaled.mjs';
import { focusGlows, pointedAt } from './browser-focus.mjs';
import { connectorsThere } from './browser-connectors.mjs';

const failed = [];
const said = (ok, line) => {
  console.log(`${ok ? 'ok    ' : 'failed'} ${line}`);
  if (!ok) failed.push(line);
};

const shots = join(root, 'target', 'shots');
mkdirSync(shots, { recursive: true });
// A file that, while it is there, keeps the stand-in from running `wait` (an agent whose turn ended).
const hold = join(root, 'target', `hold-${process.pid}`);
process.env.STANDIN_HOLD = hold;
const { url, browser, standin, cli, end, data, fetch } = await rig();
let agent = null;
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await watchRoot(page);
  // A prototype the agent wrote itself runs its own script in a sandboxed frame: what that throws is said, and is not
  // the panel's fault. One written from a moon glass template (`prototype from`) is ours, and its errors fail the check.
  page.on('pageerror', (error) => void prototypeError(error).then((agents) => (agents ? console.log(`note   a prototype the agent wrote threw: ${error.message} (${(error.stack ?? '').split('\n')[1]?.trim() ?? ''})`) : said(false, `the page threw: ${error.message}\n${error.stack ?? ''}`))));
  page.setDefaultTimeout(30_000);
  await page.goto(url);
  const shown = '.pane:not([hidden])';
  const look = (selector) => page.locator(selector).first();
  // A line of the column's name as drawn, without its note (said to a screen reader alone).
  const nameOf = (selector) => page.evaluate((selector) => document.querySelector(selector)?.querySelector('.mg-outline-name')?.firstChild?.textContent ?? null, selector);
  // A slide is in view when it is the one shown (the others stand under it, faded out) and has come to rest there:
  // whole, in its place.
  const settledIn = (selector) => {
    const slide = document.querySelector(selector)?.closest('.slide') ?? document.querySelector(selector);
    const view = document.querySelector('.pane:not([hidden]) .slides-track');
    if (!slide || !view || !slide.classList.contains('is-here')) return false;
    // moon glass's stage moves the slide's holder; the slide is in it.
    const style = getComputedStyle(slide.closest('.mg-stage-slide') ?? slide);
    return Number(style.opacity) > 0.99 && (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)') && Math.abs((slide.closest('.mg-stage-slide') ?? slide).getBoundingClientRect().left - view.getBoundingClientRect().left) < 2;
  };
  const inView = (selector) => page.evaluate(`(${settledIn})(${JSON.stringify(selector)})`);
  const slidTo = async (selector, line) => {
    const ok = await page.waitForFunction(settledIn, selector, { timeout: 5_000 }).then(() => true, () => false);
    said(ok, line);
  };
  // At rest, nothing scrolls: neither the document nor the screen's own container, at the owner's size and a small one.
  const scrollsNowhere = async (where, container) => {
    const before = page.viewportSize();
    const over = [];
    for (const [width, height] of [[1908, 948], [1280, 720]]) {
      await page.setViewportSize({ width, height });
      await settled(page);
      const measured = await page.evaluate((container) => {
        const found = [document.scrollingElement, document.querySelector(container)].filter(Boolean);
        return found.map((one) => [one.className || one.tagName, one.scrollHeight, one.clientHeight]);
      }, container);
      for (const [name, scroll, client] of measured) if (scroll > client) over.push(`${name} ${scroll} > ${client} at ${width}x${height}`);
    }
    await page.setViewportSize(before);
    said(over.length === 0, `${where}, at rest, scrolls nowhere${over.length ? ` (${over.join('; ')})` : ''}`);
  };

  // The front screen: the line, the field focused, and nothing else.
  await page.waitForSelector('.front-line');
  await page.waitForFunction(() => document.querySelector('.front-line')?.textContent === 'Describe your next workspace', null, { timeout: 5_000 }).catch(() => {});
  said((await page.locator('.front-line').textContent()) === 'Describe your next workspace' && (await page.getAttribute('.front-line', 'aria-label')) === 'Describe your next workspace', 'the front screen writes out its line: Describe your next workspace');
  await page.waitForFunction(() => (document.querySelector('.front .mg-composer-field')?.getAttribute('placeholder') ?? '').replace('▏', '').length >= 3);
  said(/^An? /.test((await page.getAttribute('.front .mg-composer-field', 'placeholder')) ?? ''), 'its field shows an example while empty ("A video editor to manage my video channel…", …)');
  said((await page.getAttribute('.front .mg-composer-field', 'aria-label'))?.startsWith('Describe your next workspace'), 'a screen reader hears a steady label, not the typing');
  await page.waitForFunction(() => document.activeElement?.matches('.front .mg-composer-field'));
  said(await page.evaluate(() => !document.querySelector('.hamburger')?.matches(':focus')), 'and the menu button does not: no ring on it as the page loads');
  said(true, 'its field (moon glass\'s composer) has the keyboard as the page opens');
  // With the keyboard in the field or not, another example is written out every few seconds; with it, no drawn caret.
  const example = () => page.evaluate(() => (document.querySelector('.front .mg-composer-field')?.getAttribute('placeholder') ?? '').replace('▏', ''));
  const held = await example();
  const inField = await page.waitForFunction((was) => { const field = document.querySelector('.front .mg-composer-field'); const now = field?.getAttribute('placeholder') ?? ''; if (now.includes('▏')) window.__caretDrawn = true; return document.activeElement === field && now.endsWith('…') && now !== was; }, held, { polling: 'raf', timeout: 12_000 }).then(() => true, () => false);
  said(inField && !(await page.evaluate(() => window.__caretDrawn)), `with the keyboard in the field, another example comes in turn, with no caret drawn (${held} → ${await example()})`);
  await page.locator('.front-line').click();
  const turned = await page.waitForFunction((was) => { const now = (document.querySelector('.front .mg-composer-field')?.getAttribute('placeholder') ?? '').replace('▏', ''); return now.endsWith('…') && now !== was; }, held, { timeout: 12_000 }).then(() => true, () => false);
  said(turned, `without it, another example comes in turn (${await example()})`);
  await page.locator('.front .mg-composer-field').focus();
  said((await page.locator('.front .mg-composer-button[aria-label="Attach"]').count()) === 1 && (await page.locator('.front .front-connect').count()) === 1, 'with + to attach at its start and, until an agent is connected, Connect agent at its end');
  said((await page.locator('.mg-group, .segments, .steprail').count()) === 0 && (await page.locator('.hamburger').count()) === 0 && (await page.locator('.bar-name').count()) === 0, 'and nothing else but the header and the column is drawn: no menu button, panels, views or objectives');
  said((await page.locator('.front .front-connect').textContent()).trim() === 'Connect agent' && (await page.locator('.front .mg-composer-send').count()) === 0 , 'Connect agent stands where Send is until an agent is connected');
  await page.screenshot({ path: join(shots, '0-front.png') });
  await scrollsNowhere('the front screen', '.front');
  await focusGlows({ page, said, shots, where: 'the front screen', shot: { item: '.column-item', connect: '.front-connect', attach: '.mg-composer-button' } });
  // The bubbles behind it (moon glass's backdrop): drawn at the full tier, gone at flat.
  const layer = () => page.evaluate(() => { const found = document.querySelector('.mg-backdrop-layer'); return found ? getComputedStyle(found).visibility : 'none'; });
  said((await layer()) === 'visible', 'bubbles drift behind the front screen at the full tier');
  // They flow round the content and never cross it, sampled for three seconds.
  await discsClear({ page, said, where: 'the front screen' });
  const tierWas = await page.evaluate(() => document.documentElement.dataset.tier);
  await page.evaluate(() => (document.documentElement.dataset.tier = 'flat'));
  await page.waitForFunction(() => { const found = document.querySelector('.mg-backdrop-layer'); return !found || getComputedStyle(found).visibility === 'hidden'; }, null, { timeout: 5_000 }).catch(() => {});
  said((await layer()) !== 'visible', `and none at the flat tier (${await layer()})`);
  await page.evaluate((tier) => (document.documentElement.dataset.tier = tier), tierWas);

  // Help and settings, the column's foot (F1): its sections down the left, each reached by the keyboard; Settings'
  // Turn off animations makes every motion instant and takes the bubbles away, kept across a reload; Alt+A flips it
  // back, and the bubbles return. Esc closes it and gives the keyboard back.
  said((await page.locator('.front-column .column-help').count()) === 1 && (await page.locator('.front-column .column-help[title], .front-column [title]').count()) === 0, 'Help and settings is the column\'s foot, with no native tooltip');
  await page.hover('.front-column .column-help');
  await page.waitForTimeout(700);
  said((await page.locator('.mg-tip').count()) === 0 && (await page.locator('.front-column .column-help kbd').textContent()) === 'F1', 'pointed at, it shows its key itself and no tooltip repeats it');
  await page.screenshot({ path: join(shots, '0-column-hover.png') });
  await page.click('.front-column .column-help');
  await page.waitForSelector('.mg-dialog .mg-dialog-section[aria-selected="true"]');
  const tabs = [];
  for (let at = 0; at < 6; at++) {
    tabs.push(`${await page.locator('.mg-dialog-section[aria-selected="true"]').textContent()}: ${(await page.locator('.mg-dialog-body').textContent()).slice(0, 40)}`);
    await page.keyboard.press('ArrowDown');
  }
  said(['Profile', 'Appearance', 'Keyboard shortcuts', 'Guides', 'About', 'Connectors and extensions'].every((one, at) => tabs[at]?.startsWith(`${one}: ${one}`)) && tabs[2].includes('Anywhere'), `every section is reached by the keyboard, the shortcuts inline (${tabs.map((one) => one.split(':')[0]).join(', ')})`);
  await page.keyboard.press('ArrowUp');
  said((await page.locator('.help-about').textContent()).includes('commit'), 'About says the commit');
  await page.keyboard.press('ArrowUp');
  await page.waitForSelector('.help-guide:has-text("works")');
  await page.click('.help-guide:has-text("works")');
  said((await page.locator('.help-guide-text').textContent()).includes('The interview'), 'a guide opens in place');
  await page.click('.mg-dialog-section:has-text("Appearance")');
  said((await page.getAttribute('[aria-label="Background"] .help-choice[aria-checked="true"]', 'role')) === 'radio' && (await page.locator('[aria-label="Background"] .help-choice[aria-checked="true"]').textContent()) === 'Bubbles', 'Settings offers the background, bubbles to start');
  await page.click('.help-choice:has-text("None")');
  said(await page.waitForSelector('.mg-backdrop-layer', { state: 'detached', timeout: 5_000 }).then(() => true, () => false), 'None takes the background away');
  await page.click('.help-choice:has-text("Bubbles")');
  await page.waitForSelector('.mg-backdrop-layer', { timeout: 5_000 });
  said((await page.locator('.help-front-line, .help-front-examples').count()) === 0 && readFileSync(join(data, 'settings.toml'), 'utf8').includes('front_line = "Describe your next workspace"'), "Settings keeps the front screen's line and examples out of sight: they are plain values in settings.toml");
  said((await page.getAttribute('.help-switch', 'aria-checked')) === 'false', 'Settings has Turn off animations, off while the system asks for motion');
  await page.click('.help-switch');
  said((await page.getAttribute('.help-switch', 'aria-checked')) === 'true' && (await page.evaluate(() => document.documentElement.dataset.motion + document.documentElement.dataset.tier)) === 'calmfull', 'flipped on, the root\'s motion is calm and its look stays full, the glass and all');
  said(await page.waitForSelector('.mg-backdrop-layer', { state: 'detached', timeout: 5_000 }).then(() => true, () => false), 'and the bubbles are gone, not slowed');
  await page.keyboard.press('Escape');
  said(await page.waitForSelector('.mg-dialog', { state: 'detached', timeout: 5_000 }).then(() => true, () => false) && (await page.evaluate(() => document.activeElement?.matches('.column-help'))), 'Esc closes it and gives the keyboard back to Help and settings');
  await page.keyboard.press('F1');
  said(await page.waitForSelector('.mg-dialog', { timeout: 5_000 }).then(() => true, () => false), 'F1 opens it too');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog', { state: 'detached' });
  await page.reload();
  await page.waitForSelector('.front-line');
  said((await page.evaluate(() => document.documentElement.dataset.motion)) === 'calm' && (await page.locator('.mg-backdrop-layer').count()) === 0, 'it is kept across a reload');
  await page.locator('.front .mg-composer-field').focus();
  await page.keyboard.press('Alt+a');
  await page.waitForSelector('.mg-backdrop-layer', { timeout: 5_000 }).catch(() => {});
  said((await page.evaluate(() => document.documentElement.dataset.motion)) === 'eased' && (await layer()) === 'visible', 'Alt+A turns animations on again: motion eased, the bubbles back');
  await motionKept({ browser, url, said });
  await profileKept({ browser, url, data, said, shots });
  await inWindow({ browser, url, said });
  // The person's field as it is on the front screen: the same glass on every screen after it.
  const glassOf = (row) =>
    page.evaluate((row) => {
      const found = document.querySelector(row);
      const field = found?.querySelector('.mg-composer-field');
      if (!found || !field) return null;
      const style = getComputedStyle(found);
      return { background: style.backgroundImage, blur: style.backdropFilter, size: getComputedStyle(field).fontSize, width: Math.round(found.getBoundingClientRect().width) };
    }, row);
  const frontGlass = await glassOf('.front .mg-composer-row');
  // No red lines under words (argofab-136): the browser's own spell check is off for the whole page, the composer too.
  const unspelt = await page.evaluate(() => ({ page: document.documentElement.getAttribute('spellcheck'), field: document.querySelector('.front .mg-composer-field')?.spellcheck }));
  said(unspelt.page === 'false' && unspelt.field === false, `the browser's spell check is off for the whole page, and so in the composer (${JSON.stringify(unspelt)})`);
  // Where the front screen's field stands at the owner's size and in their window: the interview holds it there.
  const frontTop = {};
  for (const [width, height] of [[1920, 1080], [1275, 800], [1110, 928], [1000, 605]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    frontTop[`${width}x${height}`] = await page.evaluate(() => document.querySelector('.front .mg-composer-row').getBoundingClientRect().top);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });

  await connectLines({ page, url, said, shots });

  // No menu: the left column holds what it held. Before any project there is nothing to load, so the front screen's
  // column holds its foot alone: Help and settings.
  said((await page.locator('.hamburger, .mg-drawer').count()) === 0, 'there is no menu button and no drawer');
  said((await page.locator('.front-column .column-load').count()) === 0 && (await page.locator('.front-column .column-help').count()) === 1 && (await page.locator('.front-column .column-new').count()) === 0, 'before any project, the column holds no Load project and no New project, and Help and settings at its foot');
  const untitled = await page.evaluate(() => { const name = document.querySelector('.front-column .column-name'); return { text: name?.textContent, dim: name?.classList.contains('is-untitled'), top: Math.round(name?.getBoundingClientRect().top ?? -1) }; });
  said(untitled.text === 'Untitled project' && untitled.dim && untitled.top >= 24 && untitled.top <= 42, `the new project is there from the start: Untitled project, dim, at the column's top, 24 px or more down (${JSON.stringify(untitled)})`);
  await scrollsNowhere('the front screen with its column', '.front');

  // Connecting first, before anything is written: Connect your agent (Alt+Shift+C), the few lines to paste.
  await page.locator('.front .mg-composer-field').focus();
  await page.keyboard.press('Alt+Shift+c');
  // An invitation is made at the person's press alone (argofab-67): one made before stays good while this is open.
  await page.waitForSelector('.connect h1');
  await settled(page);
  said((await page.locator('code.code').count()) === 0 && (await page.locator('.connect-make').count()) === 1, 'Connect your agent opens with no invitation made: Make the lines makes it');
  await page.click('.connect-make');
  await page.waitForFunction(() => /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/.test(document.querySelector('code.code')?.textContent ?? ''));
  said((await page.locator('.connect h1').textContent()) === 'Connect your agent' && (await page.locator('.connect-brief').count()) === 0, 'Connect your agent opens before any interview, with nothing written yet');
  const code = await page.locator('code.code').textContent();
  const instructions = await page.locator('.instructions').textContent();
  said(instructions.includes(code) && instructions.includes(`--url ${url}`) && instructions.includes('do not build') && instructions.includes('wait --forever` running in the background') && instructions.includes('MCP connection to this panel') && instructions.trim().split('\n').length <= 5, 'the lines to paste are a few: the invitation, the address, not to build, an MCP connection where there is one, and to keep a wait running');
  await page.click('.connect button:has-text("See everything your agent will be told")');
  await page.waitForSelector('.everything-text');
  said((await page.locator('.everything-text').textContent()).includes('## The commands') && (await page.locator('.everything h2').textContent()).includes('version'), 'See everything your agent will be told shows the whole of it, with its version');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.everything', { state: 'detached' });
  await page.screenshot({ path: join(shots, '1-connect.png') });
  agent = standin(code);
  const agentEnded = agent.ended;

  // The agent joined: back to the front screen, the line about connecting gone; then what is wanted is written.
  await page.waitForSelector('.front .agent-line.is-listening');
  await page.waitForSelector('.front-line');
  said((await page.locator('.front .agent-line').textContent()).replace(/\s+/g, ' ').replace(' ▾', '').trim() === 'Stand-in agent 1.0' && (await page.locator('.bar .bar-agent, .bar .agent-line').count()) === 0, 'the agent and the model it said it runs on sit over Send, and no longer in the header');
  said((await page.locator('.front .front-composer .mg-composer').count()) === 1 && (await page.locator('.card').count()) === 0, 'and the first question keeps the front screen\'s look: the large line and its field, never a plain question card');
  said((await page.locator('.front .front-connect').count()) === 0 && (await page.locator('.front .mg-composer-send').count()) === 1, 'once the agent has connected, the front screen comes back with Send where Connect agent was');
  await scrollsNowhere('the front screen with an agent connected', '.front');
  await page.locator('.front .mg-composer-field').focus();
  await page.keyboard.press('Enter');
  await settled(page);
  said((await page.locator('.front-lines, .card').count()) === 0 && (await page.locator('.front .mg-composer-field').count()) === 1, 'with an agent connected, Enter in the empty field does nothing new: no lines, no interview');
  await page.keyboard.type('A level editor');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('for a 2D platformer');
  said((await page.inputValue('.front .mg-composer-field')) === 'A level editor\nfor a 2D platformer', 'Shift+Enter makes a new line');
  await page.keyboard.press('Enter');

  // The interview goes on from the purpose: the first question is about the users.
  await page.waitForSelector(`${shown} .slide.stage .card-question`);
  said((await look(`${shown} .slide.stage .card-question`).textContent()) === 'Who will use it?', 'the agent does not ask the purpose again: its first question is the next');
  said((await page.locator(`${shown} .card button.option`).count()) === 5, 'with its five choices');
  said((await page.locator(`${shown} .card .agent-line`).textContent()).includes('1.0'), 'the agent and its model sit over the answer\'s field too');
  said((await nameOf(`${shown} .steprail .mg-outline-line.is-now`)) === 'Users', 'the steps bar beside the interview marks Users');
  said((await page.locator('.mg-group, .known').count()) === 1, 'the session takes the whole width: no side panel');
  // The views' pill at the top centre, from the first message on: Chat, Design and Prototype, the two not ready
  // yet dim, unclickable, their tooltips saying when they come.
  const pill = await page.evaluate(() => {
    const box = document.querySelector('.session-head .segments').getBoundingClientRect();
    return { names: [...document.querySelectorAll('.session-head .segment')].map((one) => `${one.querySelector('.segment-name').textContent}${one.classList.contains('is-dim') ? ' (dim)' : ''}`), centre: Math.round(box.left + box.width / 2 - innerWidth / 2), bottom: Math.round(box.bottom), title: document.querySelectorAll('.session-head [title]').length };
  });
  said(pill.names.join(', ') === 'Chat, Design (dim), Prototype (dim)' && Math.abs(pill.centre) <= 2 && pill.bottom <= 49 && pill.title === 0, `a pill at the top centre, level with the header: ${pill.names.join(', ')}`);
  await page.hover('#seg-prototype');
  await page.waitForSelector('.mg-tip:has-text("The prototype appears once your agent starts one")', { timeout: 3_000 }).catch(() => {});
  said((await page.locator('.mg-tip').textContent().catch(() => '')).includes('The prototype appears once your agent starts one'), 'a dim one says in its tooltip when it comes');
  await page.click('#seg-prototype', { force: true });
  said((await page.getAttribute('#seg-interview', 'aria-selected')) === 'true', 'and cannot be chosen yet');
  await page.mouse.move(700, 500);
  await scrollsNowhere('the question screen', `${shown} .interview`);
  const rootWas = await page.evaluate(() => [document.documentElement.dataset.tier, document.documentElement.dataset.motion, (document.documentElement.dataset.tier = 'full')]);
  if (rootWas[0] !== 'full') console.log(`note   the root said tier ${rootWas[0]}, motion ${rootWas[1]} before the full look's checks; pinned to full; what wrote the root:\n${await rootLog(page)}`);
  said((await layer()) === 'visible', 'the bubbles drift behind the questions too');
  await discsClear({ page, said, where: 'a question' });
  await page.setViewportSize({ width: 938, height: 543 });
  await settled(page);
  await discsClear({ page, said, where: 'a question in a 938×543 window' });
  await page.screenshot({ path: join(shots, '2-question-938.png') });
  await page.setViewportSize({ width: 1920, height: 1080 });
  const send = await page.evaluate(() => { const button = document.querySelector('.pane:not([hidden]) .slides-foot .mg-composer-send'); const style = getComputedStyle(button); return { color: style.color, opacity: style.opacity, idle: button.disabled || button.getAttribute('aria-disabled') === 'true', accent: getComputedStyle(document.documentElement).getPropertyValue('--w-accent').trim() }; });
  said(send.idle && send.opacity === '1' && send.color === 'rgb(138, 180, 248)', `Send is the accent colour while the field is empty, though it cannot send yet (${JSON.stringify(send)})`);
  const cardGlass = await glassOf(`${shown} .slides-foot .mg-composer-row`);
  said(JSON.stringify(cardGlass) === JSON.stringify(frontGlass) && frontGlass?.blur.includes('blur'), `a question's field is the front screen's, glass and all (${JSON.stringify(frontGlass)} / ${JSON.stringify(cardGlass)})`);
  said((await page.locator(`${shown} .slide`).count()) >= 3 && (await inView(`${shown} .slide.stage`)) && (await page.locator(`${shown} .slides-dot, ${shown} .slides-nav`).count()) === 0, 'the interview is slides side by side, the current question\'s (home) in view, and no dots: the steps bar says where');
  const offPlace = offPlaceIn(page, frontTop);
  // The field under the stage, lower than on the front screen by one room on every slide; ‹ (and › where there is a slide after) just outside
  // its edge and a little over its top line (argofab-63).
  for (const [width, height] of [[1920, 1080], [1275, 800], [1144, 739]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    const placed = await page.evaluate(() => {
      const box = (selector) => document.querySelector(`.pane:not([hidden]) ${selector}`)?.getBoundingClientRect();
      const last = box('.slide.stage .option:last-child'), field = box('.slides-foot .mg-composer-row'), before = box('.mg-stage-nav.is-before:not(:disabled)');
      return { top: Math.round(field.top), rise: Math.round(field.top - (before.top + before.bottom) / 2), gap: Math.round(field.left - before.right), last: Math.round(last.bottom), line: Math.round(field.right - [...document.querySelectorAll('.pane:not([hidden]) .slides-foot .agent-line > *')].at(-1).getBoundingClientRect().right) };
    });
    // Lower than on the front screen by the room a picture takes, on every slide alike (argofab-74).
    const moved = frontTop[`${width}x${height}`] === undefined ? 0 : await offPlace(placed.top, `${width}x${height}`, height);
    said(moved <= 4 && placed.rise >= 22 && placed.rise <= 26 && placed.gap >= 24 && placed.gap <= 28 && Math.abs(placed.line - 6) <= 1, `at ${width}x${height}, the field stands the room of a picture lower than on the front screen (${moved} px from that), and ‹ stands just outside its left edge, over its top line, the agent's line ending at its right end (${JSON.stringify(placed)})`);
  }
  await lookLive({ browser, url, data, said });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settled(page);
  said((await page.locator(`${shown} .slide.stage .past-q`).count()) === 0, 'home shows the open question alone, no earlier answers above it');

  // The left column, top to bottom: Load project, New project, the project's name; Initial setup (Initial
  // instructions, the agent's objectives, Edit objectives) and Build setup, each a group under its heading; at its
  // foot, Help and settings.
  const columnOrder = (scope) =>
    page.evaluate((scope) => [...document.querySelectorAll(`${scope} :is(.column-load, .column-new, .column-name, .mg-outline-line, .column-help)`)].map((one) => (one.matches('.mg-outline-line-section') ? one.querySelector('.mg-outline-name').textContent : one.dataset.line === 'start' ? 'steprail-start' : one.dataset.line === 'edit' ? 'steprail-edit' : one.dataset.line ? 'objective' : one.className.split(' ').find((name) => name.startsWith('column-') && name !== 'column-item'))).filter((one, at, all) => one !== 'objective' || all[at - 1] !== 'objective'), scope);
  const order = await columnOrder('.pane:not([hidden]) .steprail');
  const grouped = 'column-load,column-new,column-name,Initial setup,steprail-start,objective,steprail-edit,Build setup,objective,column-help';
  said(order.join(',') === grouped, `the left column holds Load project, New project, the name, Initial setup (Initial instructions, the objectives, Edit objectives), Build setup, and at its foot Help and settings (${order.join(', ')})`);
  await groupsFold({ page, said, shown });
  const firstTop = await page.evaluate(() => Math.round(document.querySelector('.pane:not([hidden]) .steprail .column-load').getBoundingClientRect().top));
  said(firstTop >= 8 && firstTop <= 26, `its first item starts level with the pill, near the top (${firstTop} px)`);
  said((await page.locator(`${shown} .steprail [title]`).count()) === 0 && (await page.locator(`${shown} .column-load svg[aria-hidden="true"]`).count()) === 1 && (await page.locator(`${shown} .column-new svg[aria-hidden="true"]`).count()) === 1, 'its items have their icons, and none a native tooltip');
  await page.hover(`${shown} .column-new`);
  await page.waitForTimeout(700);
  said((await page.locator('.mg-tip').count()) === 0, 'pointed at, a column item shows no tooltip: its label and key are there');
  said(await page.evaluate(() => { const hud = window.__bubbles?.inspected?.(); return !hud || hud.id === null || hud.phase === 'none'; }), 'and the bubbles\' inspect display never comes over it');
  await page.hover(`${shown} .mg-stage-nav.is-after:not(:disabled)`);
  await page.waitForSelector('.mg-tip', { timeout: 3_000 }).catch(() => {});
  said((await page.locator('.mg-tip kbd').textContent().catch(() => '')) === '→', 'a chevron, an icon alone, has its glass tooltip with its key');
  await page.screenshot({ path: join(shots, '2-chevron-tooltip.png') });
  await page.mouse.move(700, 500);
  const projectWas = (await (await fetch(`${url}/api/state`)).json()).session.id;
  await page.click(`${shown} .column-new`);
  await page.waitForSelector('.projects-modal.confirm button:has-text("Start new project")');
  said((await page.locator('.projects-modal.confirm').textContent()).includes('This one is kept; you can come back to it from Load project'), 'New project asks first: this one is kept, and Load project opens it again');
  await page.click('.projects-modal.confirm button:has-text("Cancel")');
  await page.waitForSelector('.projects-modal', { state: 'detached' });
  said((await (await fetch(`${url}/api/state`)).json()).session.id === projectWas && (await page.locator(`${shown} .slide.stage .card-question`).count()) === 1, 'Cancel keeps the project as it was, its question open');
  await page.locator(`${shown} .slide.stage .card-question`).click();
  await page.keyboard.press('Alt+n');
  await page.waitForSelector('.projects-modal.confirm');
  await page.keyboard.press('Escape');
  said(await page.waitForSelector('.projects-modal', { state: 'detached', timeout: 5_000 }).then(() => true, () => false), 'Alt+N asks the same, and Esc keeps the project too');
  await page.click(`${shown} .column-load`);
  await projectsListed({ page, said, shots });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.projects-modal', { state: 'detached' });
  await page.locator(`${shown} .column-name`).focus();
  await page.keyboard.press('F2');
  await page.fill(`${shown} .column-name-field`, 'Tile Forge');
  const renaming = await page.evaluate((shown) => { const field = document.querySelector(`${shown} .column-name-field`); const style = getComputedStyle(field); const label = document.createRange(); label.selectNodeContents(document.querySelector(`${shown} .column-load .column-label`).firstChild); return field.getBoundingClientRect().left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft) - label.getBoundingClientRect().left; }, shown);
  said(Math.abs(renaming) < 0.5, `the name being renamed starts on the column's left edge too (${renaming.toFixed(1)} px off)`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${shown} .column-name:has-text("Tile Forge")`);
  said((await (await fetch(`${url}/api/state`)).json()).session.state.title?.text === 'Tile Forge' && (await (await fetch(`${url}/api/state`)).json()).session.state.title?.by === 'person', 'F2 renames the project, the name kept as the person\'s');
  await page.hover(`${shown} .column-name`);
  await page.waitForFunction((shown) => Number(getComputedStyle(document.querySelector(`${shown} .column-name-pencil`)).opacity) > 0.5, shown, { timeout: 3_000 }).catch(() => {});
  const pencil = await page.evaluate((shown) => Number(getComputedStyle(document.querySelector(`${shown} .column-name-pencil`)).opacity), shown);
  await page.click(`${shown} .column-name`);
  await page.waitForSelector(`${shown} .column-name-field`);
  await page.keyboard.press('Escape');
  said(pencil > 0.5 && (await page.locator(`${shown} .column-name`).textContent()) === 'Tile Forge', `hovered, the name shows a pencil (${pencil}); a single click makes it a field in a session too, and Esc leaves it`);
  await page.click(`${shown} .slides-foot .agent-line-name`);
  await page.waitForSelector('.agent-pop .agent-pop-item');
  // Each row as laid out, not as drawn: the menu grows in from 96 %, so a box read as it comes is short of its rows.
  const menu = await page.evaluate(() => [...document.querySelectorAll('.agent-pop .agent-pop-item')].map((one) => `${one.textContent}:${one.offsetHeight}`));
  said(menu.length === 2 && menu[0].startsWith('Switch agent…') && menu[1].startsWith('Disconnect') && menu.every((one) => Number(one.split(':').at(-1)) <= 36) && (await page.locator('.agent-pop-head').textContent()).includes('Stand-in agent'), `the agent's name opens a small menu, its name a quiet head, Switch agent and Disconnect a line each (${menu.join(' / ')})`);
  await page.click('.agent-pop .agent-pop-item:has-text("Switch agent")');
  await page.waitForFunction(() => /printf/.test(document.querySelector('.agent-pop .front-lines-text')?.textContent ?? ''));
  said((await page.locator('.agent-pop .agent-pop-note').textContent()).includes('stays connected until it connects'), 'Switch agent shows the lines for a new agent, this one staying until it connects');
  await page.keyboard.press('Escape');
  said(await page.waitForSelector('.agent-pop', { state: 'detached', timeout: 5_000 }).then(() => true, () => false), 'and Esc puts it away');
  await scrollsNowhere('the question screen with its column', `${shown} .interview`);

  // The interview centred on the window at every size; the column inline where it clears the centred content on both
  // sides, else folded into one round button whose drawer holds the same items in the same order, its badge the
  // objective's number.
  const place = () =>
    page.evaluate(() => {
      const at = (selector) => document.querySelector(`.pane:not([hidden]) ${selector}`);
      const foot = at('.slides-foot').getBoundingClientRect();
      const rail = at('.interview-rail > .steprail');
      return { centre: Math.round((foot.left + foot.width / 2 - innerWidth / 2) * 10) / 10, inline: Boolean(rail && rail.getBoundingClientRect().width > 0), button: document.querySelectorAll('.rail-button').length, badge: document.querySelector('.rail-button .rail-badge')?.textContent ?? '' };
    });
  for (const [width, height, inline] of [[1901, 955, true], [1593, 825, false], [1135, 656, false], [808, 559, false], [390, 844, false]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    const seen = await place();
    said(Math.abs(seen.centre) <= 1 && seen.inline === inline && seen.button === (inline ? 0 : 1) && (inline || seen.badge === '2'), `at ${width}x${height}, the interview centred on the window (${seen.centre} px), the column ${inline ? 'inline' : 'folded into its button, badge 2'} (${JSON.stringify(seen)})`);
    if (inline) await oneEdge(page, said, '.pane:not([hidden]) .interview-rail > .steprail', `in a session at ${width}x${height}`, ['column-label', 'column-name', 'steprail-start', 'steprail-name', 'steprail-edit']);
    if (inline) await clearOfTop(page, said, `in a session at ${width}x${height}`);
    if (!inline) {
      await page.click('.rail-button');
      await page.waitForSelector('#mg-drawer-column.is-shown .column-help');
      const items = await columnOrder('#mg-drawer-column');
      said(items.join(',') === grouped, `its drawer holds the column's items in order (${items.join(', ')})`);
      await oneEdge(page, said, '#mg-drawer-column', `in a session's drawer at ${width}x${height}`, ['column-label', 'column-name', 'steprail-start', 'steprail-name', 'steprail-edit']);
      if (width === 390) said((await page.getAttribute('#mg-drawer-column', 'data-side')) === 'bottom', 'on a phone it comes from the bottom');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#mg-drawer-column', { state: 'detached' });
    }
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.keyboard.press('Alt+a');
  const instant = await page.evaluate(() => getComputedStyle(document.querySelector('.pane:not([hidden]) .slides-track > .mg-stage-slide')).transitionDuration);
  said(instant.split(',').every((one) => parseFloat(one) === 0), `with animations off, the slides move at once (${instant})`);
  await page.keyboard.press('Alt+a');
  said((await page.evaluate(() => document.documentElement.dataset.motion)) === 'eased', 'and on again');
  await page.setViewportSize({ width: 1920, height: 1080 });
  // Loaded again (a hard reload) on a question: the keyboard is in the answer's field, never on the menu button.
  await page.reload();
  await page.waitForSelector(`${shown} .slide.stage .card-question`);
  await page.waitForFunction(() => document.activeElement?.matches('.pane:not([hidden]) .card .mg-composer-field'), null, { timeout: 10_000 }).catch(() => {});
  said(await page.evaluate(() => document.activeElement?.matches('.pane:not([hidden]) .card .mg-composer-field') && !document.querySelector('.hamburger')?.matches(':focus')), `loaded again on a question, the answer's field has the keyboard, not the menu button (${await page.evaluate(() => document.activeElement?.className)})`);
  await page.screenshot({ path: join(shots, '2-question.png') });

  // The keys: ? shows them all; / goes to the ask-anything line.
  await page.locator('.pane:not([hidden]) .slide.stage .card-question').click();
  await page.keyboard.press('?');
  await page.waitForSelector('.sheet');
  const sheet = await page.locator('.sheet').textContent();
  said(['Approve the spec', 'Chat with your agent beside the view', 'New project', 'Load project', 'Write to your agent', 'Skip the question', 'Select a choice', 'Turn off animations'].every((one) => sheet.includes(one)), 'the ? sheet lists every action with its keys');
  const sheetHolds = await page.waitForFunction(() => document.activeElement?.matches('.sheet'), null, { timeout: 5_000 }).then(() => '', async () => ` (${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80))} has it)`);
  said(sheetHolds === '', `the sheet has the keyboard${sheetHolds}`);
  await page.keyboard.press('Escape');
  // It leaves softly (moon glass's presence), then is gone.
  said(await page.waitForSelector('.sheet', { state: 'detached', timeout: 5_000 }).then(() => true, () => false), 'Esc closes it');
  // The steps are a table the person edits in place: T opens it; End reaches the New row, Enter edits its first cell,
  // Tab goes on to the next, Enter adds it; the New row is chosen again, ↑ the one added and Alt+↑ moves it up; a cell
  // is edited where it is (typing begins it, Enter keeps it); Esc closes.
  await page.keyboard.press('t');
  await page.waitForSelector('.steps-table .mg-row');
  said((await page.locator('.steps-table .mg-row').count()) === 12, 'T opens the objectives table: the seven the agent proposed, the four every interview ends with, and a New row');
  await page.focus('.steps-table .mg-table');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.matches('.steps-table .mg-cell-input'));
  // moon glass's cell sets spell check on again for words; the panel sets it off before anything is typed (argofab-136).
  said(await page.evaluate(() => document.activeElement.spellcheck === false), 'a cell of the table being written has no spell check either');
  await page.keyboard.type('Budget');
  await page.keyboard.press('Tab');
  await page.keyboard.type('How much it may cost to make and run');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.steps-table .mg-row').length === 13);
  said((await page.locator('.steps-table .mg-row').nth(7).textContent()).includes('Budget'), 'a new step is added after the agent\'s own, before the four every interview ends with');
  await page.waitForFunction(() => document.activeElement?.matches('.steps-table .mg-table'));
  for (let past = 0; past < 5; past++) await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Alt+ArrowUp');
  await page.waitForFunction(() => document.querySelectorAll('.steps-table .mg-row')[6]?.textContent.includes('Budget'));
  said(true, 'Alt+↑ moves it up');
  // A cell edited in place: typing on the objective chosen begins it, Enter keeps it; an empty name is refused with a sentence.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('What it may cost');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.steps-table .mg-row')[6]?.textContent.includes('What it may cost'));
  said(true, 'typing on a cell edits it in place, and Enter keeps it');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.steps-table .mg-table-said');
  said((await page.locator('.steps-table .mg-table-said').textContent()) === 'An objective needs a name.', 'an objective left with no name is refused with a sentence');
  await page.keyboard.press('Escape');
  said((await page.locator('.steps-table .mg-row').nth(6).textContent()).includes('Budget'), 'and Esc leaves it as it was, the table still open');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.steps-table', { state: 'detached' });
  said((await page.locator(`${shown} .steprail .mg-outline-line`).allTextContents()).some((one) => one.includes('Budget')), 'the objectives bar shows the one added');
  // The agent revises the objectives mid-interview: one added appears in place, one taken away leaves, without a
  // reload, and what was current stays current. (Put back after, so the stand-in can go on.)
  const railNames = () => page.locator(`${shown} .steprail .mg-outline-line:not([data-kind]):not([data-line="start"]) .mg-outline-name`).evaluateAll((all) => all.map((one) => one.firstChild.textContent));
  const before = await railNames();
  const current = await nameOf(`${shown} .steprail .mg-outline-line.is-now`);
  const revised = before.filter((one) => one !== 'Platform' && one !== 'Budget');
  revised.splice(2, 0, 'Budget review');
  cli(['objectives', 'set'], revised.map((one) => `${one} | ${one === 'Budget review' ? 'What it may cost' : ''}`).join('\n'));
  await page.waitForFunction(() => [...document.querySelectorAll('.pane:not([hidden]) .steprail .mg-outline-name')].some((one) => one.firstChild.textContent === 'Budget review'));
  said(!(await railNames()).includes('Platform'), 'the agent revises the objectives: one added appears in place, one taken away leaves, with no reload');
  said((await nameOf(`${shown} .steprail .mg-outline-line.is-new`)) === 'Budget review', 'the one added comes in quietly');
  said((await nameOf(`${shown} .steprail .mg-outline-line.is-now`)) === current, 'and what was current stays current');
  said((await page.locator('.remark:has-text("Objectives"), .notice').count()) === 0, 'with no notice above the question');
  cli(['objectives', 'set'], before.map((one) => `${one} |`).join('\n'));
  await page.waitForFunction(() => [...document.querySelectorAll('.pane:not([hidden]) .steprail .mg-outline-name')].some((one) => one.firstChild.textContent === 'Platform'));
  said((await page.locator('.card-keys, .card kbd').count()) === 0, 'no key hints are drawn inline: the keys are in the ? sheet');
  said((await page.locator('.composer').count()) === 0, 'there is no second box at the bottom: the answer box is the one place to answer');
  await page.locator('.pane:not([hidden]) .slide.stage .card-question').click();
  await page.keyboard.press('/');
  await page.waitForFunction(() => document.activeElement?.matches('.pane:not([hidden]) .card .mg-composer-field'));
  said((await page.locator('.say').count()) === 0, '/ brings the keyboard to the question\'s own composer, with no box of its own');
  said((await page.locator(`${shown} .card button:has-text("Answer"), ${shown} .card button:has-text("Skip")`).count()) === 0, 'no Skip or Answer buttons: the composer sends');
  // Words and a mockup in the composer, then a single choice taken: it answers at once, with them.
  await page.fill(`${shown} .card .mg-composer-field`, 'and later my team');
  await page.setInputFiles(`${shown} .card .mg-composer input[type=file]`, { name: 'mockup.png', mimeType: 'image/png', buffer: Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(300, 1)]) });
  await page.waitForSelector(`${shown} .card .mg-composer-chip img`);
  said(true, 'a picture attached shows as a thumbnail chip');
  await page.click(`${shown} .card button.option >> nth=0`);
  said((await page.locator(`${shown} .card button.option[aria-checked="true"] .option-key`).textContent()) === '✓', 'a click only selects the choice, filled with a check');
  await page.click(`${shown} .card button.option >> nth=1`);
  said((await page.locator(`${shown} .card button.option[aria-checked="true"]`).count()) === 1, 'a click on another changes it');
  await page.click(`${shown} .card button.option >> nth=1`);
  said((await page.locator(`${shown} .card button.option[aria-checked="true"]`).count()) === 0, 'and a second click clears it');
  await page.click(`${shown} .card button.option >> nth=0`);
  said((await (await fetch(`${url}/api/state`)).json()).session.state.questions[0].answer === null, 'nothing is sent until the person sends');
  // From the send until the agent's next question, its name and a loader stand where the question was.
  await page.evaluate(() => {
    const seen = [];
    window.__loader = seen;
    new MutationObserver(() => {
      const title = document.querySelector('.pane:not([hidden]) .waiting .stage-title');
      if (title && !seen.includes(title.textContent)) seen.push(title.textContent);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  // The owner's case: the answer brings the next question in beside a bubble, which goes round it without jitter.
  // Once what came before has settled (the choices clicked above), so only what the answer brings is followed.
  await page.waitForTimeout(1_500);
  const jitter = await bubbleTurns(page, 1_500, () => page.click(`${shown} .card .mg-composer-send`));
  said(jitter.frames >= 45 && jitter.followed > 3 && jitter.worst && jitter.worst.x <= 1 && jitter.worst.y <= 1 && jitter.worst.moved <= 4, jitter.frames < 45 ? `the bubbles go round the question that comes in: too few frames to judge: ${jitter.frames} (load ${jitter.load})` : `the bubbles go round the question that comes in without jitter: over 1.5 s no bubble's axis turns back by more than 2 px more than once (${jitter.followed} followed; the worst ${JSON.stringify(jitter.worst)})`);
  await page.waitForSelector('.card[aria-labelledby="q-q2"]');
  const loader = await page.evaluate(() => window.__loader);
  said(loader.some((one) => one.startsWith('Stand-in agent has what you sent') || one.startsWith('Sent to Stand-in agent')), `between the answer and the next question, what became of it with the agent's name (${loader.join(' / ')})`);
  said((await page.locator('.stage-title:has-text("Your turn")').count()) === 0, 'and never "Your turn" while the agent owes a reply');
  const first = (await (await fetch(`${url}/api/state`)).json()).session.state.questions[0].answer;
  said(first.text === 'and later my team' && first.chosen.length === 1, 'the answer went back with its choice and its words');
  said((await page.locator('.log, .log-rows, .row').count()) === 0, 'no history below the question: only the question, its choices and the composer');

  // A done objective in the steps bar slides to its first past question, drawn as its question screen looked: the
  // question, its choices with the chosen one selected, the person's words under them, and no agent's notes; the composer
  // stays as it is, with what is half written in it, and Back to the question over it (argofab-71). ← → (nothing focused) and ‹ › slide, the steps bar
  // following; Esc comes home.
  await page.fill(`${shown} .slides-field-home .mg-composer-field`, 'half of a thought');
  await page.click(`${shown} .steprail .mg-outline-line[data-line="users"]`);
  await slidTo(`${shown} [data-slide="q-q1"]`, 'an objective in the steps bar slides to its first past question');
  const past = await page.evaluate(() => {
    const slide = document.querySelector('.pane:not([hidden]) [data-slide="q-q1"]');
    return { question: slide.querySelector('.card-question')?.textContent, chosen: [...slide.querySelectorAll('.option[aria-checked="true"]')].map((one) => one.textContent), options: slide.querySelectorAll('.option').length, words: slide.querySelector('.past-said-words')?.textContent, fields: slide.querySelectorAll('.mg-composer').length, notes: slide.querySelectorAll('.past-notes, .past-talk').length };
  });
  said(past.question === 'Who will use it?' && past.options === 5 && past.chosen.length === 1 && past.chosen[0].includes('Just me') && past.words === 'and later my team' && past.fields === 0 && past.notes === 0, `a past question as it was asked: the question, its choices with the chosen one selected, the person's words as words and in no field, no notes (${JSON.stringify(past)})`);
  said((await page.locator(`${shown} .slides-over .slides-back`).textContent()) === 'Back to the question' && (await page.inputValue(`${shown} .slides-field-home.is-here .mg-composer-field`)) === 'half of a thought', 'away from home the composer stays, with what is half written in it, and a small Back to the question over it');
  said((await page.locator(`${shown} .steprail .mg-outline-line.is-in-view[data-line="users"]`).count()) === 1, 'and the steps bar marks the objective in view');
  await scrollsNowhere('a past objective\'s slide', `${shown} .interview`);
  await page.locator(`${shown} [data-slide="q-q1"] .card-question`).click();
  // The move is slow and soft: a crossfade and a short drift, still under way at 250 ms and at rest by 700 ms.
  const sample = () => page.evaluate(() => { const slide = document.querySelector('.pane:not([hidden]) [data-slide="must-haves"]').closest('.mg-stage-slide'); const style = getComputedStyle(slide); return { opacity: Number(style.opacity), moved: style.transform !== 'none' && style.transform !== 'matrix(1, 0, 0, 1, 0, 0)' }; });
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  const midway = await sample();
  await page.waitForTimeout(450);
  const after = await sample();
  said(midway.opacity > 0.02 && midway.opacity < 0.98 && midway.moved && after.opacity > 0.99 && !after.moved, `the slide comes in as a crossfade and a drift: under way at 250 ms (${midway.opacity.toFixed(2)}), at rest by 700 ms (${after.opacity.toFixed(2)})`);
  await slidTo(`${shown} [data-slide="must-haves"]`, '→ slides to the objective after');
  await page.keyboard.press('ArrowLeft');
  await slidTo(`${shown} [data-slide="q-q1"]`, '← back to the one before');
  said((await page.locator(`${shown} .steprail .mg-outline-line.is-in-view[data-line="users"]`).count()) === 1, 'the steps bar follows the arrows');
  await page.click(`${shown} .mg-stage-nav.is-before:not(:disabled)`);
  await slidTo(`${shown} [data-slide="purpose"]`, '‹ slides to the one before');
  said((await page.locator(`${shown} .steprail .mg-outline-line.is-in-view[data-line="purpose"]`).count()) === 1, 'and the steps bar follows ‹');
  await page.click(`${shown} .mg-stage-nav.is-before:not(:disabled)`);
  await slidTo(`${shown} [data-slide="start"]`, 'Initial instructions comes first');
  said((await page.locator(`${shown} .steprail .mg-outline-line.is-in-view[data-line="start"]`).count()) === 1 && (await page.locator(`${shown} .mg-stage-nav.is-before:not(:disabled)`).count()) === 0, 'marked in the steps bar above the objectives, with no ‹ before it');
  // The › drawn as a chevron centred in its circle: its ink box's centre within three quarters of a pixel of the
  // circle's, after the nudge away from its point.
  const centred = await page.evaluate(() => {
    const button = document.querySelector('.pane:not([hidden]) .mg-stage-nav.is-after:not(:disabled)');
    const ink = button.querySelector('path').getBoundingClientRect();
    const round = button.getBoundingClientRect();
    return { x: Math.abs(ink.left + ink.width / 2 - (round.left + round.width / 2)), y: Math.abs(ink.top + ink.height / 2 - (round.top + round.height / 2)) };
  });
  said(centred.x <= 0.75 && centred.y <= 0.75, `the chevron sits centred in its circle (${centred.x.toFixed(2)} px across, ${centred.y.toFixed(2)} px down)`);
  await page.click(`${shown} .mg-stage-nav.is-after:not(:disabled)`);
  await slidTo(`${shown} [data-slide="purpose"]`, '› slides to the one after');
  await page.click(`${shown} .steprail .mg-outline-line[data-line="start"]`);
  await slidTo(`${shown} [data-slide="start"]`, 'and Initial instructions in the steps bar slides back to it');
  await page.keyboard.press('Escape');
  await slidTo(`${shown} .slide.stage`, 'Esc comes home, to the question open now');
  said((await page.locator(`${shown} .slides-field-home.is-here .mg-composer`).count()) === 1 && (await page.locator(`${shown} .slides-back`).count()) === 0, 'with nothing over the composer again');

  // Changing an earlier answer: q1 from the steps bar, in the same glass composer, its choice and words in place.
  await page.click(`${shown} .steprail .mg-outline-line[data-line="users"]`);
  await slidTo(`${shown} [data-slide="q-q1"]`, 'to change an answer, its objective in the steps bar');
  await page.click(`${shown} [data-slide="q-q1"] .past-change`);
  await page.waitForSelector(`${shown} [data-slide="q-q1"] .card button.option`);
  said((await page.locator(`${shown} [data-slide="q-q1"] .card button.option[aria-checked="true"]`).textContent()).includes('Just me') && (await page.inputValue(`${shown} .slides-field-edit.is-here .mg-composer-field`)) === 'and later my team' && (await page.textContent(`${shown} .slides-changing`)) === 'Changing: Who will use it?', 'Edit makes it live: its choices pressable, its words in the composer\'s place as they were, and a line over them saying what is being changed');
  // Esc leaves it: the answer as it was, what was half written there again, and Edit with the keyboard.
  await page.focus(`${shown} .slides-field-edit .mg-composer-field`);
  await page.keyboard.press('Escape');
  const left = await page.waitForFunction((at) => document.activeElement?.matches(`${at} .past-change`) && !document.querySelector(`${at} .card`), `${shown} [data-slide="q-q1"]`, { timeout: 5_000 }).then(() => true, () => false);
  said(left && (await page.inputValue(`${shown} .slides-field-home.is-here .mg-composer-field`)) === 'half of a thought', 'Esc leaves it as it was, with Edit under the keyboard and what was half written there again');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${shown} [data-slide="q-q1"] .card button.option`);
  said(JSON.stringify(await glassOf(`${shown} .slides-field-edit.is-here .mg-composer-row`)) === JSON.stringify(frontGlass), 'in the same glass composer');
  await page.click(`${shown} [data-slide="q-q1"] .card button.option >> nth=2`);
  await page.click(`${shown} .slides-field-edit.is-here .mg-composer-send`);
  await page.waitForSelector(`${shown} [data-slide="q-q1"] .past-card .option[aria-checked="true"]:has-text("Customers")`);
  const was = await page.locator(`${shown} [data-slide="q-q1"] .past-was`).textContent();
  said(was.includes('Just me') && was.includes('changed') && (await page.locator(`${shown} [data-slide="q-q1"] .past-was s`).count()) === 1, 'the new answer stands, the old one kept beneath it, struck through, changed');
  said((await (await fetch(`${url}/api/state`)).json()).session.state.open?.id === 'q2', 'and the question open stays open');
  // E goes to the last answer given, its Edit with the keyboard; Initial instructions, from its slide.
  await page.keyboard.press('Escape');
  await slidTo(`${shown} .slide.stage`, 'Esc home again');
  await page.locator(`${shown} .slide.stage .card-question`).click();
  await page.keyboard.press('e');
  await page.waitForFunction(() => document.activeElement?.matches('.pane:not([hidden]) .slide.is-here .past-change') && document.querySelector('.pane:not([hidden]) .slide.is-here')?.dataset.slide === 'q-q1', null, { timeout: 5_000 }).catch(() => {});
  said(await page.evaluate(() => document.activeElement?.matches('.pane:not([hidden]) .slide.is-here .past-change') && document.querySelector('.pane:not([hidden]) .slide.is-here')?.dataset.slide === 'q-q1'), 'E goes to the last answer given, its Edit by the words with the keyboard');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await slidTo(`${shown} [data-slide="start"]`, 'and ← to Initial instructions');
  said((await page.locator(`${shown} [data-slide="start"] .card-question`).textContent()) === 'You asked for' && (await page.locator(`${shown} [data-slide="start"] .mg-composer`).count()) === 0, 'Initial instructions says You asked for over the words, in no field');
  await page.click(`${shown} [data-slide="start"] .past-change`);
  await page.waitForFunction(() => document.querySelector('.pane:not([hidden]) .slides-field-edit.is-here .mg-composer-field')?.value.startsWith('A level editor'));
  await page.fill(`${shown} .slides-field-edit .mg-composer-field`, 'A level editor for a 2D platformer, with a minimap');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${shown} [data-slide="start"] .past-said-words:has-text("with a minimap")`);
  const began = await page.locator(`${shown} [data-slide="start"] .past-was`).textContent();
  said(began.includes('for a 2D platformer') && began.includes('changed') && (await (await fetch(`${url}/api/state`)).json()).session.state.briefBefore.length === 1, 'the first message changed: the new one stands, the old one kept beneath it, struck through');
  await page.keyboard.press('Escape');
  await slidTo(`${shown} .slide.stage`, 'and Esc comes home to the question still open');
  said((await page.inputValue(`${shown} .slides-field-home.is-here .mg-composer-field`)) === 'half of a thought', 'what was half written all the while is still in the composer');
  await page.fill(`${shown} .slides-field-home .mg-composer-field`, '');

  // The rest of the questions: the first two where several may be chosen; otherwise digits choose and Enter answers.
  const composer = composerHeld({ page, said, shown });
  for (let asked = 2; asked <= 5; asked++) {
    await page.waitForSelector(`.card[aria-labelledby="q-q${asked}"]`);
    await composer.at(asked);
    if (asked === 2) {
      // Twelve choices: compact tiles in columns, wider than the column, the field still in its place.
      for (const [width, height] of [[1110, 928], [1920, 1080]]) {
        await page.setViewportSize({ width, height });
        await settled(page);
        const laid = await page.evaluate(() => {
          const at = (selector) => document.querySelector(`.pane:not([hidden]) ${selector}`);
          const grid = at('.slide.stage .options');
          const body = at('.slides-body');
          return {
            columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
            wide: Math.round(grid.getBoundingClientRect().width),
            column: Math.round(at('.slides-foot').getBoundingClientRect().width),
            top: Math.round(at('.slides-foot .mg-composer-row').getBoundingClientRect().top),
            scrolls: body.scrollHeight > body.clientHeight || document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight,
            keys: [...document.querySelectorAll('.pane:not([hidden]) .slide.stage .option')].map((one) => one.querySelector('.option-key')?.textContent ?? '').join(','),
          };
        });
        const moved = await offPlace(laid.top, `${width}x${height}`, height);
        said(laid.columns > 1 && laid.wide > laid.column && moved <= 40 && !laid.scrolls, `at ${width}x${height}, twelve choices stand in ${laid.columns} columns ${laid.wide} px wide, the column's ${laid.column}, the field ${moved} px from its place, nothing scrolling`);
        said(laid.keys === '1,2,3,4,5,6,7,8,9,0,,', `their keys are 1 to 9 and 0, none past the tenth (${laid.keys})`);
      }
      // In a short window, with something said: what was said stands under the field as one line, opening on a click,
      // and the tiles are more compact; nothing scrolls, and the field is within the window.
      await fetch(`${url}/api/message`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Can every one of these be done at once?' }) });
      await page.waitForSelector(`${shown} .slides-foot .remark.agent`, { timeout: 15_000 });
      await page.setViewportSize({ width: 808, height: 559 });
      await settled(page);
      const short = await page.evaluate(() => {
        const at = (selector) => document.querySelector(`.pane:not([hidden]) ${selector}`);
        const body = at('.slides-body');
        const remark = at('.slides-foot .remark.agent');
        return { scrolls: body.scrollHeight > body.clientHeight || document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight, field: Math.round(at('.slides-foot .mg-composer-row').getBoundingClientRect().bottom), under: Math.round(remark.getBoundingClientRect().top), line: Math.round(remark.getBoundingClientRect().height) };
      });
      said(!short.scrolls && short.field <= 559 && short.line <= 30 && short.under >= short.field, `at 808×559, twelve choices with a remark fit: nothing scrolls, the field within the window, the remark one line under the field (${JSON.stringify(short)})`);
      const look = () =>
        page.evaluate(() => {
          const remarks = [...document.querySelectorAll('.pane:not([hidden]) .slides-foot .remark')].map((one) => ({ cls: one.className, text: one.textContent.slice(0, 40), role: one.getAttribute('role'), expanded: one.getAttribute('aria-expanded') }));
          const first = document.querySelector('.pane:not([hidden]) .slides-foot .remark.agent');
          const box = first?.getBoundingClientRect();
          const hit = box && document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          const active = document.activeElement;
          return { short: matchMedia('(max-height: 640px)').matches, size: [innerWidth, innerHeight], remarks, hit: hit && `${hit.tagName}.${hit.className}`, active: active && `${active.tagName}.${active.className}` };
        });
      const before = await look();
      await page.click(`${shown} .slides-foot .remark.agent`);
      const opened = await page.waitForSelector(`${shown} .slides-foot .remark.agent[aria-expanded="true"]`, { timeout: 3_000 }).then(() => true, () => false);
      if (!opened) console.log(`DEBUG remark before ${JSON.stringify(before)} after ${JSON.stringify(await look())}`);
      said(opened, 'and the remark opens in place on a click');
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.focus('.card button.option >> nth=0');
      await page.keyboard.press('0');
      said((await page.locator('.card button.option >> nth=9').getAttribute('aria-checked')) === 'true' && (await page.evaluate(() => document.activeElement === document.querySelectorAll('.pane:not([hidden]) .slide.stage .option')[9])), '0 chooses the tenth, and the keyboard goes to it (so what it shows is shown)');
      await page.keyboard.press('0');
      await page.focus('.card button.option >> nth=0');
      await page.keyboard.press('ArrowDown');
      said(await page.evaluate(() => document.activeElement === document.querySelectorAll('.pane:not([hidden]) .slide.stage .option')[3]), '↓ moves a row down the grid of three');
      await page.keyboard.press('ArrowRight');
      said(await page.evaluate(() => document.activeElement === document.querySelectorAll('.pane:not([hidden]) .slide.stage .option')[4]) && (await inView(`${shown} .slide.stage`)), '→ moves along it, the slide staying');
    }
    if ((await page.locator('.card button.option[role=checkbox]').count()) > 0) {
      // The must-haves: the person picks every one, and the next is the next question, not a question about scope.
      const many = asked === 2 ? await page.locator('.card button.option').count() : 2;
      for (let at = 0; at < many; at++) await page.click(`.card button.option >> nth=${at}`);
      said((await page.locator('.card .mg-composer-send:not(:disabled, [aria-disabled="true"])').count()) === 1, 'with choices selected and nothing written, send is enabled');
      await page.click('.card .mg-composer-send');
      continue;
    }
    if (asked === 3) {
      // The look, shown: the question's page beside its choices; pointing at a choice shows that choice's own.
      const visible = () => page.evaluate(() => document.querySelector('.pane:not([hidden]) .slide.stage .q-visual iframe:not([hidden])')?.dataset.visual ?? '');
      await page.waitForSelector(`${shown} .slide.stage .q-visual iframe`);
      said((await visible()).endsWith('look.html'), `the question shows its visual in a frame beside its choices (${await visible()})`);
      said((await page.getAttribute(`${shown} .slide.stage .q-visual iframe:not([hidden])`, 'sandbox')) === 'allow-scripts', 'sandboxed, as the prototype is');
      await previewStays({ page, said, shown, visible });
      // Moving through the choices by the keys shows each as it goes, and the picture says whose it is (argofab-19).
      const caption = () => page.evaluate(() => document.querySelector('.pane:not([hidden]) .slide.stage .q-visual-said')?.textContent ?? '');
      await page.focus('.card button.option >> nth=0');
      const first = [await visible(), await caption()];
      await page.keyboard.press('ArrowDown');
      const down = [await visible(), await caption()];
      await page.keyboard.press('1');
      const one = [await visible(), await caption(), await page.evaluate(() => document.activeElement?.textContent ?? '')];
      await page.keyboard.press('2');
      const two = [await visible(), await caption()];
      said(
        first[0].endsWith('calm.html') && first[1] === 'Keep both as they are' && down[0].endsWith('other.html') && down[1] === 'Change the light look' && one[0].endsWith('calm.html') && one[1] === 'Keep both as they are' && one[2].includes('Keep both') && two[0].endsWith('other.html') && two[1] === 'Change the light look',
        `the arrows and the number keys show each choice's own at once, said under it (${JSON.stringify({ first, down, one, two })})`,
      );
      await scaledWhole({ page, said, shown });
      await previewLarge({ page, said, shown, shots });
      for (const [width, height] of [[1000, 605], [1920, 1080]]) {
        await page.setViewportSize({ width, height });
        await settled(page);
        const placed = await page.evaluate(() => {
          const at = (selector) => document.querySelector(`.pane:not([hidden]) ${selector}`);
          const body = at('.slides-body');
          const tall = (selector) => Math.round(at(selector)?.getBoundingClientRect().height ?? -1);
          return { top: Math.round(at('.slides-foot .mg-composer-row').getBoundingClientRect().top), scrolls: body.scrollHeight > body.clientHeight, beside: at('.q-visual').getBoundingClientRect().right <= at('.slide.stage .options').getBoundingClientRect().left + 1, view: tall('.slides-track'), here: tall('.slide.is-here'), q: tall('.slide.stage .card-question'), shows: tall('.slide.stage .q-shows'), said: tall('.slide.stage .remark') };
        });
        const moved = await offPlace(placed.top, `${width}x${height}`, height);
        said(moved <= 40 && !placed.scrolls && placed.beside, `at ${width}x${height}, the visual beside the choices, nothing scrolling, the field ${moved} px from its place (${JSON.stringify(placed)})`);
      }
      await page.setViewportSize({ width: 1144, height: 739 });
      await settled(page);
      await page.screenshot({ path: join(shots, '2-visual.png') });
      await page.setViewportSize({ width: 1920, height: 1080 });
      // Layout: Golden ratio, in pages of its own at three sizes, each proportion read from the boxes (decision 0039).
      await goldenHeld(browser, url, said);
      said(!(await page.evaluate(() => document.documentElement.dataset.layout)), 'this page stays in the usual layout meanwhile');
    }
    if (asked === 4) {
      // The visual's connection is reset twice, as WSL's forwarding once did (argofab-18): never the browser's error
      // page, but the panel's words and Try again, after one try of its own; pressed, the visual comes.
      let reset = 0;
      const dropping = (route) => (reset < 2 ? (reset++, route.abort('connectionreset')) : route.continue());
      await page.route('**/visual/**/look.html*', dropping);
      // Asked to see it, the agent shows it: the open question reworded in place with a visual beside its choices.
      await fetch(`${url}/api/message`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Can I see it? Show me.' }) });
      const shownNow = await page.waitForSelector(`${shown} .slide.stage .q-visual iframe[data-visual="visual:look.html"]`, { timeout: 15_000 }).then(() => true, () => false);
      said(shownNow && (await page.locator('.card[aria-labelledby="q-q4"]').count()) === 1, 'asked to see it, the agent rewords the open question with a visual beside its choices, the same question open');
      const failed = await page.waitForSelector(`${shown} .slide.stage .q-visual-failed`, { timeout: 40_000 }).then(() => true, () => false);
      const words = failed ? await page.textContent(`${shown} .slide.stage .q-visual-failed`) : '';
      said(failed && reset === 2 && /could not be shown/.test(words) && /Try again/.test(words), `a visual whose connection is reset says so in the panel's words, after trying once by itself (${reset} reset; ${JSON.stringify(words)})`);
      await page.unroute('**/visual/**/look.html*', dropping);
      await page.click(`${shown} .slide.stage .q-visual-failed button`);
      const back = await page
        .waitForFunction((at) => !document.querySelector(`${at} .slide.stage .q-visual-failed`) && document.querySelector(`${at} .slide.stage .q-visual iframe[data-visual="visual:look.html"]:not([hidden])`), shown, { timeout: 15_000 })
        .then(() => true, () => false);
      said(back, 'Try again loads it');
    }
    if (asked === 3) await focusGlows({ page, said, shots, where: 'the interview', shot: { option: '.option', objective: '.mg-outline-line:not(.mg-outline-line-section)', chevron: '.mg-stage-nav:not(:disabled)', segment: '.segment', agent: '.agent-line-models' } });
    if (asked === 3) await wordsJudged({ page, said, shown, data }).then(() => modelChosen({ page, said, shown }));
    else {
      await page.focus('.card button.option >> nth=0');
      await page.keyboard.press('1');
      await page.keyboard.press('Enter');
    }
    if (asked === 3) {
      await page.waitForSelector('.card[aria-labelledby="q-q4"]');
      said(await inView(`${shown} .slide.stage`), 'after an answer, the next question is home, in view');
    }
  }

  composer.end();

  // The spec, drawn as a document beside its steps bar.
  await page.waitForSelector(`${shown} .spec-page h2`);
  said((await look(`${shown} .spec-page h2`).textContent()) === 'Tile Forge', 'the spec comes forward, drawn as a document');
  // Its figures: two drawn with their captions, the third marked missing; one opens full size, Esc closes it.
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .figure img').length === 2 && [...document.querySelectorAll('.pane:not([hidden]) .figure img')].every((one) => one.complete && one.naturalWidth > 0));
  said((await page.locator(`${shown} .figure figcaption`).allTextContents()).slice(0, 2).join(' / ') === 'The level, the main screen / The tile panel', 'the spec draws its two figures with their captions');
  said((await page.locator(`${shown} .figure-missing`).textContent()) === 'Figure missing: layers.png', 'and marks the one that is missing');
  await page.click(`${shown} .figure-open >> nth=0`);
  await page.waitForSelector('.lightbox img');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.lightbox', { state: 'detached' });
  said(true, 'a figure opens full size, and Esc closes it');
  said(await page.evaluate(() => { const rail = document.querySelector('.pane:not([hidden]) .steprail'); const box = rail?.getBoundingClientRect(); return Boolean(box && box.left >= 0 && box.width > 150); }), 'the column beside the spec stands whole, not cut at the edge');
  said((await page.locator(`${shown} .spec-page h3`).count()) === 12 && /a dark and a light look, following the system/.test(await page.textContent(`${shown} .spec-page`)), 'with its twelve sections, Keys and gestures and Extensions among them, its look and feel dark and light, following the system (argofab-28)');
  said((await page.locator('.segment[aria-selected="true"]').textContent()).includes('Design') && (await page.locator('#seg-spec').textContent()).trim() === 'Design' && !(await page.locator('#seg-spec').getAttribute('class')).includes('is-dim'), 'the Design segment comes alive, chosen, and says Design alone, no version mark (argofab-57)');
  await specIndex({ page, said, shown });
  await connectorsThere({ page, said, agent: 'Stand-in agent', extensions: ['Google Drive', 'itch.io'], shots });
  await focusGlows({ page, said, shots, where: 'the spec', shot: { heading: '.spec-index .mg-outline-line', action: '.spec-actions button' } });
  // With the spec out, the Interview reads the whole interview from the top: every objective with its questions and
  // answers; and an answer may be changed from there, reaching the agent as a changed answer.
  await page.keyboard.press('Control+1');
  await page.waitForSelector('#seg-interview[aria-selected="true"]');
  await slidTo(`${shown} .slide.stage`, 'with the spec out, the Interview is home where it stands');
  const pastCards = await page.locator(`${shown} .past-card[data-question^="q"]`).count();
  said(pastCards === 5 && (await page.locator(`${shown} .past-notes`).count()) === 0, `with the spec out, a slide for each past question (${pastCards}), as its screen looked, and no notes`);
  await page.click(`${shown} .steprail .mg-outline-line[data-line="users"]`);
  await slidTo(`${shown} [data-slide="q-q1"]`, 'its objective in the steps bar');
  await page.click(`${shown} [data-slide="q-q1"] .past-change`);
  await page.waitForSelector(`${shown} .slide .card button.option`);
  await page.click(`${shown} .slide .card button.option >> nth=1`);
  await page.click(`${shown} .slides-field-edit.is-here .mg-composer-send`);
  await until(page, async () => (await window.panelState()).session.state.questions[0].answer.chosen[0] === 'My team');
  await page.waitForSelector(`${shown} [data-slide="q-q1"] .past-card .option[aria-checked="true"]:has-text("My team")`);
  said(true, 'Change this answer sends a changed answer, and the section shows it');
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  said(await page.waitForSelector('.mg-backdrop-layer', { state: 'detached', timeout: 5_000 }).then(() => true, () => false), 'behind the spec, no bubbles: only behind the front screen and the interview');

  // With no question open, the same composer stays under the status: what is sent reaches the agent, and it answers.
  await page.keyboard.press('Control+1');
  await page.waitForSelector('#seg-interview[aria-selected="true"]');
  await page.click(`${shown} .slides-foot .slides-back`);
  await slidTo(`${shown} .slide.stage`, 'Back to where the interview stands brings the Interview home');
  await statusLow({ page, said, shown, what: 'the spec ready to approve' });
  await pointedAt({ page, said, shown });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await settled(page);
  await page.locator(`${shown} .stage-title`).click();
  await page.keyboard.press('/');
  await page.waitForFunction(() => document.activeElement?.matches('.pane:not([hidden]) .talk .mg-composer-field'));
  await page.keyboard.type('Can it run offline?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.remark.agent:has-text("no network")');
  said(true, 'with no question open, / brings the keyboard to the same composer, and what is sent reaches the agent, which answers');
  said(JSON.stringify(await glassOf(`${shown} .talk .mg-composer-row`)) === JSON.stringify(frontGlass), 'and that composer is the front screen\'s glass too');
  await page.waitForSelector(`${shown} .agent-line.is-listening`, { timeout: 5_000 });
  said((await page.locator(`${shown} .agent-line.is-listening`).count()) === 1 && !/inactive|working/.test(await page.locator(`${shown} .agent-line`).textContent()), 'the agent listening, its dot is lit and the line says nothing more');

  // Between waits the agent is at work, and inactive only once it has been silent too long (argofab-39).
  await quietAgent({ page, said, shown, data, hold, shots });
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  await page.waitForSelector('#seg-prototype .segment-dot');
  said(true, 'the prototype arrives as a segment marked new, the spec staying in front');
  await page.keyboard.press('Alt+s');
  await page.waitForFunction(() => document.activeElement?.closest('.pane:not([hidden]) .steprail .mg-outline-tree') !== null);
  said(true, 'Alt+S goes to the column, on Design the spec\'s index');
  await page.evaluate(() => document.querySelector('.pane:not([hidden]) .spec-index .mg-outline-line').focus());
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const third = await page.evaluate(() => document.activeElement?.textContent.trim());
  said(third === 'Screens and panels', `the arrows move through its headings (${third})`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.pane:not([hidden]) .spec-index .mg-outline-line.is-in-view')?.textContent.trim() === 'Screens and panels');
  said(true, 'Enter goes to that section, and the index marks it as in view');
  await markDrawn({ page, said, shown, where: 'Design shown again after Chat and the agent at work' });
  await page.screenshot({ path: join(shots, '3-spec.png') });

  // The prototype, chosen from the segmented control with the arrow keys, sandboxed, and working.
  await page.focus('#seg-spec');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('#seg-prototype[aria-selected="true"]');
  await page.waitForFunction(() => document.activeElement?.id === 'seg-prototype');
  said(true, 'the arrow keys move along the views');
  const frame = page.locator('iframe.prototype-frame');
  said((await frame.getAttribute('sandbox')) === 'allow-scripts', 'the prototype runs in a frame that may run scripts and nothing more');
  said((await page.locator(`${shown} button.run-button`).count()) === 1, 'with ▶ Run, to run it as an application of its own');
  const inside = page.frameLocator('iframe.prototype-frame');
  await inside.locator('#tile-stone').click();
  said((await inside.locator('#picked').textContent()) === 'Picked: stone', 'the prototype is clickable');
  await dropdownStays({ page, said });
  await inside.locator('#grid').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('?');
  said(await inside.locator('#keys.on').count() === 1, 'and has its own ? sheet of keys');
  said(await page.evaluate(() => { try { return !document.querySelector('iframe.prototype-frame').contentDocument; } catch { return true; } }), 'the panel cannot reach into it, nor it into the panel');
  await page.screenshot({ path: join(shots, '3-prototype.png') });
  await noFlash({ browser, url, said });

  await pinnedOnPrototype({ page, said, shown, shots, url, fetch });
  await areasCommented({ page, said, shown, url, fetch, agent });

  // Changes to both by keys, then approval of both together by keys.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('c');
  await changesAsked({ page, said, shown, url, fetch });
  await page.waitForSelector('iframe.prototype-frame[data-version="2"]');
  said((await page.locator('#seg-prototype').textContent()).trim() === 'Prototype', 'its segment still says Prototype alone, the version said where it is chosen');
  said((await page.frameLocator('iframe.prototype-frame').locator('#changed').textContent()) === 'Changed as asked: Add a minimap', 'C opens the chat and Enter sends what should change: the prototype came back as version 2');
  await versionsAndAlone({ page, said, shown, data });
  await triesShown({ page, said, shown, cli, shots });
  await simulationPlayed({ page, said, shown, cli, data, agent, shots });
  await devTools({ page, said });
  // On the head's word, not its middle, where the versions' menu stands and would take the keys.
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  await page.waitForSelector(`${shown} .spec-title:has-text("version 2")`);
  said((await page.locator(`${shown} .spec-page`).textContent()).includes('Changed as asked: Add a minimap'), 'Ctrl+2 shows the spec, changed too');
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  await page.keyboard.press('Control+Enter');
  // Approving brings the board forward: the plan was drafted with the spec, and the team comes next.
  await page.waitForSelector('#seg-plan[aria-selected="true"]');
  await page.waitForSelector('#pane-spec .approved', { state: 'attached' });
  said((await page.locator('#pane-spec .approved').textContent()).includes('the build is made with Mythwright'), 'Ctrl+Enter approves the three together, brings the Plan forward, and the spec says the build is made with Mythwright');
  said((await page.locator('#pane-prototype .spec-actions .comment-off[aria-disabled="true"][data-tip*="approved"]').count()) === 1, 'approved, Comment stays on the prototype, faint, its tip saying why it cannot be pressed');
  await groupsAtApproval({ page, said, shown });
  said((await page.locator('#pane-interview .steprail .mg-outline-line.is-done').count()) === (await page.locator('#pane-interview .steprail .mg-outline-line:not(.is-fixed):not([data-kind])').count()) && (await page.locator('#pane-interview .steprail .mg-outline-line.is-fixed.is-now[data-line="fleet"]').count()) === 1, 'the interview\'s own objectives are marked done, and the agent fleet, the first of those it ends with, is lit');
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  await page.screenshot({ path: join(shots, '4-approved.png') });
  await page.keyboard.press('Control+4');
  await page.waitForSelector('#seg-plan[aria-selected="true"]');
  await planAndTeam({ page, said, shown, url, shots, agent, agentEnded, fetch });
  await projectHood({ page, said, data });
  await page.keyboard.press('Control+1');
  await page.waitForSelector('.remark.agent:has-text("Thank you")');
  await page.screenshot({ path: join(shots, '5-interview.png') });
  await pillHeld({ browser, url, said });

  // Another agent takes over (as Switch agent's lines would bring it): the panel says so, quietly, by the agent's name.
  const invited = await (await fetch(`${url}/api/invitation`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json();
  await fetch(`${url}/api/agent/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ invitation: invited.code, name: 'Second agent' }) });
  said(await page.waitForSelector('.agent-took:has-text("Second agent took over from Stand-in agent")', { timeout: 10_000 }).then(() => true, () => false), 'a new agent taking over is said as a quiet line: Second agent took over from Stand-in agent');

  // The agent disconnects: the project stays as it was and the person where they were (browser-away.mjs); New project is
  // in the column, and by its key.
  page.on('dialog', (dialog) => void dialog.accept());
  const at = await page.locator('.segment[aria-selected="true"]').textContent();
  await fetch(`${url}/api/disconnect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  await until(page, async () => (await window.panelState()).agent === null);
  await settled(page);
  said((await page.locator('.segment').count()) >= 4 && (await page.locator('.segment[aria-selected="true"]').textContent()) === at, 'an agent that disconnects leaves the project readable and the person where they were');
  await page.screenshot({ path: join(shots, '11-disconnected.png') });
  await page.keyboard.press('Alt+n');
  await page.click('.projects-modal.confirm button:has-text("Start new project")');
  await page.waitForSelector('.front-line');
  await page.waitForFunction(() => document.querySelector('.front-line')?.textContent === 'Describe your next workspace', null, { timeout: 5_000 }).catch(() => {});
  said((await page.locator('.front-line').textContent()) === 'Describe your next workspace', 'New project, confirmed, goes to the front screen, with nothing of the old one');
  await page.waitForSelector('.front-column .column-load');
  said((await page.locator('.front-column .column-load + .column-name').textContent()) === 'Untitled project' && (await page.locator('.front-column .column-new').count()) === 0, 'with Load project in the column now that there are projects, the new one Untitled project beneath it, and no New project');
  await oneEdge(page, said, '.front-column', 'on the front screen', ['column-label', 'column-name']);
  await page.setViewportSize({ width: 808, height: 559 });
  await page.click('.rail-button');
  await page.waitForSelector('#mg-drawer-column.is-shown .column-help');
  await oneEdge(page, said, '#mg-drawer-column', "in the front screen's drawer at 808x559", ['column-label', 'column-name']);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#mg-drawer-column', { state: 'detached' });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.click('.front-column .column-load');
  await page.waitForSelector('.projects-modal .interviews-one');
  said((await page.locator('.projects-modal .interviews-one:has-text("Tile Forge")').textContent()).includes('building'), 'Load project lists the earlier one by its name, building');
  await page.locator('.projects-modal .interviews-one:has-text("Tile Forge")').first().click();
  await page.waitForSelector('.segment');
  said(true, 'and opens it again');

  // Every command in the palette has a key.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette li');
  const unkeyed = await page.evaluate(() => [...document.querySelectorAll('.mg-palette li')].filter((one) => !one.querySelector('kbd')).map((one) => one.textContent));
  said(unkeyed.length === 0, `every command in the palette has a key${unkeyed.length ? `; these have none: ${unkeyed.join(', ')}` : ''}`);
  await page.keyboard.press('Escape');
  agent = await fromTemplate({ page, said, shown, url, shots, standin, fetch });
  await fieldCentred({ browser, url, page, said });
  await onTheirOwn({ said, shots });
  const spelt = [...typedIn].filter(([, on]) => on).map(([field]) => field);
  said(typedIn.size > 0 && !spelt.length, `in all ${typedIn.size} kinds of field typed into, the browser's spell check was off (argofab-136)${spelt.length ? `; on in ${spelt.join(', ')}` : ''}`);
  said(true, `screenshots in ${shots}`);
} catch (error) {
  await browser.contexts()[0]?.pages()[0]?.screenshot({ path: join(shots, 'failed.png') }).catch(() => undefined);
  said(false, `${error.message}\n--- the stand-in printed ---\n${agent?.printed ?? ''}`);
} finally {
  rmSync(hold, { force: true });
  await end();
}
// What passed only on a rerun is said last, and counted (argofab-134): flaky, never just passed.
for (const line of [...flakyLines(), ...countFlaky()]) console.log(line);
const shaky = flaky.length ? `, ${flaky.length} ${flaky.length === 1 ? 'part' : 'parts'} of it flaky: ${flaky.map((one) => one.name).join(', ')}` : '';
console.log(failed.length ? `browser check failed: ${failed.length} of its checks${shaky}` : `browser check passed${shaky}`);
process.exit(failed.length ? 1 : 0);

/**
 * Whether an error came from a page the agent wrote itself: a visual, or a prototype version not written from a
 * template (its entry names none). Anything else, the panel's own script or a template's, is ours.
 */
async function prototypeError(error) {
  const where = (error.stack ?? '').match(/\/(prototype|visual)\/(\d{8}-\d{6}-[0-9a-f]{4})(?:\/(\d+))?/);
  if (!where) return false;
  if (where[1] === 'visual') return true;
  const session = (await (await fetch(`${url}/api/state`)).json().catch(() => ({}))).session;
  const entry = session?.id === where[2] ? session.entries.find((one) => one.kind === 'prototype' && one.version === Number(where[3])) : null;
  return Boolean(entry && !entry.template);
}

