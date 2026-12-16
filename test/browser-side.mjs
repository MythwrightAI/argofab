// The one drawer beside a view (argofab-88), on a server of its own, the agent played through its own door: Chat in one
// place over Design, Prototype and Plan, the conversation with the question open now answered from there, half-written
// words and a choice pressed the same in both places, what is said from a view saying where, a dot for what is new, the
// list of changes and a card of the plan taking its place and giving it back, its width kept, and a narrow window.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const CARDS = [
  { id: 'lanes', title: 'Memory lanes', kind: 'feature', priority: 'normal', labels: ['bench'], after: [], milestone: '', done: 'Each kind of memory has a lane.' },
  { id: 'runner', title: 'Lesson runner', kind: 'feature', priority: 'normal', labels: ['lessons'], after: ['lanes'], milestone: '', done: 'A lesson runs from start to end.' },
];
const CHAT = '.view-drawer.chat-drawer';
const FIELD = '.side-box .mg-composer-field';

export async function chatBeside({ said, shots }) {
  mkdirSync(shots, { recursive: true });
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A workspace to learn how GPUs work' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    await agent('wait?timeout=0');
    await agent('objectives', { steps: [{ name: 'Purpose', learn: 'What it is for' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await agent('spec', { text: '# GPU Playground\n\n## What it is\n\nA place to see a kernel run.\n\n## Screens and panels\n\nA grid of threads.' });
    await agent('prototype', { html: '<!doctype html><meta name="view" content="Bench"><title>GPU</title><p>The bench</p>' });
    await agent('plan', { cards: CARDS });
    await agent('say', { text: 'The plan is on the board.' });
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
    await page.goto(url);
    await until(page, async () => ((await window.panelState()).making?.board?.cards.length ?? 0) === 2, null, { timeout: 60_000 });
    await page.click('#seg-interview');
    await page.waitForSelector('#seg-interview[aria-selected="true"]');
    await settled(page);
    said((await page.locator('.chat-button').count()) === 0, 'on the Chat view itself there is no Chat button');

    // One button, in one place over the views it stands beside.
    const places = [];
    for (const [key, view] of [['2', 'spec'], ['3', 'prototype'], ['4', 'plan']]) {
      await page.keyboard.press(`Control+${key}`);
      await page.waitForSelector(`#seg-${view}[aria-selected="true"]`);
      await settled(page);
      places.push(await page.evaluate((view) => {
        const one = document.querySelector('.chat-button').getBoundingClientRect();
        const under = [...document.querySelectorAll(`#pane-${view} :is(.spec-actions, .plan-tools) > *`)].some((each) => { const box = each.getBoundingClientRect(); return box.width && box.right > one.left && box.left < one.right && box.top < one.bottom && box.bottom > one.top; });
        return { at: [one.left, one.top, one.width].map(Math.round).join(), under };
      }, view));
    }
    said(new Set(places.map((one) => one.at)).size === 1 && places.every((one) => !one.under), `Chat stands in one place over Design, Prototype and Plan, over no other button (${JSON.stringify(places)})`);

    // Alt+C on the plan: the conversation beside it, the plan ending where it begins.
    await page.keyboard.press('Alt+c');
    await page.waitForSelector(`${CHAT}[data-presence="shown"]`);
    await settled(page);
    await page.screenshot({ path: join(shots, '22-chat-on-plan.png') });
    const beside = await page.evaluate((chat) => {
      const drawer = document.querySelector(chat).getBoundingClientRect();
      const body = document.querySelector('#pane-plan .plan-body').getBoundingClientRect();
      const bar = document.querySelector('#pane-plan .plan-bar').getBoundingClientRect();
      return { ends: Math.round(drawer.left - body.right), under: Math.round(drawer.top - bar.bottom), right: Math.round(innerWidth - drawer.right), keyboard: Boolean(document.activeElement?.matches('.side-box .mg-composer-field')), said: [...document.querySelectorAll(`${chat} .mg-message`)].map((one) => one.textContent).join(' / '), where: document.querySelector('.side-where')?.textContent };
    }, CHAT);
    said(Math.abs(beside.ends) <= 1 && Math.abs(beside.under) <= 1 && beside.right === 0 && beside.keyboard && /learn how GPUs work/.test(beside.said) && /The plan is on the board/.test(beside.said) && /On the plan's board/.test(beside.where), `Alt+C opens the conversation beside the plan, under its bar, the plan ending where it begins and the keyboard in its box (${JSON.stringify(beside)})`);

    // Said from there: in the conversation at once, and the agent told where the person was.
    await page.keyboard.type('Can the lanes come first?');
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${CHAT} .mg-message:has-text("Can the lanes come first?")`);
    const heard = JSON.stringify(await agent('wait?timeout=5'));
    said(/Can the lanes come first/.test(heard) && /the plan, its board/.test(heard), 'what is said there is in the conversation, and the agent is told where the person was');
    await page.click('.side-where button');
    await page.fill(FIELD, 'And quietly');
    await page.keyboard.press('Enter');
    const quiet = await until(page, async () => (await window.panelState()).session.entries.findLast((one) => one.text === 'And quietly'));
    said(!quiet.where, 'and is not, once the chip is taken off');

    // A question comes: answered from the plan; a choice and words half written are the same ones in the Chat view.
    await agent('ask', { question: 'Which kernel should the first lesson open with?', options: ['Vector add', 'Matrix multiply', 'A blur'] });
    await page.waitForSelector(`${CHAT} .side-question .option`);
    await page.click(`${CHAT} .side-question .option:has-text("Matrix multiply")`);
    await page.fill(FIELD, 'with small numbers');
    await page.screenshot({ path: join(shots, '22-chat-question.png') });
    await page.keyboard.press('Control+1');
    await page.waitForSelector('#seg-interview[aria-selected="true"]');
    const there = await until(page, () => {
      const pane = document.querySelector('.pane:not([hidden])');
      const now = { chosen: pane.querySelector('.slide.stage .option[aria-checked="true"]')?.textContent ?? '', words: pane.querySelector('.slides-field-home .mg-composer-field')?.value ?? '' };
      return now.words && now.chosen ? now : null;
    }, null, { timeout: 5_000 }).catch(() => null);
    await page.fill('.pane:not([hidden]) .slides-field-home .mg-composer-field', 'with small numbers first');
    await page.keyboard.press('Control+4');
    await page.waitForSelector(`${CHAT} .side-question .option[aria-checked="true"]`);
    const again = await until(page, (at) => document.querySelector(at)?.value === 'with small numbers first', FIELD, { timeout: 5_000 }).then(() => true, () => false);
    said(Boolean(there) && /Matrix multiply/.test(there.chosen) && there.words === 'with small numbers' && again, `a choice pressed and words half written beside the plan are there in the Chat view, and back again (${JSON.stringify({ there, again })})`);
    await page.focus(FIELD);
    await page.keyboard.press('Enter');
    const answered = await until(page, async () => (await window.panelState()).session.state.questions.find((one) => one.answer)?.answer);
    said(answered.chosen.join() === 'Matrix multiply' && answered.text === 'with small numbers first', `the question is answered from beside the plan (${JSON.stringify(answered)})`);

    // Shut, and the agent says something: a dot on the button, gone once it is opened.
    await page.keyboard.press('Alt+c');
    await page.waitForSelector(CHAT, { state: 'detached' });
    await agent('say', { text: 'Noted, small numbers.' });
    const dot = await page.waitForSelector('.chat-button .chat-dot', { timeout: 5_000 }).then(() => true, () => false);
    await page.click('.chat-button');
    await page.waitForSelector(`${CHAT} .mg-message:has-text("Noted, small numbers.")`);
    const off = await page.waitForSelector('.chat-button .chat-dot', { state: 'detached', timeout: 3_000 }).then(() => true, () => false);
    said(dot && off, 'a dot on Chat says the agent said something while it was shut, and goes as it is read');

    // Ask for changes: the same drawer, the list between the conversation and the box, its button a plus.
    await page.click('#pane-plan .changes-button');
    await page.waitForSelector('.view-drawer.changes-drawer .changes');
    for (const words of ['Split the lesson runner', 'Lanes before lessons']) {
      await page.fill('.changes .mg-composer-field', words);
      await page.keyboard.press('Enter');
      await page.waitForSelector(`.changes-list li:has-text("${words}")`);
    }
    await settled(page);
    await page.screenshot({ path: join(shots, '22-chat-changes.png') });
    const listed = await page.evaluate(() => {
      const box = (at) => document.querySelector(`.changes-drawer ${at}`).getBoundingClientRect();
      return { drawers: document.querySelectorAll('.view-drawer').length, order: box('.side-said').bottom <= box('.changes-list').top + 1 && box('.changes-list').bottom <= box('.mg-composer-field').top, adds: document.querySelector('.changes .mg-composer-send').getAttribute('aria-label'), send: document.querySelector('.changes-send').textContent, asks: document.querySelector('.changes .mg-composer-field').placeholder, back: box('.side-back').top < box('.side-said').top, sent: false };
    });
    const none = await page.evaluate(async () => (await window.panelState()).session.entries.some((one) => one.kind === 'changes'));
    said(listed.drawers === 1 && listed.order && listed.adds === 'Add it to the list' && listed.send === 'Send 2 to Claude' && listed.asks === 'Add another change' && listed.back && !none, `Ask for changes is in the same drawer: the list between the conversation and the box, Enter adding a line and sending nothing (${JSON.stringify(listed)})`);
    await page.click('.side-back');
    await page.waitForSelector(CHAT);
    said((await page.locator('#pane-plan .changes-button').textContent()) === 'Ask for changes, 2', '‹ Chat at its top goes back, the list kept and counted on the button');

    // A card takes the drawer and gives it back; what is refused keeps the words; nothing written sends nothing.
    await page.click('#pane-plan .plan-card:has-text("Memory lanes")');
    await page.waitForSelector('.view-drawer.plan-details .plan-details-title:has-text("Memory lanes")');
    await page.focus('.plan-details textarea');
    await page.keyboard.press('Enter');
    const before = await page.evaluate(async () => (await window.panelState()).session.state.pins.length);
    await page.route('**/api/comment', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Mythwright does not answer."}' }), { times: 1 });
    await page.fill('.plan-details textarea', 'Show texture memory too?');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.plan-details .mg-drawer-footer:has-text("Mythwright does not answer."), .plan-details .mg-composer:has-text("Mythwright does not answer.")', { timeout: 5_000 });
    const kept = await page.inputValue('.plan-details textarea');
    await page.keyboard.press('Enter');
    const pin = await until(page, async () => (await window.panelState()).session.state.pins.find((one) => one.target === 'plan'));
    const told = JSON.stringify(await agent('wait?timeout=5'));
    await agent('reply', { pin: pin.id, text: 'Yes, as a fourth lane.' });
    await page.waitForSelector('.plan-details-comments li:has-text("Yes, as a fourth lane.")');
    await page.screenshot({ path: join(shots, '22-chat-card.png') });
    said(before === 0 && kept === 'Show texture memory too?' && /Show texture memory too/.test(told), `a card's box: nothing written sends nothing, a refusal is said beside it with the words kept, and then the agent hears it and answers (${JSON.stringify({ before, kept })})`);
    await page.click('.plan-details .mg-drawer-close');
    const back = await page.waitForSelector(CHAT, { timeout: 3_000 }).then(() => true, () => false);
    said(back && (await page.locator('.view-drawer').count()) === 1, 'the card closed gives the drawer back to the chat');

    // Its width, by the keys, kept as the page is opened again; open from view to view.
    const width = () => page.locator(CHAT).evaluate((one) => Math.round(one.getBoundingClientRect().width));
    const was = await width();
    await page.focus('.side-edge');
    for (let at = 0; at < 3; at += 1) await page.keyboard.press('ArrowLeft');
    const wider = await width();
    await page.reload();
    await page.waitForSelector('#seg-spec');
    await page.keyboard.press('Control+2');
    await page.waitForSelector(CHAT);
    const reopened = await width();
    await page.keyboard.press('Control+3');
    await settled(page);
    const follows = await page.locator(CHAT).count();
    said(wider === was + 48 && reopened === wider && follows === 1, `its width is moved by the keys and kept, and left open it is open on every view (${JSON.stringify({ was, wider, reopened, follows })})`);

    // Narrow: over the view, whole in the window.
    await page.setViewportSize({ width: 620, height: 760 });
    await settled(page);
    await page.screenshot({ path: join(shots, '22-chat-narrow.png') });
    const narrow = await page.locator(CHAT).evaluate((one) => { const box = one.getBoundingClientRect(); return { left: Math.round(box.left), right: Math.round(document.querySelector('.session-body').getBoundingClientRect().right - box.right), view: Math.round(document.querySelector('#pane-prototype .mg-pins').getBoundingClientRect().width) }; });
    said(narrow.left >= 0 && narrow.right === 0 && narrow.view >= 600, `in a narrow window it lies over the view (${JSON.stringify(narrow)})`);
  } finally {
    await end();
  }
}
