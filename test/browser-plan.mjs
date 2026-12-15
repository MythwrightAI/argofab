// The browser check's second half (test/browser.mjs drives the first and calls this): from the approved spec on, the
// plan on the board (columns, the graph, levels, a card's details, pins), what Mythwright sets up, and the team, the
// build started; then what the agent was told of it all.

import { join } from 'node:path';
import { settled, until } from './rig.mjs';
import { pillGlides } from './browser-glide.mjs';

/**
 * After approval the interview goes on at the agent fleet: the agent asks about it one question at a time, its team
 * drawn beside the question; the person changes a role by a choice, the answer is recorded, and the plan comes next.
 */
async function fleetAsked({ page, said, shown, url, agent, fetch }) {
  const last = () => (agent?.printed ?? '').trim().split('\n').filter((one) => !one.startsWith('    ')).slice(-6).map((one) => one.slice(0, 140)).join(' / ');
  // What the server says, read here until it holds (or not, after `ms`).
  const until = async (holds, ms) => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise((done) => setTimeout(done, 250))) {
      const session = (await (await fetch(`${url}/api/state`)).json()).session;
      if (holds(session)) return true;
    }
    return false;
  };
  const lit = await until((session) => session.state.open?.question === 'Who should review the work?', 30_000);
  await page.keyboard.press('Control+1');
  await page.waitForSelector(`${shown} .slide.stage .card-question:has-text("Who should review the work?")`, { timeout: 15_000 });
  const fixed = await page.evaluate((shown) => [...document.querySelectorAll(`${shown} .steprail .mg-outline-line.is-fixed`)].map((one) => `${one.textContent.trim()}${one.classList.contains('is-now') ? ' (now)' : ''}`), shown);
  const drawn = await page.locator(`${shown} .slide.stage .q-visual img[data-visual$="team.svg"], ${shown} .slide.stage .q-visual iframe[data-visual$="team.svg"]`).count();
  said(lit && fixed.length === 4 && /^9Agent fleet.*\(now\)$/.test(fixed[0]) && drawn === 1, `approved, the agent fleet is lit and asked about, its team drawn beside the question (${fixed.join(', ')}${lit && drawn === 1 ? '' : `; asked ${lit}, drawn ${drawn}; ${last()}`})`);
  await page.locator(`${shown} .slide.stage button.option:has-text("A council of two")`).click();
  await page.keyboard.press('Enter');
  const recorded = await until((session) => session.state.questions.some((one) => one.question === 'Who should review the work?' && one.answer?.chosen[0] === 'A council of two'), 10_000);
  // The plan comes next: the agent moves on to it (and may move on again before this looks, so its step is read).
  const next = await until((session) => session.state.team?.seats === 2 && session.entries.some((one) => one.kind === 'step' && one.step === 'plan-review'), 30_000);
  said(recorded && next, `the person changes a role by a choice: the answer is recorded, the team changes, and the plan comes next${recorded && next ? '' : ` (recorded ${recorded}, next ${next}; ${last()})`}`);
  await page.keyboard.press('Control+4');
  await page.waitForSelector('#seg-plan[aria-selected="true"]');
}

/**
 * The map read and a card opened in it (argofab-83): the lanes' names over no other name, every title whole or ending in
 * its ellipsis at a line's end; the card's drawer slides in from the right, the map ends where it begins with the card
 * whole in view, its lines lit and the rest dimmed; Esc slides it out. S and 0 go to what can start now and the whole.
 */
async function mapRead({ page, said, shown }) {
  const names = await page.evaluate((shown) => {
    const boxes = [...document.querySelectorAll(`${shown} :is(.plan-lane-name, .plan-epic-name, .plan-band-name, .plan-node-face)`)].map((one) => ({ name: one.textContent.slice(0, 20), box: one.getBoundingClientRect() }));
    const over = [];
    boxes.forEach((a, at) => boxes.slice(at + 1).forEach((b) => a.box.left < b.box.right && b.box.left < a.box.right && a.box.top < b.box.bottom && b.box.top < a.box.bottom && over.push(`${a.name} / ${b.name}`)));
    const cut = [...document.querySelectorAll(`${shown} .plan-node-title`)].filter((one) => { const face = one.closest('.plan-node-face').getBoundingClientRect(); return one.getBoundingClientRect().bottom > face.bottom - 4; }).map((one) => one.textContent);
    return { over, cut, tips: document.querySelectorAll(`${shown} .plan-node-face[title]`).length };
  }, shown);
  said(!names.over.length && !names.cut.length && names.tips === 0, `no name of the map lies on another or on a card, no title is cut through a line, and no tip covers a card (${JSON.stringify(names)})`);
  const face = page.locator(`${shown} .plan-node:has-text("Place and move tiles") .plan-node-face`);
  const at = await face.boundingBox();
  await page.evaluate(() => {
    window.__slid = [];
    const look = () => {
      const one = document.querySelector('.plan-details');
      if (one) window.__slid.push(Math.round(one.getBoundingClientRect().left));
      if (window.__slid.length < 60) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await page.waitForSelector('.plan-details[data-presence="shown"]');
  await settled(page);
  const open = await page.evaluate((shown) => {
    const rect = (one) => document.querySelector(one).getBoundingClientRect();
    const drawer = rect('.plan-details');
    const map = rect(`${shown} .plan-graph`);
    const card = rect(`${shown} .plan-node-face.is-opened`);
    const lines = [...document.querySelectorAll(`${shown} .plan-edge`)];
    return { slid: window.__slid, drawer: Math.round(drawer.left), map: Math.round(map.right), whole: card.left >= map.left && card.right <= map.right && card.top >= map.top && card.bottom <= map.bottom, lit: lines.filter((one) => one.matches('.is-lit')).length, dimmed: lines.filter((one) => !one.matches('.is-lit') && Number(getComputedStyle(one).opacity) < 0.5).length, all: lines.length };
  }, shown);
  const slides = new Set(open.slid.filter((left) => left > open.drawer)).size;
  said(slides >= 3 && open.map <= open.drawer && open.whole && open.lit >= 2 && open.lit + open.dimmed === open.all, `a card pressed opens its drawer sliding in from the right, the map ending where it begins with the card whole in view, its lines lit and the rest dimmed (${JSON.stringify({ ...open, slid: slides })})`);
  await page.keyboard.press('Escape');
  const gone = await page.waitForSelector('.plan-details', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  await page.keyboard.press('s');
  await settled(page);
  const start = await page.locator(`${shown} .plan-graph-corner .dim`).textContent();
  await page.click(`${shown} .plan-graph-corner button:has-text("Whole plan")`);
  await settled(page);
  const whole = await page.locator(`${shown} .plan-graph-corner .dim`).textContent();
  said(gone && parseInt(start, 10) >= 80 && parseInt(whole, 10) <= parseInt(start, 10), `Esc puts it away; S shows what can start now at a size to read, and Whole plan all of it (${start}, ${whole})`);
}

export async function planAndTeam({ page, said, shown, url, shots, agent, agentEnded, fetch }) {
  // The agent writes the plan twice (all of it, then one card changed): its second write done, the board is whole.
  await until(page, async () => ((await window.panelState()).session.state.plan?.version ?? 0) >= 2, null, { timeout: 60_000 });
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .plan-card').length >= 9);
  await pillGlides({ page, said });
  await fleetAsked({ page, said, shown, url, agent, fetch });
  const columns = await page.locator(`${shown} .plan-column-head`).allTextContents();
  // A card held over a column changes nothing of it: no light, no line (argofab-95).
  const look = () => page.locator(`${shown} .plan-column`).evaluateAll((all) => all.map((one) => { const style = getComputedStyle(one); return [one.className, style.backgroundColor, style.outlineStyle, style.boxShadow, style.borderColor].join(); }).join(' | '));
  const atRest = await look();
  const taken = await page.locator(`${shown} .plan-column`).nth(1).evaluate((one) => !one.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() })));
  await page.waitForTimeout(300);
  said(taken && (await look()) === atRest, 'a card dragged over a column may be let go there, and the column looks as it did');
  said(columns[0].startsWith('Backlog') && columns.length === 5, `the Plan comes forward as a board of Mythwright's columns, Backlog first (${columns.map((one) => one.split(' ')[0]).join(', ')})`);
  // The board drawn is the one read after that write: what each card waits on is set once all of them are there.
  const marked = await page
    .waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .plan-card .plan-ready').length === 2, null, { timeout: 10_000 })
    .then(() => true, () => false);
  said(marked, `the two cards that wait on nothing are marked as able to start${marked ? '' : ` (${await page.locator(`${shown} .plan-card .plan-ready`).count()} are)`}`);
  // The card has the keyboard before the key is pressed: the board may be drawn again under it as the plan arrives.
  // Focused again until it holds: a card drawn anew as the board settles takes the keyboard with the element it was,
  // and the key then goes to the page (which moves to the next view): the Plan is brought back and it is tried again.
  const moved = `${shown} .plan-column:nth-child(2) .plan-card-title:has-text("Tile canvas")`;
  for (let round = 0; ; round++) {
    for (let tries = 0; tries < 10; tries++) {
      await page.locator(`${shown} .plan-card`).filter({ has: page.locator('.plan-card-title', { hasText: 'Tile canvas' }) }).focus();
      const held = await page.waitForFunction(() => document.activeElement?.matches('.plan-card') && document.activeElement.textContent.includes('Tile canvas'), null, { timeout: 1_000 }).then(() => true, () => false);
      if (held) break;
    }
    await page.keyboard.press('Alt+ArrowRight');
    const went = await page.waitForSelector(moved, { timeout: round < 2 ? 5_000 : 15_000 }).then(() => true, () => false);
    if (went) break;
    const seen = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 100));
    if (round >= 2) throw new Error(`the card did not move; ${seen} had the keyboard, and the plan said ${await page.locator(`${shown} .plan-error`).textContent().catch(() => 'nothing')}`);
    if (!(await page.isVisible('#pane-plan'))) {
      await page.click('#seg-plan');
      await page.waitForSelector('#seg-plan[aria-selected="true"]');
    }
  }
  said(true, 'Alt+→ moves a card to the next column, in Mythwright, and it comes back drawn there');
  await kindsShown({ page, said, shown, shots });
  said((await page.locator(`${shown} .plan-card.is-epic .plan-parts-count`).textContent()) === '0 of 3 parts done', 'an epic shows how many of its parts are done');
  await page.screenshot({ path: join(shots, '6-plan-board.png') });

  // The graph: G, from start to finish, every card worked in its lane, the epic as a halo around its parts.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('g');
  await page.waitForSelector(`${shown} .plan-graph .plan-node`);
  await page.waitForTimeout(100);
  said((await page.locator(`${shown} .plan-node`).count()) === 9 && (await page.locator(`${shown} .plan-edge.is-strong`).count()) >= 2, 'G shows the graph: every card worked, with the longest chain drawn strong');
  said((await page.locator(`${shown} .plan-epic:has-text("Editing levels")`).count()) === 1, 'and the epic as a halo around its parts');
  await page.screenshot({ path: join(shots, '7-plan-graph.png') });
  await mapRead({ page, said, shown });

  // The plan in levels (argofab-89): L shows the big items whole, joined by what waits between them, and what stands alone.
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('l');
  const level = `${shown} .mg-framemap`;
  const boxes = '.mg-framemap-box:not(.is-going)';
  const stands = async () => {
    await page.waitForSelector(`${level} .is-going`, { state: 'detached', timeout: 5_000 });
    await settled(page);
  };
  await page.waitForSelector(`${level} ${boxes}`);
  await stands();
  const top = await page.evaluate((level) => {
    const map = document.querySelector(level).getBoundingClientRect();
    const all = [...document.querySelectorAll(`${level} .mg-framemap-box`)].map((one) => ({ as: one.className, text: one.textContent, box: one.getBoundingClientRect() }));
    return { count: all.length, big: all.filter((one) => /is-big/.test(one.as)).map((one) => one.text), whole: all.every((one) => one.box.left >= map.left - 1 && one.box.right <= map.right + 1 && one.box.top >= map.top - 1 && one.box.bottom <= map.bottom + 1), cut: [...document.querySelectorAll(`${level} :is(.level-big > strong, .level-card > span)`)].filter((one) => one.scrollHeight > one.clientHeight + 1 || one.getBoundingClientRect().bottom > one.closest('.mg-framemap-box').getBoundingClientRect().bottom + 1).map((one) => one.textContent), names: [...document.querySelectorAll('.levels-bar [role="radio"], .levels-bar [role="tab"]')].map((one) => one.textContent) };
  }, level);
  said(top.count === 7 && top.big.length === 1 && /Editing levels.*0 of 3 parts done/.test(top.big[0]) && top.whole && !top.cut.length && (await page.locator(`${level} .mg-framemap-link`).count()) >= 2, `L shows the big items first, whole in one view, no title cut, with the cards of none and the arrows between them (${JSON.stringify(top)})`);
  await page.screenshot({ path: join(shots, '7-plan-levels.png') });

  // Down a level: each big item opened where it stood, its parts inside it.
  await page.click('.levels-bar >> text=/^Level 2/');
  const grew = await page.evaluate((level) => document.querySelector(`${level} .mg-framemap-box.is-frame`)?.getAnimations().length ?? 0, level);
  await stands();
  const opened = await page.evaluate((level) => {
    const frame = document.querySelector(`${level} .mg-framemap-box.is-frame`).getBoundingClientRect();
    const inside = [...document.querySelectorAll(`${level} .mg-framemap-box.is-card`)].filter((one) => { const box = one.getBoundingClientRect(); return box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom; }).map((one) => one.textContent);
    return { inside, all: document.querySelectorAll(`${level} .mg-framemap-box`).length };
  }, level);
  said(grew > 0 && opened.inside.length === 3 && opened.all === 10, `Level 2 opens it into a frame that grows out of it, its three parts inside (${JSON.stringify({ grew, ...opened })})`);
  await page.screenshot({ path: join(shots, '7-plan-level.png') });
  // At rest one line from frame to frame; a part pointed at lights its own to the other frames, and no longer once left.
  const across = () => page.locator(`${level} .mg-framemap-link.is-across`).count();
  const lit = { rest: await across(), pointed: 0, left: 0 };
  const inside = page.locator(`${level} .mg-framemap-box.is-card`);
  for (let at = 0; at < (await inside.count()) && !lit.pointed; at += 1) {
    await inside.nth(at).hover();
    lit.pointed = await page.locator(`${level} .mg-framemap-link.is-across.is-lit`).count();
  }
  await page.mouse.move(4, 4);
  await settled(page);
  lit.left = await across();
  said(lit.rest === 0 && lit.pointed > 0 && lit.left === 0, `at rest Level 2 draws one line from frame to frame, and a part pointed at lights its own to the others (${JSON.stringify(lit)})`);
  await page.click('.levels-bar >> text=/^Level 1/');
  await stands();

  // One opened alone by Enter, the others small beside it, with a path back; the arrows; Backspace.
  await page.locator(`${level} .mg-framemap-box.is-big`).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${shown} .plan-crumb.is-here:has-text("Editing levels")`);
  await stands();
  const alone = await page.evaluate((level) => ({ parts: document.querySelectorAll(`${level} .mg-framemap-box.is-card`).length, small: document.querySelectorAll(`${level} .mg-framemap-box.is-small`).length }), level);
  said(alone.parts === 3 && alone.small === 6, `Enter opens a big item alone, its parts in it and the others small beside it, with a path back (${JSON.stringify(alone)})`);
  await page.screenshot({ path: join(shots, '7-plan-alone.png') });
  await page.locator(`${level} .mg-framemap-box.is-card`).first().focus();
  const was = await page.evaluate(() => document.activeElement.dataset.thing);
  await page.keyboard.press('ArrowRight');
  said(await page.evaluate((was) => document.activeElement?.matches('.mg-framemap-box') && document.activeElement.dataset.thing !== was, was), 'the arrows go from box to box');
  await page.keyboard.press('Backspace');
  await page.waitForSelector(`${shown} .plan-crumb.is-here:has-text("Plan")`);
  await stands();
  said((await page.locator(`${level} ${boxes}`).count()) === 7, 'Backspace goes back out');

  // Seen whole to be aimed at: the map opens at a size to read.
  await page.click(`${shown} .plan-graph-corner button:has-text("Whole plan")`);
  const centre = async (title) => {
    const at = await page.locator(`${level} ${boxes}:has-text("${title}")`).boundingBox();
    return { x: at.x + at.width / 2, y: at.y + at.height / 2 };
  };
  // The cards glide to where the last change put them (which may come a moment after the server has it): aimed at
  // once they stand still, two looks a tenth of a second apart finding them where they were.
  const still = async () => {
    let was = '';
    for (let tries = 0; tries < 50; tries++) {
      await settled(page);
      const now = await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.pane:not([hidden]) .mg-framemap-box')].map((one) => [one.textContent, Math.round(one.getBoundingClientRect().x), Math.round(one.getBoundingClientRect().y)])));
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
  await until(page, async () => {
    const board = (await window.panelState()).making.board;
    const card = (title) => board.cards.find((one) => one.title.startsWith(title));
    return card('Minimap').after.includes(card('Keys for every').id);
  });
  said(true, 'a card dragged onto another makes that one wait on it, written to Mythwright');
  // Shift and a drag: the card becomes a part of the other, and moves into it (the plan recomposed, not redrawn).
  await drag('Zoom jumps', 'Editing levels', true);
  await until(page, async () => {
    const board = (await window.panelState()).making.board;
    const card = (title) => board.cards.find((one) => one.title.startsWith(title));
    return card('Zoom jumps').partOf === card('Editing levels').id;
  }, null, { timeout: 15_000 }).catch(async (error) => {
    const board = (await (await fetch(`${url}/api/state`)).json()).making.board;
    const card = (title) => board.cards.find((one) => one.title.startsWith(title));
    throw new Error(`${error.message}; Zoom jumps is part of "${card('Zoom jumps').partOf}", and Editing levels waits on ${JSON.stringify(card('Editing levels').after)}; the plan said ${await page.locator(`${shown} .plan-error`).textContent().catch(() => 'nothing')}`);
  });
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .mg-framemap-box').length === 6);
  said(true, 'Shift and a drag onto a card makes it one of that card\'s parts, written to Mythwright, and it leaves the level');

  // A card added by N, with what it waits on chosen in the editor.
  await page.keyboard.press('n');
  await page.waitForFunction(() => document.activeElement?.matches('.plan-editor input'));
  await page.keyboard.type('Tile palette');
  await page.locator('.plan-after-one:has-text("Tile canvas") input').check();
  await page.keyboard.press('Control+Enter');
  await page.waitForSelector(`${level} ${boxes}:has-text("Tile palette")`, { timeout: 10_000 }).catch(async (error) => {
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
  // One box (argofab-87): what is said about the card is on it in Mythwright and heard by the agent, who answers over it.
  said((await page.locator('.plan-details textarea').count()) === 1 && (await page.locator('.plan-details button:has-text("Comment")').count()) === 0, 'a card has one box to write in');
  await page.fill('.plan-details textarea', 'Make it a corner overlay');
  await page.keyboard.press('Enter');
  const atOnce = await page.waitForSelector('.plan-details-comments li:has-text("Make it a corner overlay")', { timeout: 3_000 }).then(() => true, () => false);
  await page.waitForSelector('.plan-details-comments li:has-text("split it into two cards")', { timeout: 30_000 });
  const lines = await page.locator('.plan-details-comments li').evaluateAll((all) => all.map((one) => `${one.querySelector('.plan-details-who').textContent.trim().split(' ')[0]}: ${one.querySelector('.plan-details-text').textContent}`));
  const onCard = await (await fetch(`${url}/api/comments/${await page.locator(`${level} ${boxes}:has-text("Minimap") [data-card]`).getAttribute('data-card')}`)).json();
  said(atOnce && lines.filter((one) => /corner overlay/.test(one)).length === 1 && /split it/.test(lines.at(-1)) && onCard.comments.some((one) => one.body === 'Make it a corner overlay') && !onCard.comments.some((one) => /split it/.test(one.body)), `said there it shows at once, once, and the agent answers under it; it is on the card in Mythwright, the agent's answer not, where it would be in the person's name (${JSON.stringify(lines)})`);
  await page.click('.plan-details button:has-text("Mark as a checkpoint")');
  await page.waitForSelector(`${level} ${boxes}:has-text("Minimap") .plan-checkpoint`);
  said(true, 'the card is marked a checkpoint, and the graph shows it');
  await page.screenshot({ path: join(shots, '7-plan-details.png') });
  await page.click('.plan-details .mg-drawer-close');

  // No Comment on the plan's bar, and M does nothing there (argofab-88).
  await page.locator(`${shown} .spec-title`).click();
  await page.keyboard.press('m');
  said((await page.locator(`${shown} .plan-bar button:has-text("Comment")`).count()) === 0 && (await page.locator(`${shown} .mg-pins`).count()) === 0, 'the plan has no Comment button and no comment mode');

  // What Mythwright sets up for the application, as the agent proposed it: one left out, saved.
  await page.locator(`${shown} .spec-title`).click();
  await until(page, async () => Boolean((await window.panelState()).session.state.setup), null, { timeout: 30_000 });
  await page.keyboard.press('Control+5');
  await page.waitForSelector('#seg-setup[aria-selected="true"]');
  await page.waitForFunction(() => document.querySelectorAll('.pane:not([hidden]) .setup-item').length === 4);
  said((await page.locator(`${shown} .setup-item .setup-command input`).first().inputValue()) === 'project environment {project} dev add', 'Ctrl+5 shows what Mythwright sets up, each with the mw command that does it');
  const design = await page.evaluate(() => [...document.querySelectorAll('.pane:not([hidden]) .setup-item .setup-name')].findIndex((one) => one.value === 'Design library'));
  await page.locator(`${shown} .setup-item`).nth(design).locator('input[type="checkbox"]').uncheck();
  await page.keyboard.press('Control+s');
  await until(page, async () => (await window.panelState()).session.state.setup.find((one) => one.name === 'Design library')?.keep === false);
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
  await until(page, async () => (await window.panelState()).session.state.team.members.length === 6);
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
  said(kept.length === 7 && kept[0].text.startsWith('For: A level editor'), 'the agent\'s notes are still kept with the session, though the panel shows none');
  const toldOf = agent.printed.split('\n').filter((line) => line.includes('changed their answer') || line.includes('changed what they want')).join(' / ');
  said(toldOf.includes('changed their answer to q1 (Who will use it?): they chose Customers, wrote "and later my team", where before they chose Just me') && toldOf.includes('they chose My team, wrote "and later my team", where before they chose Customers') && toldOf.includes('changed what they want to build'), `the agent was told of each changed answer and of the changed beginning, with what each said before (${toldOf})`);
  said(/commented at pin p1 on the prototype \(version 1; [^)]*at: [^)]*path [^)]*aside/.test(agent.printed), 'the agent was told the spot, the view and what is there');
  said(agent.printed.includes('mockup.png') && agent.printed.includes('argofab files → What the person attached'), 'the agent was told of the mockup, with its path, and listed the files');
  said(agent.printed.includes('The person changed the plan on the board: moved "Tile canvas with pan and zoom" to ready'), 'the agent was told of the person\'s changes to the plan');
  said(/said about card \S+ of the plan, "Minimap" \(pin p\d+\):/.test(agent.printed) && agent.printed.includes('Make it a corner overlay') && /Answer them there: .* reply p\d+/.test(agent.printed), 'and of what was said about the card, with an answer asked for');
}

/** The kinds of card shown (argofab-94): the board's own with how many each has; two ticked, the columns saying how many
 *  of theirs are shown, the choice kept; on the graph the rest dim where they stand; All cards has them back. */
async function kindsShown({ page, said, shown, shots }) {
  const button = `${shown} .kinds-button`;
  const menu = '.mg-menu[aria-label="Cards shown, by kind"]';
  const cards = () => page.locator(`${shown} .plan-card`).count();
  const all = await cards();
  await page.click(button);
  await page.waitForSelector(menu);
  const lines = await page.locator(`${menu} [data-index]`).evaluateAll((rows) => rows.map((one) => [one.querySelector('.mg-menu-label').textContent, Number(one.querySelector('.mg-menu-said').textContent)]));
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(shots, '6-plan-kinds.png') });
  const tinted = await page.locator(`${menu} [data-index] .mg-menu-label`).evaluateAll((rows) => rows.slice(1).every((one) => !/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(one, '::before').backgroundColor)));
  said(lines[0][0] === 'All cards' && lines[0][1] === all && lines.length > 2 && lines.slice(1).every(([name, count]) => /s$/.test(name) && count > 0) && lines.slice(1).reduce((sum, [, count]) => sum + count, 0) === all && tinted, `the button lists the board's kinds, each with its colour and how many, those with none left out (${JSON.stringify(lines)})`);
  await page.click(`${menu} [data-index]:has-text("${lines[1][0]}")`);
  await page.waitForSelector(`${menu} [data-index]:has-text("${lines[1][0]}")[aria-checked="true"]`, { timeout: 3_000 });
  await page.click(`${menu} [data-index]:has-text("${lines[2][0]}")`);
  await page.waitForSelector(`${menu} [data-index]:has-text("${lines[2][0]}")[aria-checked="true"]`, { timeout: 3_000 });
  const two = await cards();
  const heads = await page.locator(`${shown} .plan-column-head`).allTextContents();
  await page.click(button, { force: true }).catch(() => undefined);
  const shut = await page.waitForSelector(menu, { state: 'detached', timeout: 3_000 }).then(() => true, () => false);
  const named = (await page.locator(button).textContent()).replace('▾', '').trim();
  said(two === lines[1][1] + lines[2][1] && named === `${lines[1][0]}, ${lines[2][0]}` && (two === all || heads.some((one) => / of /.test(one))) && shut, `two kinds ticked show only those, the button names them and the columns say how many of theirs; the button pressed again closes the menu (${JSON.stringify({ two, named, heads, shut })})`);
  // One kind, by the keys; on the graph the others dim where they stand.
  await page.locator(`${shown} .spec-title`).click({ position: { x: 4, y: 6 } });
  await page.keyboard.press('k');
  await page.waitForSelector(menu);
  await page.click(`${menu} [data-index]:has-text("${lines[1][0]}")`);
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForSelector(menu, { state: 'detached' });
  await page.keyboard.press('g');
  await page.waitForSelector(`${shown} .plan-graph .plan-node`);
  const faces = await page.locator(`${shown} .plan-node-face`).evaluateAll((every) => ({ all: every.length, dim: every.filter((one) => one.matches('.is-dim')).length }));
  const edges = await page.locator(`${shown} .plan-edge`).evaluateAll((every) => ({ all: every.length, dim: every.filter((one) => one.matches('.is-dim')).length }));
  said(faces.dim > 0 && faces.all >= faces.dim && edges.all > 0, `on the graph every card keeps its place, those of other kinds dim and their lines with them (${JSON.stringify({ faces, edges })})`);
  await page.keyboard.press('b');
  await page.keyboard.press('k');
  await page.click(`${menu} [data-index]:has-text("All cards")`);
  await page.waitForFunction(([at, all]) => document.querySelectorAll(at).length === all, [`${shown} .plan-card`, all]);
  said((await page.locator(button).textContent()).includes('All cards'), 'All cards has them back');
}
