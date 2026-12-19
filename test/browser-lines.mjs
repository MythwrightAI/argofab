// The lines to paste to the agent on the front screen, before any agent is connected: how they come and go (moon
// glass's presence, softly or at once), and the keyboard in them (the owner, 2026-12-13): Enter in the field opens them
// with nothing typed too, the first option has the keyboard, ↑ ↓ and Tab go round Copy agent instructions and See the
// full instructions, Enter or Space acts, and Esc gives the field back with what was typed. The lines are copied, never
// shown inline; See the full instructions shows them, and everything the agent is told after.

import { join } from 'node:path';
import { pasted } from './rig.mjs';

const focused = (page) =>
  page.evaluate(() => {
    const at = document.activeElement;
    return at?.matches('.front-lines-copy') ? 'Copy' : at?.matches('.front-lines-all') ? 'See' : at?.matches('.front .mg-composer-field') ? 'field' : at?.className || at?.tagName;
  });

export async function connectLines({ page, url, said, shots }) {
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
  // The system asks for reduced motion, and the panel follows it (Follow the system: animations were turned on above).
  await page.evaluate(() => localStorage.removeItem('panel.animations'));
  await page.reload();
  await page.waitForSelector('.front .front-connect');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await watchLines();
  await page.click('.front .front-connect');
  const calmIn = await linesWent('shown');
  await watchLines();
  await page.keyboard.press('Escape');
  const calmOut = await linesWent('gone');
  said(calmIn === 'gone → shown' && calmOut === 'shown → gone', `with reduced motion they come and go at once (${calmIn}; ${calmOut})`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await linesByKeys({ page, url, said, shots });
}

async function linesByKeys({ page, url, said, shots }) {
  await page.context().grantPermissions(['clipboard-write'], { origin: url });
  const fieldNow = '.front .mg-composer-field';
  await page.locator(fieldNow).focus();
  await page.fill(fieldNow, '');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.front-lines[data-presence="shown"]', { timeout: 5000 }).catch(() => {});
  await page.screenshot({ path: join(shots, '0-lines-by-keys.png') });
  said((await page.locator('.front-lines').count()) === 1 && (await focused(page)) === 'Copy' && (await page.inputValue(fieldNow)) === '', `Enter in the empty field with no agent opens the lines, Copy with the keyboard (${await focused(page)})`);
  // With the interview in files no way that cannot work is shown (the owner, 2026-12-13): Copy agent instructions and
  // its link alone, with no headings and no long text inline.
  const heads = await page.locator('.front-lines .front-way-head').allTextContents();
  const popover = (await page.locator('.front-lines button').allTextContents()).join(' | ');
  said(heads.length === 0 && (await page.locator('.front-lines .front-way').count()) === 0 && (await page.locator('.front-lines pre').count()) === 0 && popover === 'Copy agent instructions | See the full instructions' && !/Interview me/.test(await page.locator('.front-lines').textContent()), `with the interview in files only Copy agent instructions and See the full instructions are shown, no headings, nothing inline (${popover})`);
  const went = [];
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    went.push(await focused(page));
  }
  const round = 'See Copy See Copy See Copy See Copy See';
  said(went.join(' ') === round, `↓ ↑ Tab and Shift+Tab go round Copy agent instructions and See the full instructions, and no further (${went.join(' ')})`);
  // Each press acts once, and Esc pressed the moment it has opened closes it (the keyboard may not have reached it yet).
  let asked = 0;
  let shownCopied = '';
  const count = (request) => request.url().endsWith('/api/instructions') && (asked += 1);
  page.on('request', count);
  for (const key of ['Enter', ' ']) {
    asked = 0;
    await page.keyboard.press(key);
    const opened = await page.waitForSelector('.everything', { timeout: 5000 }).then(() => true, () => false);
    said(asked === 1, `${key === ' ' ? 'Space' : 'Enter'} on See the full instructions asks for it once (${asked})`);
    if (opened && !shownCopied) {
      shownCopied = (await page.locator('.everything-copied').textContent().catch(() => '')) ?? '';
      const told = (await page.locator('.everything-text').textContent().catch(() => '')) ?? '';
      said(/--url/.test(shownCopied) && told.includes('## The commands'), 'it shows what is copied, and under it everything the agent is told as it connects');
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('.everything', { state: 'detached', timeout: 5000 }).catch(() => {});
    said(opened && (await page.locator('.front-lines').count()) === 1 && (await focused(page)) === 'See', `${key === ' ' ? 'Space' : 'Enter'} on See the full instructions opens it, and Esc there gives the keyboard back to it, the popover still open (${await focused(page)})`);
  }
  page.off('request', count);
  await page.keyboard.press('Shift+Tab');
  await page.waitForFunction(() => !document.querySelector('.front-lines-copy')?.hasAttribute('aria-disabled'), null, { timeout: 5000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.front-lines-copy')?.textContent?.startsWith('Copied'), null, { timeout: 5000 }).catch(() => {});
  const copied = await pasted(page);
  said((await page.locator('.front-lines-copy').textContent()).startsWith('Copied') && copied === shownCopied && /--url/.test(copied) && /MCP connection to this panel/.test(copied), 'Enter on Copy agent instructions copies the lines See the full instructions shows, the MCP line among them');
  await page.keyboard.press('Tab');
  await quickReturn(page, said);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.front-lines', { state: 'detached', timeout: 5000 }).catch(() => {});
  said((await page.locator('.front-lines').count()) === 0 && (await focused(page)) === 'field', `Esc puts them away and gives the field the keyboard (${await focused(page)})`);
  await page.keyboard.type('A paint app');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.front-lines[data-presence="shown"]', { timeout: 5000 }).catch(() => {});
  const inLines = await focused(page);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.front-lines', { state: 'detached', timeout: 5000 }).catch(() => {});
  said(inLines === 'Copy' && (await focused(page)) === 'field' && (await page.inputValue(fieldNow)) === 'A paint app', `with words written, Enter opens them too, and Esc gives the field back with the words kept (${inLines}, then ${await focused(page)})`);
  await page.fill(fieldNow, '');
}

// Reproduce a fast Shift+Tab between closing the sheet and the next paint (argofab-174).
// The normal keyboard and clipboard check still exercises the browser's real keys.
async function quickReturn(page, said) {
  await page.keyboard.press('Enter');
  await page.waitForSelector('.everything:focus');
  const stayed = await page.evaluate(async () => {
    const see = document.querySelector('.front-lines-all');
    const copy = document.querySelector('.front-lines-copy');
    const press = (key, shiftKey = false) =>
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
    const paint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await paint();
    let reached = false;
    const observer = new MutationObserver(() => {
      if (document.querySelector('.everything')) return;
      observer.disconnect();
      if (document.activeElement !== see) return;
      press('Tab', true);
      reached = document.activeElement === copy;
    });
    observer.observe(document.body, { childList: true, subtree: true });
    press('Escape');
    await paint();
    observer.disconnect();
    return reached && document.activeElement === copy;
  });
  said(stayed, 'after Escape and a quick Shift+Tab, Copy keeps the keyboard through the next paint');
}
