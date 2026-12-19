// A question of thirty choices under headings (argofab-14), on a server of its own, the agent played through its own door:
// drawn as moon glass's long list with no heading taken for a choice, whole on the stage at three sizes of window; found
// by typing, pressed by the keys and the pointer, several at once, what is chosen said over the list and in sight; the
// same in the drawer beside another view; sent with Enter; read again on its past slide. A short question stays tiles.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const GROUPS = [
  ['Draw', ['Pencil', 'Brush', 'Fill', 'Line', 'Shapes', 'Text', 'Stamps', 'Eraser', 'Gradient', 'Pattern']],
  ['Edit', ['Select', 'Move', 'Crop', 'Rotate', 'Layers', 'Masks', 'Undo history', 'Snap to grid', 'Align', 'Group together']],
  ['Share', ['Export a picture', 'Export a sheet', 'Copy a link', 'Print', 'Send to the game', 'Versions', 'Comments', 'Templates', 'Import a picture', 'Import a sheet']],
].map(([name, choices]) => ({ name, choices }));
const OPTIONS = GROUPS.flatMap((one) => one.choices);
const STAGE = '.mg-stage-slide[data-place="here"]';
const DRAWER = '.view-drawer.chat-drawer';

export async function longChoices({ said, shots }) {
  mkdirSync(shots, { recursive: true });
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A tile map editor for my game' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    await agent('wait?timeout=0');
    await agent('objectives', { steps: [{ name: 'Must-haves', learn: 'What it has to do' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await agent('ask', { question: 'Which of these should the first version have?', options: OPTIONS, groups: GROUPS, multi: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(url);
    await page.waitForSelector(`${STAGE} .mg-choicelist`);
    await settled(page);

    // Drawn under its headings, each folded past six, and nothing cut off or under another thing, at three sizes.
    const read = (at) => page.evaluate((at) => {
      const list = document.querySelector(`${at} .mg-choicelist`);
      const shown = [...list.querySelectorAll('.mg-choice-pill')];
      const slide = list.closest('.mg-stage-slide');
      const cut = shown.filter((one) => one.querySelector('.mg-choice-pill-words').scrollWidth > one.clientWidth + 1).length;
      return { heads: [...list.querySelectorAll('.mg-choice-head')].map((one) => one.textContent), more: [...list.querySelectorAll('.mg-choice-more')].map((one) => one.textContent), shown: shown.length, headed: shown.filter((one) => /^group/i.test(one.dataset.choice)).length, tiles: document.querySelectorAll(`${at} .option`).length, cut, wide: list.scrollWidth - list.clientWidth, slide: slide ? { high: slide.clientHeight, all: slide.scrollHeight, scrolls: getComputedStyle(slide).overflowY } : null };
    }, at);
    for (const [width, height, name] of [[1920, 1080, 'wide'], [1440, 900, 'laptop'], [390, 844, 'phone']]) {
      await page.setViewportSize({ width, height });
      await settled(page);
      await page.screenshot({ path: join(shots, `23-long-${name}.png`) });
      const now = await read(STAGE);
      said(now.heads.join() === 'Draw10,Edit10,Share10' && now.more.join() === '4 more,4 more,4 more' && now.shown === 18 && !now.headed && !now.tiles && !now.cut && now.wide <= 0 && (now.slide.all <= now.slide.high + 1 || /auto|scroll/.test(now.slide.scrolls)), `at ${width}×${height} thirty choices stand under their three headings, six of each and "4 more", none cut off, all within reach (${JSON.stringify(now)})`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await settled(page);

    // Numbers press what they show, once; Shift adds; the box finds one in a folded group, folded again after, and said over the list.
    const chosen = () => page.evaluate((at) => [...document.querySelectorAll(`${at} .mg-choice-pill[aria-checked="true"]`)].map((one) => one.dataset.choice).join(), STAGE);
    await page.focus(".slides-field-home.is-here .mg-composer-field");
    await page.keyboard.press("Escape");
    said(await page.locator(`${STAGE} .mg-choice-pill:focus`).count() === 1, "Escape from the empty answer puts the keyboard on the choices");
    await page.keyboard.press('2');
    const first = await chosen();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    const second = await chosen();
    said(first === 'Brush' && second === 'Brush,Shapes', `2 presses the second once, and the arrows and Space another (${JSON.stringify({ first, second })})`);
    await page.click(`${STAGE} .mg-choice-find`);
    await page.keyboard.type('sheet');
    const found = await page.evaluate((at) => [...document.querySelectorAll(`${at} .mg-choice-pill`)].map((one) => one.dataset.choice).join(), STAGE);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    await page.fill(`${STAGE} .mg-choice-find`, '');
    // What a person sees of it: the line whole within the slide, nothing over it, and the groups folded as they were.
    const kept = await page.evaluate((at) => {
      const line = document.querySelector(`${at} .long-said > span`);
      const box = line.getBoundingClientRect();
      const slide = line.closest('.mg-stage-slide').getBoundingClientRect();
      return { line: line.textContent, seen: box.top >= slide.top && box.bottom <= slide.bottom && document.elementFromPoint(box.left + 20, (box.top + box.bottom) / 2) === line, shown: document.querySelectorAll(`${at} .mg-choice-pill`).length };
    }, STAGE);
    await page.screenshot({ path: join(shots, '23-long-chosen.png') });
    said(found === 'Export a sheet,Import a sheet' && kept.line === '3 chosen: Brush, Shapes, Import a sheet' && kept.seen && kept.shown === 18, `typing finds two of thirty; the one taken from a folded group is said over the list, in sight, with the groups as they were (${JSON.stringify({ found, kept })})`);

    // Beside another view, in the drawer: the same choices chosen, one to a row, and one more pressed there.
    await agent('prototype', { html: '<!doctype html><meta name="view" content="Map"><title>Map</title><p>The map</p>' });
    await page.waitForSelector('#seg-prototype:not([disabled])');
    await page.keyboard.press('Control+3');
    await page.waitForSelector('#seg-prototype[aria-selected="true"]');
    if (!(await page.locator(DRAWER).count())) await page.keyboard.press('Alt+c');
    await page.waitForSelector(`${DRAWER} .mg-choicelist`);
    await settled(page);
    await page.click(`${DRAWER} .mg-choice-pill[data-choice="Crop"]`);
    await page.screenshot({ path: join(shots, '23-long-drawer.png') });
    const beside = await page.evaluate((at) => {
      const pills = [...document.querySelectorAll(`${at} .mg-choice-group:first-of-type .mg-choice-pill`)];
      const line = document.querySelector(`${at} .long-said > span`);
      const box = line.getBoundingClientRect();
      return { chosen: line.textContent, seen: document.elementFromPoint(box.left + 20, (box.top + box.bottom) / 2) === line, scrolled: Math.round(document.querySelector(`${at} .side-question`).scrollTop), ground: [getComputedStyle(line.parentElement).backgroundColor, getComputedStyle(document.querySelector(at)).backgroundColor].join(' on '), columns: new Set(pills.map((one) => Math.round(one.getBoundingClientRect().left))).size, over: document.querySelector(`${at} .mg-choicelist`).getBoundingClientRect().right - document.querySelector(at).getBoundingClientRect().right };
    }, DRAWER);
    said(beside.chosen === '4 chosen: Brush, Shapes, Crop, Import a sheet' && beside.seen && beside.scrolled > 0 && beside.columns === 1 && beside.over <= 0, `in the drawer the same are chosen, one to a row, and one pressed there is chosen too, said at the top however far it is scrolled (${JSON.stringify(beside)})`);

    // Enter on a choice sends what is chosen, in the order they stand; then its past slide says them, read only.
    await page.keyboard.press('Control+1');
    // The view's tab takes the keyboard two frames after the key: the choice is given it once that is done.
    await page.waitForFunction(() => document.activeElement?.id === 'seg-interview');
    await page.waitForSelector(`${STAGE} .mg-choice-pill[data-choice="Crop"][aria-checked="true"]`);
    await page.focus(`${STAGE} .mg-choice-pill[data-choice="Crop"]`);
    await page.keyboard.press('Enter');
    const answer = await until(page, async () => (await window.panelState()).session.state.questions[0]?.answer, null, { timeout: 10_000 }).catch(() => null);
    said([...(answer?.chosen ?? [])].sort().join() === 'Brush,Crop,Import a sheet,Shapes', `Enter on a choice sends the four chosen (${JSON.stringify(answer)})`);
    const past = await until(page, () => {
      const list = document.querySelector('.past-card .mg-choicelist');
      return list && { chosen: document.querySelector('.past-card .long-said > span')?.textContent, read: [...list.querySelectorAll('.mg-choice-pill')].every((one) => one.getAttribute('aria-disabled') === 'true') };
    }, null, { timeout: 10_000 }).catch(() => null);
    said(past?.chosen === '4 chosen: Brush, Shapes, Crop, Import a sheet' && past.read, `its past slide shows the four chosen, read only (${JSON.stringify(past)})`);

    // Twelve with no heading are the tiles they were; one of thirteen asked for one takes one, and another with Shift.
    await agent('ask', { question: 'Which size of tile?', options: OPTIONS.slice(0, 12) });
    await page.waitForSelector(`${STAGE} .options .option`);
    said((await page.locator(`${STAGE} .option`).count()) === 12 && !(await page.locator(`${STAGE} .mg-choicelist`).count()), 'twelve choices with no heading are drawn as before');
    await agent('reword', { question: 'q2', text: 'Which tool first?', options: OPTIONS.slice(0, 13) });
    await page.waitForSelector(`${STAGE} .mg-choicelist`);
    await page.click(`${STAGE} .mg-choice-pill[data-choice="Fill"]`);
    await page.click(`${STAGE} .mg-choice-pill[data-choice="Line"]`);
    const one = await chosen();
    await page.click(`${STAGE} .mg-choice-pill[data-choice="Text"]`, { modifiers: ['Shift'] });
    const two = await chosen();
    await page.focus(`${STAGE} .mg-choice-pill[data-choice="Text"]`);
    await page.keyboard.press('Shift+Digit1');
    const three = await chosen();
    said(one === 'Line' && two === 'Line,Text' && three === 'Pencil,Line,Text', `asked for one, a press takes one, and Shift one more, by the pointer or its number (${JSON.stringify({ one, two, three })})`);
  } finally {
    await end();
  }
}
