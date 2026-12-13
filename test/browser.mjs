// The panel in a headless Chromium, with the stand-in agent at the other end: the invitation shown, the agent
// connecting, its questions appearing as cards, an answer and a question going back, notes filling "What we know so
// far", and the spec drawn, changed once and approved. Screenshots go to target/shots/.
//
//   node test/browser.mjs
//
// Not part of ./check: it needs a browser. It builds the panel, starts a server of its own on a free port with data
// under target/ (never the one on 7794), and stops both when it ends. It borrows playwright-core from the node_modules
// ./build borrows, and runs the Chromium named by BROWSER, or else the newest headless shell in Playwright's cache.
// BROWSER_LIBS names directories of shared libraries it needs, colon-separated, where the system lacks them.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { rig, root, settled } from './rig.mjs';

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
const { url, browser, standin, cli, end, data } = await rig();
let agent = null;
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  page.setDefaultTimeout(30_000);
  await page.goto(url);
  const shown = '.pane:not([hidden])';
  const look = (selector) => page.locator(selector).first();
  // A slide is in view when it stands where the slides' view does (the track slid to it), give or take a pixel.
  const inView = (selector) =>
    page.evaluate((selector) => {
      const slide = document.querySelector(selector)?.closest('.slide') ?? document.querySelector(selector);
      const view = document.querySelector('.pane:not([hidden]) .slides-view');
      if (!slide || !view) return false;
      return Math.abs(slide.getBoundingClientRect().left - view.getBoundingClientRect().left) < 2;
    }, selector);
  const slidTo = async (selector, line) => {
    const ok = await page.waitForFunction((selector) => {
      const slide = document.querySelector(selector)?.closest('.slide') ?? document.querySelector(selector);
      const view = document.querySelector('.pane:not([hidden]) .slides-view');
      return Boolean(slide && view && Math.abs(slide.getBoundingClientRect().left - view.getBoundingClientRect().left) < 2);
    }, selector, { timeout: 5_000 }).then(() => true, () => false);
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
  said((await page.locator('.front-line').textContent()) === 'What kind of editor do you need?', 'the front screen asks what kind of editor the person needs');
  await page.waitForFunction(() => (document.querySelector('.front .mg-composer-field')?.getAttribute('placeholder') ?? '').replace('▏', '').length >= 3);
  said(true, 'its field types out a kind of editor while empty');
  said((await page.getAttribute('.front .mg-composer-field', 'aria-label'))?.startsWith('What kind of editor do you need?'), 'a screen reader hears a steady label, not the typing');
  await page.waitForFunction(() => document.activeElement?.matches('.front .mg-composer-field'));
  said(await page.evaluate(() => !document.querySelector('.hamburger')?.matches(':focus')), 'and the menu button does not: no ring on it as the page loads');
  said(true, 'its field (moon glass\'s composer) has the keyboard as the page opens');
  said((await page.locator('.front .mg-composer-button[aria-label="Attach"]').count()) === 1 && (await page.locator('.front .front-connect').count()) === 1, 'with + to attach at its start and, until an agent is connected, Connect agent at its end');
  said((await page.locator('.mg-group, .segments, .steprail').count()) === 0 && (await page.locator('.bar .hamburger').count()) === 1 && (await page.locator('.bar-name').count()) === 0, 'and nothing else but the header is drawn, the menu at its left: no panels, views or objectives');
  said((await page.locator('.front .front-connect').textContent()).trim() === 'Connect agent' && (await page.locator('.front .mg-composer-send').count()) === 0 , 'Connect agent stands where Send is until an agent is connected');
  await page.screenshot({ path: join(shots, '0-front.png') });
  await scrollsNowhere('the front screen', '.front');
  // The bubbles behind it (moon glass's backdrop): drawn at the full tier, gone at flat.
  const layer = () => page.evaluate(() => { const found = document.querySelector('.mg-backdrop-layer'); return found ? getComputedStyle(found).visibility : 'none'; });
  said((await layer()) === 'visible', 'bubbles drift behind the front screen at the full tier');
  const tierWas = await page.evaluate(() => document.documentElement.dataset.tier);
  await page.evaluate(() => (document.documentElement.dataset.tier = 'flat'));
  await page.waitForFunction(() => { const found = document.querySelector('.mg-backdrop-layer'); return !found || getComputedStyle(found).visibility === 'hidden'; }, null, { timeout: 5_000 }).catch(() => {});
  said((await layer()) !== 'visible', `and none at the flat tier (${await layer()})`);
  await page.evaluate((tier) => (document.documentElement.dataset.tier = tier), tierWas);

  // Turn off animations, the menu's one setting: every motion instant and no bubbles at all; kept across a reload;
  // Alt+A flips it back, and the bubbles return.
  await page.click('.bar .hamburger');
  await page.waitForSelector('#sidenav .sidenav-switch');
  said((await page.getAttribute('#sidenav .sidenav-switch', 'aria-checked')) === 'false' && (await page.locator('#sidenav .sidenav-settings h2').textContent()) === 'Settings', 'the menu ends with Settings: Turn off animations, off while the system asks for motion');
  await page.click('#sidenav .sidenav-switch');
  said((await page.getAttribute('#sidenav .sidenav-switch', 'aria-checked')) === 'true' && (await page.evaluate(() => document.documentElement.dataset.motion)) === 'calm', 'flipped on, the root\'s motion is calm');
  said(await page.waitForSelector('.mg-backdrop-layer', { state: 'detached', timeout: 5_000 }).then(() => true, () => false), 'and the bubbles are gone, not slowed');
  await page.keyboard.press('Escape');
  said((await page.locator('#sidenav').count()) === 0, 'presence has no transition: the menu is gone the moment it closes');
  await page.reload();
  await page.waitForSelector('.front-line');
  said((await page.evaluate(() => document.documentElement.dataset.motion)) === 'calm' && (await page.locator('.mg-backdrop-layer').count()) === 0, 'it is kept across a reload');
  await page.locator('.front .mg-composer-field').focus();
  await page.keyboard.press('Alt+a');
  await page.waitForSelector('.mg-backdrop-layer', { timeout: 5_000 }).catch(() => {});
  said((await page.evaluate(() => document.documentElement.dataset.motion)) === 'eased' && (await layer()) === 'visible', 'Alt+A turns animations on again: motion eased, the bubbles back');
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
  // Where the front screen's field stands at the owner's size and in their window: the interview holds it there.
  const frontTop = {};
  for (const [width, height] of [[1920, 1080], [1275, 800], [1110, 928], [1000, 605]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    frontTop[`${width}x${height}`] = await page.evaluate(() => document.querySelector('.front .mg-composer-row').getBoundingClientRect().top);
  }
  await page.setViewportSize({ width: 1360, height: 860 });

  // Connect agent: the lines to paste pop from the field's top right (moon glass's presence) over the page, moving
  // nothing, and leave softly however they are put away (Esc, a click outside, Connect agent again), kept in the page
  // until they have left. With reduced motion asked of the system, they come and go at once.
  const watchLines = () =>
    page.evaluate(() => {
      const seen = [];
      const note = () => {
        const found = document.querySelector('.front-lines');
        const phase = found ? (found.dataset.presence ?? 'present') : 'gone';
        if (seen.at(-1) !== phase) seen.push(phase);
      };
      note();
      window.linesWatch?.disconnect();
      window.linesWatch = new MutationObserver(note);
      window.linesWatch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-presence'] });
      window.linesSeen = seen;
    });
  const linesWent = async (phase) => {
    await page.waitForFunction((phase) => window.linesSeen.at(-1) === phase, phase, { timeout: 5000 }).catch(() => {});
    return page.evaluate(() => window.linesSeen.join(' → '));
  };
  const field = async () => JSON.stringify(await page.locator('.front .mg-composer').boundingBox());
  const fieldBefore = await field();
  await watchLines();
  await page.click('.front .front-connect');
  const appeared = await linesWent('shown');
  said(appeared === 'gone → entering → shown', `Connect agent pops the lines to paste in (${appeared})`);
  const origin = await page.evaluate(() => document.querySelector('.front-lines').style.transformOrigin);
  said(['top right', 'right top'].includes(origin), `from the top right, under Connect agent (${origin})`);
  said((await field()) === fieldBefore, 'and the field does not move as they appear');
  for (const [how, put] of [
    ['Esc', () => page.keyboard.press('Escape')],
    ['a click outside', () => page.mouse.click(60, 800)],
    ['Connect agent again', () => page.click('.front .front-connect')],
  ]) {
    if (how !== 'Esc') {
      await page.click('.front .front-connect');
      await page.waitForSelector('.front-lines[data-presence="shown"]');
    }
    await watchLines();
    await put();
    const left = await linesWent('gone');
    said(left === 'shown → leaving → gone', `${how} puts them away softly, leaving before they are gone (${left})`);
  }
  said((await field()) === fieldBefore, 'and the field has not moved as they left');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await watchLines();
  await page.click('.front .front-connect');
  const calmIn = await linesWent('shown');
  await watchLines();
  await page.keyboard.press('Escape');
  const calmOut = await linesWent('gone');
  said(calmIn === 'gone → shown' && calmOut === 'shown → gone', `with reduced motion they come and go at once (${calmIn}; ${calmOut})`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // The menu: the hamburger opens it, frosted where the browser blurs; it holds what the header held. It closes by
  // Esc, a click outside, the hamburger and choosing an item, sliding out first each time.
  // Open: shown (entered). Closing: moon glass's presence marks it leaving in the very render that closes it, and it
  // leaves the page once its slide is over.
  const menu = '#sidenav.is-shown';
  const watchLeaving = () =>
    page.evaluate(() => {
      window.leavingSeen = false;
      const element = document.querySelector('#sidenav');
      new MutationObserver(() => element.classList.contains('is-leaving') && (window.leavingSeen = true)).observe(element, { attributes: true, attributeFilter: ['class'] });
    });
  const closed = async (how) => {
    await page.waitForSelector('#sidenav', { state: 'detached' });
    return said(await page.evaluate(() => window.leavingSeen), `${how} closes the menu, sliding it out before it leaves`);
  };
  await page.click('.bar .hamburger');
  await page.waitForSelector(menu);
  const items = await page.locator(`${menu} .sidenav-item`).allTextContents();
  said(['New interview', 'Interviews', 'Connect your agent', 'Keyboard shortcuts'].every((one) => items.some((item) => item.startsWith(one))) && (await page.locator(`${menu} .sidenav-settings .sidenav-switch`).count()) === 1, 'the hamburger opens the menu: New interview, Interviews, Connect your agent and the shortcuts, and Settings at its foot');
  said(await page.evaluate(() => document.activeElement?.closest('.sidenav') !== null), 'the keyboard goes into it');
  const glass = await page.evaluate(() => getComputedStyle(document.querySelector('.sidenav')).backdropFilter);
  said(glass.includes('blur'), `it is frosted glass where the browser blurs what is behind (${glass})`);
  await page.screenshot({ path: join(shots, '0-menu.png') });
  await watchLeaving();
  await page.keyboard.press('Escape');
  await closed('Esc');
  said(await page.evaluate(() => document.activeElement?.matches('.hamburger')), 'and the keyboard comes back to the hamburger');
  await page.keyboard.press('Alt+m');
  await page.waitForSelector(menu);
  await watchLeaving();
  await page.mouse.click(900, 600);
  await closed('A click outside');
  await page.click('.bar .hamburger');
  await page.waitForSelector(menu);
  await watchLeaving();
  await page.click('.bar .hamburger');
  await closed('The hamburger');

  // Connecting first, before anything is written: Connect your agent from the menu, the few lines to paste.
  await page.click('.bar .hamburger');
  await page.waitForSelector(menu);
  await watchLeaving();
  await page.click(`${menu} .sidenav-item:has-text("Connect your agent")`);
  await closed('Choosing an item');
  await page.waitForFunction(() => /^[a-z2-9]{5}(-[a-z2-9]{5}){3}$/.test(document.querySelector('code.code')?.textContent ?? ''));
  said((await page.locator('.connect h1').textContent()) === 'Connect your agent' && (await page.locator('.connect-brief').count()) === 0, 'Connect your agent opens before any interview, with nothing written yet');
  const code = await page.locator('code.code').textContent();
  const instructions = await page.locator('.instructions').textContent();
  said(instructions.includes(code) && instructions.includes(`--url ${url}`) && instructions.includes('do not build') && instructions.includes('wait --forever` running in the background') && instructions.trim().split('\n').length <= 4, 'the lines to paste are a few: the invitation, the address, not to build, and to keep a wait running');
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
  said((await page.locator('.front .agent-line').textContent()).replace(/\s+/g, ' ').trim() === 'Stand-in agent Stand-in 1.0' && (await page.locator('.bar .bar-agent, .bar .agent-line').count()) === 0, 'the agent and the model it said it runs on sit over Send, and no longer in the header');
  said((await page.locator('.front .front-composer .mg-composer').count()) === 1 && (await page.locator('.card').count()) === 0, 'and the first question keeps the front screen\'s look: the large line and its field, never a plain question card');
  said((await page.locator('.front .front-connect').count()) === 0 && (await page.locator('.front .mg-composer-send').count()) === 1, 'once the agent has connected, the front screen comes back with Send where Connect agent was');
  await scrollsNowhere('the front screen with an agent connected', '.front');
  await page.locator('.front .mg-composer-field').focus();
  await page.keyboard.type('A level editor');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('for a 2D platformer');
  said((await page.inputValue('.front .mg-composer-field')) === 'A level editor\nfor a 2D platformer', 'Shift+Enter makes a new line');
  await page.keyboard.press('Enter');

  // The interview goes on from the purpose: the first question is about the users.
  await page.waitForSelector(`${shown} .card .card-question`);
  said((await look(`${shown} .card-question`).textContent()) === 'Who will use it?', 'the agent does not ask the purpose again: its first question is the next');
  said((await page.locator(`${shown} .card .option`).count()) === 5, 'with its five choices');
  said((await page.locator(`${shown} .card .agent-line`).textContent()).includes('Stand-in 1.0'), 'the agent and its model sit over the answer\'s field too');
  said((await look(`${shown} .steprail-list .is-now .steprail-name`).textContent()) === 'Users', 'the steps bar beside the interview marks Users');
  said((await page.locator('.mg-group, .known').count()) === 1, 'the session takes the whole width: no side panel');
  said((await page.locator('.segments').count()) === 0, 'during the interview, with nothing to switch to, there is no views control');
  await scrollsNowhere('the question screen', `${shown} .interview`);
  said((await layer()) === 'visible', 'the bubbles drift behind the questions too');
  const cardGlass = await glassOf(`${shown} .card .mg-composer-row`);
  said(JSON.stringify(cardGlass) === JSON.stringify(frontGlass) && frontGlass?.blur.includes('blur'), `a question's field is the front screen's, glass and all (${JSON.stringify(frontGlass)} / ${JSON.stringify(cardGlass)})`);
  said((await page.locator(`${shown} .slide`).count()) >= 3 && (await inView(`${shown} .slide.stage`)) && (await page.locator(`${shown} .slides-dot, ${shown} .slides-nav`).count()) === 0, 'the interview is slides side by side, the current question\'s (home) in view, and no dots: the steps bar says where');
  // The field where it stood on the front screen, the five choices ending a notch above it; ‹ (and › where there is a
  // slide after) just outside the content, centred on it.
  for (const [width, height] of [[1920, 1080], [1275, 800], [1144, 739]]) {
    await page.setViewportSize({ width, height });
    await settled(page);
    const placed = await page.evaluate(() => {
      const box = (selector) => document.querySelector(`.pane:not([hidden]) ${selector}`)?.getBoundingClientRect();
      const last = box('.slide.stage .option:last-child'), field = box('.slides-foot .mg-composer-row'), before = box('.slides-step.is-before'), content = box('.slides-view'), column = box('.slide.stage .options');
      return { top: Math.round(field.top), gap: Math.round(field.top - last.bottom), centred: Math.round(Math.abs((before.top + before.bottom) / 2 - (content.top + content.bottom) / 2)), outside: before.right <= column.left };
    });
    const moved = frontTop[`${width}x${height}`] === undefined ? 0 : Math.round(Math.abs(placed.top - frontTop[`${width}x${height}`]));
    said(moved <= 40 && placed.gap >= 20 && placed.gap <= 32 && placed.centred <= 8 && placed.outside, `at ${width}x${height}, the field stays where the front screen had it (${moved} px from it), a notch under the last choice, and ‹ sits outside the content, centred on it (${JSON.stringify(placed)})`);
  }
  said((await page.locator(`${shown} .slide.stage .past-q`).count()) === 0, 'home shows the open question alone, no earlier answers above it');
  await page.keyboard.press('Alt+a');
  const instant = await page.evaluate(() => getComputedStyle(document.querySelector('.pane:not([hidden]) .slides-track')).transitionDuration);
  said(instant.split(',').every((one) => parseFloat(one) === 0), `with animations off, the slides move at once (${instant})`);
  await page.keyboard.press('Alt+a');
  said((await page.evaluate(() => document.documentElement.dataset.motion)) === 'eased', 'and on again');
  await page.setViewportSize({ width: 1360, height: 860 });
  // Loaded again (a hard reload) on a question: the keyboard is in the answer's field, never on the menu button.
  await page.reload();
  await page.waitForSelector(`${shown} .card .card-question`);
  await page.waitForFunction(() => document.activeElement?.matches('.pane:not([hidden]) .card .mg-composer-field'), null, { timeout: 10_000 }).catch(() => {});
  said(await page.evaluate(() => document.activeElement?.matches('.pane:not([hidden]) .card .mg-composer-field') && !document.querySelector('.hamburger')?.matches(':focus')), `loaded again on a question, the answer's field has the keyboard, not the menu button (${await page.evaluate(() => document.activeElement?.className)})`);
  await page.screenshot({ path: join(shots, '2-question.png') });

  // The keys: ? shows them all; / goes to the ask-anything line.
  await page.locator('.card-question').click();
  await page.keyboard.press('?');
  await page.waitForSelector('.sheet');
  const sheet = await page.locator('.sheet').textContent();
  said(['Approve the spec', 'Ask for changes', 'Start a new interview', 'Write to your agent', 'Skip the question', 'Select a choice', 'Turn off animations'].every((one) => sheet.includes(one)), 'the ? sheet lists every action with its keys');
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
  said((await page.locator('.steps-table .mg-row').count()) === 8, 'T opens the objectives table: the seven the agent proposed and a New row');
  await page.focus('.steps-table .mg-table');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.matches('.steps-table .mg-cell-input'));
  await page.keyboard.type('Budget');
  await page.keyboard.press('Tab');
  await page.keyboard.type('How much it may cost to make and run');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.steps-table .mg-row').length === 9);
  said((await page.locator('.steps-table .mg-row').nth(7).textContent()).includes('Budget'), 'a new step is added at the foot');
  await page.waitForFunction(() => document.activeElement?.matches('.steps-table .mg-table'));
  await page.keyboard.press('ArrowUp');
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
  said((await page.locator(`${shown} .steprail-list li`).allTextContents()).some((one) => one.includes('Budget')), 'the objectives bar shows the one added');
  // The agent revises the objectives mid-interview: one added appears in place, one taken away leaves, without a
  // reload, and what was current stays current. (Put back after, so the stand-in can go on.)
  const railNames = () => page.locator(`${shown} .steprail-list .steprail-name`).allTextContents();
  const before = await railNames();
  const current = await page.locator(`${shown} .steprail-list .is-now .steprail-name`).textContent();
  const revised = before.filter((one) => one !== 'Platform' && one !== 'Budget');
  revised.splice(2, 0, 'Budget review');
  cli(['objectives', 'set'], revised.map((one) => `${one} | ${one === 'Budget review' ? 'What it may cost' : ''}`).join('\n'));
  await page.waitForFunction(() => [...document.querySelectorAll('.pane:not([hidden]) .steprail-list .steprail-name')].some((one) => one.textContent === 'Budget review'));
  said(!(await railNames()).includes('Platform'), 'the agent revises the objectives: one added appears in place, one taken away leaves, with no reload');
  said((await page.locator(`${shown} .steprail-list li.is-new .steprail-name`).textContent()) === 'Budget review', 'the one added comes in quietly');
  said((await page.locator(`${shown} .steprail-list .is-now .steprail-name`).textContent()) === current, 'and what was current stays current');
  said((await page.locator('.remark:has-text("Objectives"), .notice').count()) === 0, 'with no notice above the question');
  cli(['objectives', 'set'], before.map((one) => `${one} |`).join('\n'));
  await page.waitForFunction(() => [...document.querySelectorAll('.pane:not([hidden]) .steprail-list .steprail-name')].some((one) => one.textContent === 'Platform'));
  said((await page.locator('.card-keys, .card kbd').count()) === 0, 'no key hints are drawn inline: the keys are in the ? sheet');
  said((await page.locator('.composer').count()) === 0, 'there is no second box at the bottom: the answer box is the one place to answer');
  await page.locator('.card-question').click();
  await page.keyboard.press('/');
  await page.waitForFunction(() => document.activeElement?.matches('.pane:not([hidden]) .card .mg-composer-field'));
  said((await page.locator('.say').count()) === 0, '/ brings the keyboard to the question\'s own composer, with no box of its own');
  said((await page.locator(`${shown} .card button:has-text("Answer"), ${shown} .card button:has-text("Skip")`).count()) === 0, 'no Skip or Answer buttons: the composer sends');
  // Words and a mockup in the composer, then a single choice taken: it answers at once, with them.
  await page.fill(`${shown} .card .mg-composer-field`, 'and later my team');
  await page.setInputFiles(`${shown} .card .mg-composer input[type=file]`, { name: 'mockup.png', mimeType: 'image/png', buffer: Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(300, 1)]) });
  await page.waitForSelector(`${shown} .card .mg-composer-chip img`);
  said(true, 'a picture attached shows as a thumbnail chip');
  await page.click(`${shown} .card .option >> nth=0`);
  said((await page.locator(`${shown} .card .option[aria-checked="true"] .option-key`).textContent()) === '✓', 'a click only selects the choice, filled with a check');
  await page.click(`${shown} .card .option >> nth=1`);
  said((await page.locator(`${shown} .card .option[aria-checked="true"]`).count()) === 1, 'a click on another changes it');
  await page.click(`${shown} .card .option >> nth=1`);
  said((await page.locator(`${shown} .card .option[aria-checked="true"]`).count()) === 0, 'and a second click clears it');
  await page.click(`${shown} .card .option >> nth=0`);
  said((await (await fetch(`${url}/api/state`)).json()).session.state.questions[0].answer === null, 'nothing is sent until the person sends');
  // From the send until the agent's next question, its name and a loader stand where the question was.
  await page.evaluate(() => {
    const seen = [];
    window.__loader = seen;
    new MutationObserver(() => {
      const title = document.querySelector('.pane:not([hidden]) .stage-title.thinking');
      if (title && !seen.includes(title.textContent)) seen.push(title.textContent);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await page.click(`${shown} .card .mg-composer-send`);
  await page.waitForSelector('.card[aria-labelledby="q-q2"]');
  const loader = await page.evaluate(() => window.__loader);
  said(loader.some((one) => one.startsWith('Stand-in agent is thinking') || one.startsWith('Sent to Stand-in agent')), `between the answer and the next question, a loader with the agent's name (${loader.join(' / ')})`);
  said((await page.locator('.stage-title:has-text("Your turn")').count()) === 0, 'and never "Your turn" while the agent owes a reply');
  const first = (await (await fetch(`${url}/api/state`)).json()).session.state.questions[0].answer;
  said(first.text === 'and later my team' && first.chosen.length === 1, 'the answer went back with its choice and its words');
  said((await page.locator('.log, .log-rows, .row').count()) === 0, 'no history below the question: only the question, its choices and the composer');

  // A done objective in the steps bar slides to its own slide: its question, the answer with its words; the field
  // gives way to Back to the current question. ← → (nothing focused) and ‹ › slide, the steps bar following; Esc comes
  // home.
  await page.click(`${shown} .steprail-list button[data-step="users"]`);
  await slidTo(`${shown} #obj-users`, 'an objective in the steps bar slides to its slide');
  const users = await page.locator(`${shown} #obj-users`).textContent();
  said(users.includes('Who will use it?') && users.includes('and later my team') && users.includes('Done'), 'a done objective\'s slide shows its question and the answer, with its words');
  said((await page.locator(`${shown} .slides-foot .slides-back`).textContent()) === 'Back to the current question' && (await page.locator(`${shown} .slides-foot .mg-composer`).count()) === 0, 'away from home, the field gives way to Back to the current question');
  said((await page.locator(`${shown} .steprail-list .is-viewing button[data-step="users"]`).count()) === 1, 'and the steps bar marks the objective in view');
  await scrollsNowhere('a past objective\'s slide', `${shown} .interview`);
  await page.locator(`${shown} #obj-users .past-name`).click();
  await page.keyboard.press('ArrowRight');
  await slidTo(`${shown} [data-slide="must-haves"]`, '→ slides to the objective after');
  await page.keyboard.press('ArrowLeft');
  await slidTo(`${shown} #obj-users`, '← back to the one before');
  said((await page.locator(`${shown} .steprail-list .is-viewing button[data-step="users"]`).count()) === 1, 'the steps bar follows the arrows');
  await page.click(`${shown} .slides-step.is-before`);
  await slidTo(`${shown} [data-slide="purpose"]`, '‹ slides to the one before');
  said((await page.locator(`${shown} .steprail-list .is-viewing button[data-step="purpose"]`).count()) === 1, 'and the steps bar follows ‹');
  await page.click(`${shown} .slides-step.is-before`);
  await slidTo(`${shown} [data-slide="start"]`, 'What you asked for comes first');
  said((await page.locator(`${shown} .steprail-start.is-viewing`).count()) === 1 && (await page.locator(`${shown} .slides-step.is-before`).count()) === 0, 'marked in the steps bar above the objectives, with no ‹ before it');
  await page.click(`${shown} .slides-step.is-after`);
  await slidTo(`${shown} [data-slide="purpose"]`, '› slides to the one after');
  await page.click(`${shown} .steprail-start`);
  await slidTo(`${shown} [data-slide="start"]`, 'and What you asked for in the steps bar slides back to it');
  await page.keyboard.press('Escape');
  await slidTo(`${shown} .slide.stage`, 'Esc comes home, to the question open now');
  said((await page.locator(`${shown} .slides-foot .mg-composer`).count()) === 1, 'with the field below again');

  // Changing an earlier answer: q1 from the steps bar, in the same glass composer, its choice and words in place.
  await page.click(`${shown} .steprail-list button[data-step="users"]`);
  await slidTo(`${shown} #obj-users`, 'to change an answer, its objective in the steps bar');
  await page.click(`${shown} #obj-users [data-question="q1"] .past-change`);
  await page.waitForSelector(`${shown} #obj-users .card .option`);
  said((await page.locator(`${shown} #obj-users .card .option[aria-checked="true"]`).textContent()).includes('Just me') && (await page.inputValue(`${shown} #obj-users .card .mg-composer-field`)) === 'and later my team', 'Edit opens its choices and its words as they were');
  said(JSON.stringify(await glassOf(`${shown} #obj-users .card .mg-composer-row`)) === JSON.stringify(frontGlass), 'in the same glass composer');
  await page.click(`${shown} #obj-users .card .option >> nth=2`);
  await page.click(`${shown} #obj-users .card .mg-composer-send`);
  await page.waitForSelector(`${shown} #obj-users [data-question="q1"] .past-chosen:has-text("Customers")`);
  const was = await page.locator(`${shown} #obj-users [data-question="q1"] .past-was`).textContent();
  said(was.includes('Just me') && was.includes('changed') && (await page.locator(`${shown} #obj-users [data-question="q1"] .past-was s`).count()) === 1, 'the new answer stands, the old one kept beneath it, struck through, changed');
  said((await (await fetch(`${url}/api/state`)).json()).session.state.open?.id === 'q2', 'and the question open stays open');
  // E goes to the last answer given, its Edit with the keyboard; What you asked for, from its slide.
  await page.keyboard.press('Escape');
  await slidTo(`${shown} .slide.stage`, 'Esc home again');
  await page.locator(`${shown} .card-question`).click();
  await page.keyboard.press('e');
  await page.waitForFunction(() => document.activeElement?.matches('.pane:not([hidden]) #obj-users [data-question="q1"] .past-change'), null, { timeout: 5_000 }).catch(() => {});
  said(await page.evaluate(() => document.activeElement?.matches('.pane:not([hidden]) #obj-users [data-question="q1"] .past-change')), 'E goes to the last answer given, its Edit with the keyboard');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await slidTo(`${shown} [data-slide="start"]`, 'and ← to What you asked for');
  await page.click(`${shown} [data-slide="start"] .past-change`);
  await page.waitForFunction(() => document.querySelector('.pane:not([hidden]) [data-slide="start"] .mg-composer-field')?.value.startsWith('A level editor'));
  await page.fill(`${shown} [data-slide="start"] .mg-composer-field`, 'A level editor for a 2D platformer, with a minimap');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${shown} [data-slide="start"] .past-brief:has-text("with a minimap")`);
  const began = await page.locator(`${shown} [data-slide="start"] .past-was`).textContent();
  said(began.includes('for a 2D platformer') && began.includes('changed') && (await (await fetch(`${url}/api/state`)).json()).session.state.briefBefore.length === 1, 'the first message changed: the new one stands, the old one kept beneath it, struck through');
  await page.keyboard.press('Escape');
  await slidTo(`${shown} .slide.stage`, 'and Esc comes home to the question still open');

  // The rest of the questions: the first two where several may be chosen; otherwise digits choose and Enter answers.
  for (let asked = 2; asked <= 5; asked++) {
    await page.waitForSelector(`.card[aria-labelledby="q-q${asked}"]`);
    if (asked === 2) {
      // Twelve choices: compact tiles in columns, wider than the column, the field still where the front screen had it.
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
            top: Math.round(at('.slides-foot .mg-composer-row').getBoundingClientRect().top),
            scrolls: body.scrollHeight > body.clientHeight || document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight,
            keys: [...document.querySelectorAll('.pane:not([hidden]) .slide.stage .option')].map((one) => one.querySelector('.option-key')?.textContent ?? '').join(','),
          };
        });
        const moved = Math.round(Math.abs(laid.top - frontTop[`${width}x${height}`]));
        said(laid.columns > 1 && laid.wide > 720 && moved <= 40 && !laid.scrolls, `at ${width}x${height}, twelve choices stand in ${laid.columns} columns ${laid.wide} px wide, the field ${moved} px from the front screen's, nothing scrolling`);
        said(laid.keys === '1,2,3,4,5,6,7,8,9,0,,', `their keys are 1 to 9 and 0, none past the tenth (${laid.keys})`);
      }
      await page.setViewportSize({ width: 1360, height: 860 });
      await page.focus('.card .option >> nth=0');
      await page.keyboard.press('0');
      said((await page.locator('.card .option >> nth=9').getAttribute('aria-checked')) === 'true', '0 chooses the tenth');
      await page.keyboard.press('0');
      await page.keyboard.press('ArrowDown');
      said(await page.evaluate(() => document.activeElement === document.querySelectorAll('.pane:not([hidden]) .slide.stage .option')[3]), '↓ moves a row down the grid of three');
      await page.keyboard.press('ArrowRight');
      said(await page.evaluate(() => document.activeElement === document.querySelectorAll('.pane:not([hidden]) .slide.stage .option')[4]) && (await inView(`${shown} .slide.stage`)), '→ moves along it, the slide staying');
    }
    if ((await page.locator('.card .option[role=checkbox]').count()) > 0) {
      // The must-haves: the person picks every one, and the next is the next question, not a question about scope.
      const many = asked === 2 ? await page.locator('.card .option').count() : 2;
      for (let at = 0; at < many; at++) await page.click(`.card .option >> nth=${at}`);
      said(await page.locator('.card .mg-composer-send').isEnabled(), 'with choices selected and nothing written, send is enabled');
      await page.click('.card .mg-composer-send');
      continue;
    }
    if (asked === 3) {
      // The look, shown: the question's page beside its choices; pointing at a choice shows that choice's own.
      const visible = () => page.evaluate(() => document.querySelector('.pane:not([hidden]) .slide.stage .q-visual iframe:not([hidden])')?.dataset.visual ?? '');
      await page.waitForSelector(`${shown} .slide.stage .q-visual iframe`);
      said((await visible()).endsWith('look.html'), `the question shows its visual in a frame beside its choices (${await visible()})`);
      said((await page.getAttribute(`${shown} .slide.stage .q-visual iframe:not([hidden])`, 'sandbox')) === 'allow-scripts', 'sandboxed, as the prototype is');
      await page.hover('.card .option >> nth=1');
      said((await visible()).endsWith('other.html'), `pointing at a choice shows its own (${await visible()})`);
      await page.mouse.move(5, 5);
      for (const [width, height] of [[1000, 605], [1920, 1080]]) {
        await page.setViewportSize({ width, height });
        await settled(page);
        const placed = await page.evaluate(() => {
          const at = (selector) => document.querySelector(`.pane:not([hidden]) ${selector}`);
          const body = at('.slides-body');
          return { top: Math.round(at('.slides-foot .mg-composer-row').getBoundingClientRect().top), scrolls: body.scrollHeight > body.clientHeight, beside: at('.q-visual').getBoundingClientRect().right <= at('.slide.stage .options').getBoundingClientRect().left + 1 };
        });
        const moved = Math.round(Math.abs(placed.top - frontTop[`${width}x${height}`]));
        said(moved <= 40 && !placed.scrolls && placed.beside, `at ${width}x${height}, the visual beside the choices, nothing scrolling, the field ${moved} px from the front screen's`);
      }
      await page.setViewportSize({ width: 1144, height: 739 });
      await settled(page);
      await page.screenshot({ path: join(shots, '2-visual.png') });
      await page.setViewportSize({ width: 1360, height: 860 });
    }
    await page.focus('.card .option >> nth=0');
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
    if (asked === 3) {
      await page.waitForSelector('.card[aria-labelledby="q-q4"]');
      said(await inView(`${shown} .slide.stage`), 'after an answer, the next question is home, in view');
    }
  }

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
  said(await page.evaluate(() => { const rail = document.querySelector('.pane:not([hidden]) .steprail'); const box = rail?.getBoundingClientRect(); return Boolean(box && box.left >= 0 && box.width > 150); }), 'the objectives bar beside the spec stands whole, not cut at the edge');
  said((await page.locator(`${shown} .spec-page h3`).count()) === 12, 'with its twelve sections, Keys and gestures and Extensions among them');
  said((await page.locator('.segment[aria-selected="true"]').textContent()).includes('Spec') && (await page.locator('#seg-spec').textContent()).includes('v1'), 'the Spec segment is chosen and says v1');
  said((await look(`${shown} .steprail-list .is-now .steprail-name`).textContent()) === 'Approve the spec', 'its objectives bar marks Approve the spec');
  // With the spec out, the Interview reads the whole interview from the top: every objective with its questions and
  // answers; and an answer may be changed from there, reaching the agent as a changed answer.
  await page.keyboard.press('Control+1');
  await page.waitForSelector('#seg-interview[aria-selected="true"]');
  await slidTo(`${shown} .slide.stage`, 'with the spec out, the Interview is home where it stands');
  const sections = await page.locator(`${shown} .slide[data-slide]`).count();
  const objectives = (await (await fetch(`${url}/api/state`)).json()).session.state.steps.length;
  said(sections === objectives + 1 && (await page.locator(`${shown} .past-q`).count()) === 5, `with the spec out, a slide for each objective and What you asked for (${sections}), with the questions and answers`);
  await page.click(`${shown} .steprail-list button[data-step="users"]`);
  await slidTo(`${shown} #obj-users`, 'its objective in the steps bar');
  await page.click(`${shown} .past-q[data-question="q1"] .past-change`);
  await page.waitForSelector(`${shown} .slide .card .option`);
  await page.click(`${shown} .slide .card .option >> nth=1`);
  await page.click(`${shown} .slide .card .mg-composer-send`);
  await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).session.state.questions[0].answer.chosen[0] === 'My team');
  await page.waitForSelector(`${shown} .past-q[data-question="q1"] .past-chosen:has-text("My team")`);
  said(true, 'Change this answer sends a changed answer, and the section shows it');
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  said(await page.waitForSelector('.mg-backdrop-layer', { state: 'detached', timeout: 5_000 }).then(() => true, () => false), 'behind the spec, no bubbles: only behind the front screen and the interview');

  // With no question open, the same composer stays under the status: what is sent reaches the agent, and it answers.
  await page.keyboard.press('Control+1');
  await page.waitForSelector('#seg-interview[aria-selected="true"]');
  await page.click(`${shown} .slides-foot .slides-back`);
  await slidTo(`${shown} .slide.stage`, 'Back to where the interview stands brings the Interview home');
  await page.locator(`${shown} .stage-title`).click();
  await page.keyboard.press('/');
  await page.waitForFunction(() => document.activeElement?.matches('.pane:not([hidden]) .talk .mg-composer-field'));
  await page.keyboard.type('Can it run offline?');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.remark.agent:has-text("no network")');
  said(true, 'with no question open, / brings the keyboard to the same composer, and what is sent reaches the agent, which answers');
  said(JSON.stringify(await glassOf(`${shown} .talk .mg-composer-row`)) === JSON.stringify(frontGlass), 'and that composer is the front screen\'s glass too');
  said((await page.locator(`${shown} .agent-line.is-listening`).count()) === 1 && !(await page.locator(`${shown} .agent-line`).textContent()).includes('(inactive)'), 'the agent listening, its dot is lit and the line says nothing more');

  // The agent's turn ends with no wait open: once the grace is over the line says so, and what the person sends then
  // is marked unheard, with a nudge to copy, until the agent runs wait again and picks it up.
  await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).waiting);
  writeFileSync(hold, '');
  await page.locator(`${shown} .talk .mg-composer-field`).fill('One more thing');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${shown} .agent-line:has-text("(inactive)")`, { timeout: 20_000 });
  const inactive = await page.getAttribute(`${shown} .agent-line .dot`, 'title');
  said(inactive.startsWith('Inactive, last listening'), `not listening, the line says (inactive), its dot grey, and when it last listened (${inactive})`);
  said((await page.locator(`${shown} .unheard`).count()) === 0, 'what it picked up before it stopped listening is not marked');
  // The nudge waits for what was sent to sit unread a while: a second here (45 to start), read from the settings.
  writeFileSync(join(data, 'settings.toml'), 'nudge_after = "1s"\n');
  await page.locator(`${shown} .talk .mg-composer-field`).fill('Are you there?');
  await page.keyboard.press('Enter');
  await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).session.entries.at(-1)?.text === 'Are you there?');
  said((await page.locator(`${shown} .unheard`).count()) === 0 && (await page.locator(`${shown} .stage-title:has-text("Sent to Stand-in agent")`).count()) === 1, 'sent, the status says so, and the nudge waits a while first');
  await page.waitForSelector(`${shown} .stage-title.unheard:has-text("Stand-in agent isn't listening.")`, { timeout: 5_000 });
  said((await page.locator(`${shown} .stage-sub`).count()) === 0 && (await page.locator(`${shown} .slides-foot .unheard`).count()) === 0, 'one voice: the status says it isn\'t listening, nothing says it may still be working, and nothing under the field');
  await page.waitForFunction(() => (document.querySelector('.pane:not([hidden]) .unheard-copy')?.getAttribute('title') ?? '') !== '', null, { timeout: 5_000 }).catch(() => {});
  const nudge = await page.getAttribute(`${shown} .unheard-copy`, 'title');
  said((await page.locator(`${shown} .unheard-copy`).textContent()) === 'Copy nudge' && nudge.includes(' wait` and answer'), `unread past nudge_after while it does not listen, the status offers a nudge to copy (${nudge})`);
  rmSync(hold, { force: true });
  await page.waitForSelector(`${shown} .unheard`, { state: 'detached', timeout: 20_000 });
  writeFileSync(join(data, 'settings.toml'), '');
  said(!(await page.locator(`${shown} .agent-line`).textContent()).includes('(inactive)'), 'the agent waits again and picks it up: the line goes, and the agent listens');
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  await page.waitForSelector('#seg-prototype .segment-dot');
  said(true, 'the prototype arrives as a segment marked new, the spec staying in front');
  await page.keyboard.press('Alt+s');
  await page.waitForFunction(() => document.activeElement?.closest('.pane:not([hidden]) .steprail-list') !== null);
  said(true, 'Alt+S goes to the steps bar');
  await page.evaluate(() => document.querySelector('.pane:not([hidden]) .steprail-list button[data-step="purpose"]').focus());
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  said(await page.evaluate(() => document.activeElement?.dataset.step === 'must-haves'), 'the arrows move through its steps');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.pane:not([hidden]) .steprail-list .is-viewing button')?.dataset.step === 'must-haves');
  said(true, 'Enter jumps to the section the step fed, and the bar marks it as in view');
  await page.screenshot({ path: join(shots, '3-spec.png') });

  // The prototype, chosen from the segmented control with the arrow keys, sandboxed, and working.
  await page.focus('#seg-spec');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('#seg-prototype[aria-selected="true"]');
  await page.waitForFunction(() => document.activeElement?.id === 'seg-prototype');
  said(true, 'the arrow keys move along the views');
  const frame = page.locator('iframe.prototype-frame');
  said((await frame.getAttribute('sandbox')) === 'allow-scripts', 'the prototype runs in a frame that may run scripts and nothing more');
  said(/^\/prototype\/[0-9-a-f]+\/1$/.test(await page.locator('a:has-text("Open alone")').getAttribute('href')), 'with a link to open it alone');
  const inside = page.frameLocator('iframe.prototype-frame');
  await inside.locator('#tile-stone').click();
  said((await inside.locator('#picked').textContent()) === 'Picked: stone', 'the prototype is clickable');
  await inside.locator('#grid').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('?');
  said(await inside.locator('#keys.on').count() === 1, 'and has its own ? sheet of keys');
  said(await page.evaluate(() => { try { return !document.querySelector('iframe.prototype-frame').contentDocument; } catch { return true; } }), 'the panel cannot reach into it, nor it into the panel');
  await page.screenshot({ path: join(shots, '3-prototype.png') });

  // A comment pinned to a spot of the prototype: comment mode, a click on the frame, Post; the agent answers in the
  // thread; resolve folds it away.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('m');
  await page.waitForSelector(`${shown} .mg-pins.is-active`);
  const box = await page.locator(`${shown} .prototype .mg-pins-layer`).boundingBox();
  await page.mouse.click(box.x + 60, box.y + 60);
  await page.waitForSelector(`${shown} .mg-pin-dialog .mg-composer-field`);
  await page.fill(`${shown} .mg-pin-dialog .mg-composer-field`, 'Make the tiles bigger');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${shown} .mg-pin[data-pin="p1"]`);
  said((await page.locator(`${shown} .mg-pins.is-active`).count()) === 0, 'comment mode, a click on the prototype, and Post pin a numbered marker there');
  const pinned = (await (await fetch(`${url}/api/state`)).json()).session.state.pins[0];
  said(pinned.spot?.path.includes('aside') && pinned.view !== undefined, `the pin keeps what was at the spot (${pinned.spot?.role} ${pinned.spot?.path})`);
  await page.click(`${shown} .mg-pin[data-pin="p1"]`);
  await page.waitForSelector(`${shown} .mg-pin-thread li.is-other:has-text("I will make that larger")`);
  said(true, 'the agent answers in the pin\'s thread');
  await page.screenshot({ path: join(shots, '3-pin.png') });
  await page.click(`${shown} .mg-pin-resolve`);
  await page.waitForSelector(`${shown} .mg-pin[data-pin="p1"]`, { state: 'detached' });
  said((await page.locator(`${shown} .mg-pins-resolved`).textContent()).includes('Show resolved (1)'), 'resolve folds it away, kept');

  // Changes to both by keys, then approval of both together by keys.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('c');
  await page.waitForSelector(`${shown} .changes`);
  await page.click(`${shown} .about-choice:has-text("Both")`);
  await page.fill(`${shown} .changes textarea`, 'Add a minimap');
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector('#seg-prototype:has-text("v2")');
  said((await page.frameLocator('iframe.prototype-frame').locator('#changed').textContent()) === 'Changed as asked: Add a minimap', 'C asks for changes and Ctrl+Enter sends them: the prototype came back as version 2');
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  await page.waitForSelector(`${shown} .spec-title:has-text("version 2")`);
  said((await page.locator(`${shown} .spec-page`).textContent()).includes('Changed as asked: Add a minimap'), 'Ctrl+2 shows the spec, changed too');
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('Control+Enter');
  // Approving brings the board forward: the plan was drafted with the spec, and the team comes next.
  await page.waitForSelector('#seg-plan[aria-selected="true"]');
  await page.waitForSelector('#pane-spec .approved', { state: 'attached' });
  said((await page.locator('#pane-spec .approved').textContent()).includes('the build is made with Mythwright'), 'Ctrl+Enter approves the three together, brings the Plan forward, and the spec says the build is made with Mythwright');
  said((await page.locator('#pane-spec .steprail-list .is-done').count()) === (await page.locator('#pane-spec .steprail-list li').count()), 'every step is marked done');
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  await page.screenshot({ path: join(shots, '4-approved.png') });
  await page.keyboard.press('Control+4');
  await page.waitForSelector('#seg-plan[aria-selected="true"]');
  // The agent writes the plan twice (all of it, then one card changed): its second write done, the board is whole.
  await page.waitForFunction(async () => ((await (await fetch('/api/state')).json()).session.state.plan?.version ?? 0) >= 2, null, { timeout: 60_000 });
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .plan-card').length >= 9);
  const columns = await page.locator(`${shown} .plan-column-head`).allTextContents();
  said(columns[0].startsWith('Backlog') && columns.length === 5, `the Plan comes forward as a board of Mythwright's columns, Backlog first (${columns.map((one) => one.split(' ')[0]).join(', ')})`);
  // The board drawn is the one read after that write: what each card waits on is set once all of them are there.
  const marked = await page
    .waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .plan-card .plan-ready').length === 2, null, { timeout: 10_000 })
    .then(() => true, () => false);
  said(marked, `the two cards that wait on nothing are marked as able to start${marked ? '' : ` (${await page.locator(`${shown} .plan-card .plan-ready`).count()} are)`}`);
  // The card has the keyboard before the key is pressed: the board may be drawn again under it as the plan arrives.
  await page.locator(`${shown} .plan-card`).filter({ has: page.locator('.plan-card-title', { hasText: 'Tile canvas' }) }).focus();
  await page.waitForFunction(() => document.activeElement?.matches('.plan-card') && document.activeElement.textContent.includes('Tile canvas'), null, { timeout: 10_000 });
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForSelector(`${shown} .plan-column:nth-child(2) .plan-card-title:has-text("Tile canvas")`, { timeout: 15_000 }).catch(async (error) => {
    const seen = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 100));
    throw new Error(`${error.message}; ${seen} had the keyboard, and the plan said ${await page.locator(`${shown} .plan-error`).textContent().catch(() => 'nothing')}`);
  });
  said(true, 'Alt+→ moves a card to the next column, in Mythwright, and it comes back drawn there');
  await page.locator(`${shown} .plan-group select`).selectOption('lane');
  said((await page.locator(`${shown} .plan-column:first-child .plan-group-head`).allTextContents()).includes('panels'), 'the cards group by workstream');
  await page.locator(`${shown} .plan-group select`).selectOption('epic');
  said((await page.locator(`${shown} .plan-column:first-child .plan-group-head`).allTextContents()).includes('Editing levels'), 'and by epic');
  said((await page.locator(`${shown} .plan-card.is-epic .plan-parts-count`).textContent()) === '0 of 3 parts done', 'an epic shows how many of its parts are done');
  await page.locator(`${shown} .plan-group select`).selectOption('none');
  await page.screenshot({ path: join(shots, '6-plan-board.png') });

  // The graph: G, from start to finish, every card worked in its lane, the epic as a halo around its parts.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('g');
  await page.waitForSelector(`${shown} .plan-graph .plan-node`);
  await page.waitForTimeout(100);
  said((await page.locator(`${shown} .plan-node`).count()) === 9 && (await page.locator(`${shown} .plan-edge.is-strong`).count()) >= 2, 'G shows the graph: every card worked, with the longest chain drawn strong');
  said((await page.locator(`${shown} .plan-epic:has-text("Editing levels")`).count()) === 1, 'and the epic as a halo around its parts');
  await page.screenshot({ path: join(shots, '7-plan-graph.png') });

  // The plan in levels: L shows the top level (the epic and what stands alone).
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('l');
  const level = `${shown} .plan-level.is-current`;
  await page.waitForSelector(`${level} .plan-node`);
  await page.waitForTimeout(100);
  said((await page.locator(`${level} .plan-node`).count()) === 7 && (await page.locator(`${level} .plan-node-face.is-epic:has-text("Editing levels")`).textContent()).includes('0 of 3 parts'), 'L shows the plan in levels, the top first: the epic, with how many of its parts are done, and the cards of no epic');
  said((await page.locator(`${level} .plan-edge`).count()) >= 2, 'drawn by what waits on what');
  await page.screenshot({ path: join(shots, '7-plan-levels.png') });

  // Into the epic: Enter on it; the level passes by as its parts come in; Backspace comes back up.
  await page.locator(`${level} .plan-node-face.is-epic`).focus();
  await page.keyboard.press('Enter');
  const passed = await page.waitForSelector(`${shown} .plan-level.is-passing`, { timeout: 2_000 }).then(() => true, () => false);
  await page.waitForSelector(`${shown} .plan-crumb.is-here:has-text("Editing levels")`);
  await page.waitForSelector(`${shown} .plan-level.is-passing`, { state: 'detached' });
  said(passed && (await page.locator(`${level} .plan-node`).count()) === 3, 'Enter goes into the epic: the level passes by, and its three parts come in, with a crumb for each level');
  await page.screenshot({ path: join(shots, '7-plan-level.png') });
  await page.keyboard.press('ArrowRight');
  said(await page.evaluate(() => Boolean(document.activeElement?.closest('.plan-level.is-current [data-card]'))), 'the arrows go from card to card of the level');
  await page.keyboard.press('Backspace');
  await page.waitForSelector(`${shown} .plan-crumb.is-here:has-text("Plan")`);
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .plan-level.is-current .plan-node').length === 7);
  await page.waitForSelector(`${shown} .plan-level.is-passing`, { state: 'detached' });
  said(true, 'Backspace goes back up to the top level');

  const centre = async (title) => {
    const at = await page.locator(`${level} .plan-node:has-text("${title}")`).boundingBox();
    return { x: at.x + at.width / 2, y: at.y + at.height / 2 };
  };
  // The cards glide to where the last change put them (which may come a moment after the server has it): aimed at
  // once they stand still, two looks a tenth of a second apart finding them where they were.
  const still = async () => {
    let was = '';
    for (let tries = 0; tries < 50; tries++) {
      await settled(page);
      const now = await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.pane:not([hidden]) .plan-level.is-current .plan-node')].map((one) => [one.textContent, Math.round(one.getBoundingClientRect().x), Math.round(one.getBoundingClientRect().y)])));
      if (now === was) return;
      was = now;
      await page.waitForTimeout(100);
    }
  };
  const drag = async (from, to, shift = false) => {
    await still();
    const a = await centre(from);
    const b = await centre(to);
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
    if (shift) await page.keyboard.up('Shift');
  };
  await drag('Save levels', 'Tile canvas');
  await page.waitForSelector(`${shown} .plan-error:has-text("cannot wait on")`);
  said(true, 'a card dragged onto one it waits on is refused with a sentence: they would wait on each other in a circle');
  await drag('Keys for every', 'Minimap');
  await page.waitForFunction(async () => {
    const board = (await (await fetch('/api/state')).json()).making.board;
    const card = (title) => board.cards.find((one) => one.title.startsWith(title));
    return card('Minimap').after.includes(card('Keys for every').id);
  });
  said(true, 'a card dragged onto another makes that one wait on it, written to Mythwright');
  // Shift and a drag: the card becomes a part of the other, and moves into it (the plan recomposed, not redrawn).
  await drag('Zoom jumps', 'Editing levels', true);
  await page.waitForFunction(async () => {
    const board = (await (await fetch('/api/state')).json()).making.board;
    const card = (title) => board.cards.find((one) => one.title.startsWith(title));
    return card('Zoom jumps').partOf === card('Editing levels').id;
  }, null, { timeout: 15_000 }).catch(async (error) => {
    const board = (await (await fetch(`${url}/api/state`)).json()).making.board;
    const card = (title) => board.cards.find((one) => one.title.startsWith(title));
    throw new Error(`${error.message}; Zoom jumps is part of "${card('Zoom jumps').partOf}", and Editing levels waits on ${JSON.stringify(card('Editing levels').after)}; the plan said ${await page.locator(`${shown} .plan-error`).textContent().catch(() => 'nothing')}`);
  });
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .plan-level.is-current .plan-node').length === 6);
  said(true, 'Shift and a drag onto a card makes it one of that card\'s parts, written to Mythwright, and it leaves the level');

  // A card added by N, with what it waits on chosen in the editor.
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.activeElement?.matches('.plan-editor input'));
  await page.keyboard.type('Tile palette');
  await page.locator('.plan-after-one:has-text("Tile canvas") input').check();
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector(`${level} .plan-node:has-text("Tile palette")`, { timeout: 10_000 }).catch(async (error) => {
    throw new Error(`${error.message}; the plan said: ${await page.locator(`${shown} .plan-error`).textContent().catch(() => 'nothing')}`);
  });
  said(true, 'N adds a card, with what it waits on, and it is drawn where it belongs');

  // A click opens a card's details: what the board knows of it, a comment that lands on the card in Mythwright, and
  // a checkpoint marked.
  await still();
  const minimap = await centre('Minimap');
  await page.mouse.click(minimap.x, minimap.y);
  await page.waitForSelector('.plan-details .plan-details-title:has-text("Minimap")');
  said((await page.locator('.plan-details').textContent()).includes('Waits on Tile canvas with pan and zoom, Keys for every command'), 'a click opens the card\'s details: what it waits on, and the rest the board knows');
  await page.fill('.plan-details textarea', 'Make it a corner overlay');
  await page.click('.plan-details button:has-text("Comment")');
  await page.waitForSelector('.plan-details-comments li:has-text("Make it a corner overlay")');
  said(true, 'a comment on the card lands on it in Mythwright, and shows there');
  await page.click('.plan-details button:has-text("Mark as a checkpoint")');
  await page.waitForSelector(`${level} .plan-node:has-text("Minimap") .plan-checkpoint`);
  said(true, 'the card is marked a checkpoint, and the graph shows it');
  await page.screenshot({ path: join(shots, '7-plan-details.png') });
  await page.click('.plan-details button[aria-label="Close the card\'s details"]');

  // A comment pinned on a card of the graph, answered by the agent in its thread.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('m');
  await page.waitForSelector(`${shown} .plan-graph.is-commenting`);
  const pinOn = await page.locator(`${level} .plan-node:has-text("Layers panel"), ${level} .plan-node:has-text("Save levels")`).first().locator('.mg-pins-layer').boundingBox();
  await page.mouse.click(pinOn.x + pinOn.width / 2, pinOn.y + pinOn.height / 2);
  await page.waitForSelector(`${shown} .mg-pin-dialog .mg-composer-field`);
  await page.fill(`${shown} .mg-pin-dialog .mg-composer-field`, 'Split undo from redo');
  await page.keyboard.press('Enter');
  // The pin's own marker, by its id once the server has it (not the draft drawn while it is being posted).
  const planPin = await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).session.state.pins.find((one) => one.target === 'plan')?.id, null, { timeout: 15_000 }).then((found) => found.jsonValue());
  await page.click(`${level} .plan-node .mg-pin[data-pin="${planPin}"]`);
  await page.waitForSelector(`${shown} .mg-pin-thread li.is-other:has-text("split it into two cards")`);
  said(true, 'a comment pinned on a card of the plan is answered by the agent in its thread');
  await page.keyboard.press('Escape');
  await page.keyboard.press('m');

  // What Mythwright sets up for the application, as the agent proposed it: one left out, saved.
  await page.locator(`${shown} .spec-title`).click();
  await page.waitForFunction(async () => Boolean((await (await fetch('/api/state')).json()).session.state.setup), null, { timeout: 30_000 });
  await page.keyboard.press('Control+5');
  await page.waitForSelector('#seg-setup[aria-selected="true"]');
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .setup-item').length === 4);
  said((await page.locator(`${shown} .setup-item .setup-command input`).first().inputValue()) === 'project environment {project} dev add', 'Ctrl+5 shows what Mythwright sets up, each with the mw command that does it');
  const design = await page.evaluate(() => [...document.querySelectorAll('.pane:not([hidden]) .setup-item .setup-name')].findIndex((one) => one.value === 'Design library'));
  await page.locator(`${shown} .setup-item`).nth(design).locator('input[type="checkbox"]').uncheck();
  await page.keyboard.press('Control+s');
  await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).session.state.setup.find((one) => one.name === 'Design library')?.keep === false);
  said(true, 'one is left out, and Ctrl+S saves the setup');
  await page.screenshot({ path: join(shots, '8-setup.png') });

  // The team the agent proposed, as a table: an agent brought by the person added, saved, and the build started.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('Control+6');
  await page.waitForSelector('#seg-team[aria-selected="true"]');
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .team-table tbody tr').length === 5);
  said(true, 'Ctrl+6 shows the team the agent proposed, as a table');
  said((await page.locator(`${shown} .team-worth`).textContent()).includes("files's cards are reviewed by the program that wrote them"), 'it says what is worth saying: a card reviewed by the program that wrote it');
  await page.click(`${shown} button:has-text("Bring one")`);
  await page.waitForFunction(() => document.activeElement?.matches('.team-table tbody tr:last-child input'), null, { timeout: 10_000 }).catch(async (error) => {
    const seen = await page.evaluate(() => ({ rows: document.querySelectorAll('.pane:not([hidden]) .team-table tbody tr').length, focused: document.activeElement?.outerHTML.slice(0, 120) }));
    throw new Error(`${error.message}; the team shows ${seen.rows} rows, and ${seen.focused} has the keyboard`);
  });
  await page.keyboard.type('gemini');
  await page.keyboard.press('Control+s');
  await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).session.state.team.members.length === 6);
  said(true, 'Bring one adds an agent of the person\'s own, and Ctrl+S saves the team');
  await page.screenshot({ path: join(shots, '9-team.png') });
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('Alt+b');
  await page.waitForSelector('.team-start');
  const starting = await page.locator('.team-start').textContent();
  said(starting.includes('1 card') && starting.includes('Keys for every command') && starting.includes('stay in Backlog'), 'Start building says how many cards start at once, who takes them, and that the rest stay in Backlog');
  said(starting.includes('First Mythwright sets up what you kept for the application: dev, Build times, How it is built.'), 'and what Mythwright sets up first');
  await settled(page);
  await page.screenshot({ path: join(shots, '10-start.png') });
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector(`${shown} .team-invites pre:has-text("enrol_standin")`);
  said(true, 'the team is made, the first card goes to Ready, and the brought agent\'s invitation is shown once');
  said((await agentEnded) === 0, 'the stand-in ended once the build started');
  const kept = (await (await fetch(`${url}/api/state`)).json()).session.state.notes;
  said(kept.length === 6 && kept[0].text.startsWith('For: A level editor'), 'the agent\'s notes are still kept with the session, though the panel shows none');
  const toldOf = agent.printed.split('\n').filter((line) => line.includes('changed their answer') || line.includes('changed what they want')).join(' / ');
  said(toldOf.includes('changed their answer to q1 (Who will use it?): they chose Customers, wrote "and later my team", where before they chose Just me') && toldOf.includes('they chose My team, wrote "and later my team", where before they chose Customers') && toldOf.includes('changed what they want to build'), `the agent was told of each changed answer and of the changed beginning, with what each said before (${toldOf})`);
  said(/commented at pin p1 on the prototype \(version 1; [^)]*at: [^)]*path [^)]*aside/.test(agent.printed), 'the agent was told the spot, the view and what is there');
  said(agent.printed.includes('mockup.png') && agent.printed.includes('argofab files → What the person attached'), 'the agent was told of the mockup, with its path, and listed the files');
  said(agent.printed.includes('The person changed the plan on the board: moved "Tile canvas with pan and zoom" to ready'), 'the agent was told of the person\'s changes to the plan');
  said(agent.printed.includes('commented on "Minimap"') && agent.printed.includes('Make it a corner overlay'), 'and of the comment on the card');
  await page.keyboard.press('Control+1');
  await page.waitForSelector('.remark.agent:has-text("Thank you")');
  await page.screenshot({ path: join(shots, '5-interview.png') });

  // The agent disconnects: the interview stays as it was, with the ways on; Interviews and New interview are always there.
  page.on('dialog', (dialog) => void dialog.accept());
  await fetch(`${url}/api/disconnect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  await page.waitForSelector('.away:has-text("Your agent disconnected")');
  said((await page.locator('.segment').count()) >= 4 && (await page.locator('.away button:has-text("New interview")').count()) === 1, 'an agent that disconnects leaves the interview readable, with Reconnect and New interview');
  await page.screenshot({ path: join(shots, '11-disconnected.png') });
  await page.click('.away button:has-text("Reconnect")');
  await page.waitForSelector('.connect h1');
  await page.click('.connect button:has-text("Back to the interview")');
  await page.waitForSelector('.away');
  said(true, 'Reconnect shows the connect instructions, and Back to the interview comes back');
  await page.click('.away button:has-text("New interview")');
  await page.waitForSelector('.front-line');
  said((await page.locator('.front-line').textContent()) === 'What kind of editor do you need?', 'New interview goes to the front screen, with nothing of the old one');
  await page.keyboard.press('Alt+i');
  await page.waitForSelector('.interviews-one');
  await page.locator('.interviews-one:has-text("A level editor")').first().click();
  await page.waitForSelector('.away');
  said(true, 'Interviews opens the earlier interview again');

  // Every command in the palette has a key.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette li');
  const unkeyed = await page.evaluate(() => [...document.querySelectorAll('.mg-palette li')].filter((one) => !one.querySelector('kbd')).map((one) => one.textContent));
  said(unkeyed.length === 0, `every command in the palette has a key${unkeyed.length ? `; these have none: ${unkeyed.join(', ')}` : ''}`);
  await page.keyboard.press('Escape');
  said(true, `screenshots in ${shots}`);
} catch (error) {
  await browser.contexts()[0]?.pages()[0]?.screenshot({ path: join(shots, 'failed.png') }).catch(() => undefined);
  said(false, `${error.message}\n--- the stand-in printed ---\n${agent?.printed ?? ''}`);
} finally {
  rmSync(hold, { force: true });
  await end();
}
console.log(failed.length ? `browser check failed: ${failed.length} of its checks` : 'browser check passed');
process.exit(failed.length ? 1 : 0);
