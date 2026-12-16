// Comments on the spec's words and pictures (argofab-86), on a server of its own: words of two list items selected with
// the mouse, words chosen by the keys, a thread beside them that the agent answers in, its place kept as the spec is
// written anew with the words kept, moved and gone, a narrow window, and a picture commented on whole and in part.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="300"><rect width="640" height="300" fill="#2b3340"/><text x="20" y="40" font-size="24" fill="#fff">The level</text></svg>';
const KEPT = '- A grid of threads, coloured by what each is doing.\n- A lane for each kind of memory.';
const SPEC = (first, screens, rest = '') => `# GPU Playground\n\n## What it is\n\n${first}\n\n## Screens and panels\n\n${screens}\n\n![The level](level.svg)\n\n## Look and feel\n\nDark and quiet, with one accent.${rest}`;
const BAR = '.mg-format-bar';

export async function wordsCommented({ said, shots }) {
  mkdirSync(shots, { recursive: true });
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A workspace to learn how GPUs work' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body, raw = null) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body || raw ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': raw ? 'application/octet-stream' : 'application/json' }, ...(raw ? { body: raw } : body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    const write = async (version, text) => {
      await agent('spec', { text, figures: ['level.svg'] });
      await agent(`figure?version=${version}&name=level.svg`, null, Buffer.from(PICTURE));
    };
    await agent('wait?timeout=0');
    await agent('objectives', { steps: [{ name: 'Purpose', learn: 'What it is for' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await write(1, SPEC('A place to see a kernel run.', KEPT));
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
    await page.goto(url);
    await page.keyboard.press('Control+2');
    const pane = '#pane-spec';
    await page.waitForSelector(`${pane} .doc li`);
    await page.waitForFunction(() => document.querySelector('#pane-spec .figure img')?.naturalWidth > 0);
    await settled(page);
    said((await page.locator(`${pane} .spec-actions button:has-text("Comment")`).count()) === 0, 'the spec has no Comment button on its bar, and no Comment mode');

    const spotOf = (text, end = false) =>
      page.evaluate(
        ([text, end]) => {
          const walker = document.createTreeWalker(document.querySelector('#pane-spec .doc'), NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const at = node.data.indexOf(text);
            if (at < 0) continue;
            const range = document.createRange();
            range.setStart(node, at);
            range.setEnd(node, at + text.length);
            const box = range.getBoundingClientRect();
            return { x: end ? box.right - 1 : box.left + 1, y: box.top + box.height / 2 };
          }
        },
        [text, end],
      );
    const drag = async (from, to) => {
      const [a, b] = [await spotOf(from), await spotOf(to, true)];
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 6 });
      const during = await page.locator(BAR).count();
      await page.mouse.up();
      return during;
    };
    const write1 = async (text) => {
      await page.waitForFunction(() => document.activeElement?.closest('[data-thread="new"]'));
      await page.keyboard.type(text);
      await page.keyboard.press('Enter');
      return until(page, async (text) => (await window.panelState()).session.state.pins.find((one) => one.thread[0]?.text === text), text);
    };

    // Across two list items, with the mouse: the bar comes as the pointer lets go, and its Comment begins a thread.
    const during = await drag('coloured by', 'A lane for each kind');
    await page.waitForSelector(`${BAR} [data-tool="comment"]`);
    await page.screenshot({ path: join(shots, '21-words-selected.png') });
    await page.click(`${BAR} [data-tool="comment"]`);
    const across = await write1('Say what each colour means');
    said(during === 0 && across.target === 'words' && /^coloured by what each is doing\.\s+A lane for each kind$/.test(across.quoted.quote) && across.quoted.under.at(-1) === 'Screens and panels', `words selected across two list items have a bar with Comment as the pointer lets go, and the comment is on them, under their heading (${JSON.stringify(across.quoted)})`);
    const told = await agent('wait?timeout=5');
    said(/on "coloured by what each is doing\.\s+A lane for each kind", under Screens and panels/.test(JSON.stringify(told).replaceAll('\\"', '"')) || told.entries?.some((one) => one.quoted?.under.at(-1) === 'Screens and panels'), 'and the agent is told the words, their heading and the version');
    const thread = (id) => `${pane} .mg-thread[data-thread="${id}"]`;
    await page.waitForSelector(thread(across.id));
    const beside = await page.evaluate(([one]) => {
      const card = document.querySelector(one).getBoundingClientRect();
      const item = [...document.querySelectorAll('#pane-spec .doc li')].at(0).getBoundingClientRect();
      return { right: card.left >= item.right, near: Math.abs(card.top - item.top) < 60, said: document.querySelector(`${one} .mg-said-at`).textContent };
    }, [thread(across.id)]);
    said(beside.right && beside.near && /Claude|Read|Sent|read|sent/.test(beside.said), `its thread stands in the margin at its words, with who, when and whether it was read (${JSON.stringify(beside)})`);
    await agent('reply', { pin: across.id, text: 'Busy is amber, waiting is grey.' });
    await page.waitForSelector(`${thread(across.id)} :text("waiting is grey")`);
    await page.screenshot({ path: join(shots, '21-words-thread.png') });
    // A file pasted there is refused in a sentence: the thread takes words alone.
    await page.click(thread(across.id));
    await page.locator(`${thread(across.id)} textarea`).evaluate((one) => {
      const carried = new DataTransfer();
      carried.items.add(new File(['x'], 'shot.png', { type: 'image/png' }));
      one.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: carried }));
    });
    const refusal = await page.waitForSelector(`${pane} .spec-words-refused`, { timeout: 3_000 }).then((one) => one.textContent(), () => '');
    said(/takes no files/.test(refusal) && (await page.locator(`${thread(across.id)} .mg-composer-chip`).count()) === 0, `a picture pasted into a comment on words is refused in a sentence, never dropped in silence (${refusal})`);
    said(true, 'and the agent answers in it');

    // By the keys alone: M chooses the first words in view, the arrows go on, and M again comments on them.
    await page.locator(`${pane} .spec-title`).click({ position: { x: 4, y: 6 } });
    await page.keyboard.press('m');
    await page.waitForSelector(BAR);
    const first = await page.evaluate(() => getSelection().toString().trim());
    await page.keyboard.press('ArrowRight');
    const second = await page.evaluate(() => getSelection().toString().trim());
    // Past the heading's end, into the words after it.
    for (let at = 0; at < 3; at += 1) await page.keyboard.press('Control+Shift+ArrowRight');
    const more = await page.evaluate(() => getSelection().toString().trim());
    await page.keyboard.press('m');
    const keyed = await write1('By the keys');
    said(first === 'GPU' && second === 'Playground' && more.length > second.length && more.startsWith('Playground') && keyed.quoted.quote.replace(/\s+/g, ' ') === more.replace(/\s+/g, ' '), `by the keys alone: M chooses the first words in view, the arrows move and grow them, and M comments on them (${JSON.stringify({ first, second, more, quote: keyed.quoted.quote })})`);
    await post('/api/pin-resolve', { pin: keyed.id, resolved: true });

    // Written anew: the words kept and moved down the page keep their thread beside them.
    await write(2, SPEC('A place to see a kernel run, one step at a time.', `Three panels, side by side, each with its own head.\n\n${KEPT}`));
    await page.waitForFunction(() => /one step at a time/.test(document.querySelector('#pane-spec .doc')?.textContent ?? ''));
    const follows = await page.waitForFunction(
      ([one]) => {
        const card = document.querySelector(one)?.getBoundingClientRect();
        const item = document.querySelector('#pane-spec .doc li').getBoundingClientRect();
        return card && Math.abs(card.top - item.top) < 60;
      },
      [thread(across.id)],
      { timeout: 5_000 },
    ).then(() => true, () => false);
    said(follows, 'a new version with the words further down keeps the thread at them');
    await write(3, SPEC('A place to see a kernel run.', '- One picture of the whole device.'));
    const gone = await page.waitForFunction(() => /coloured by/.test(document.querySelector('#pane-spec .mg-commented-gone')?.textContent ?? ''), null, { timeout: 5_000 }).then(() => true, () => false);
    said(gone, 'and one without them has it under the rest, with the words it was on');

    // The conversation beside it has it, and goes to it.
    await page.keyboard.press('c');
    const line = page.locator('.view-drawer .mg-message', { hasText: 'Say what each colour means' }).locator('.side-on').first();
    await line.waitFor();
    const listed = await line.textContent();
    await line.click();
    const opened = await page.waitForSelector(`${pane} .mg-commented-gone .mg-thread-chosen`, { timeout: 3_000 }).then(() => true, () => false);
    said(/coloured by/.test(listed) && /Screens and panels/.test(listed) && opened, `the conversation has it with the words it was on, and goes to its thread (${JSON.stringify({ listed, opened })})`);
    // Esc shuts the drawer, and the keyboard goes back to whatever had it before, which is not always the spec (argofab-119:
    // a second Esc left the thread open now and then, and the line pressed below closed it). Esc in the spec lets it go.
    await page.keyboard.press('Escape');
    await until(page, () => !document.activeElement?.closest('.view-drawer'));
    await page.focus(`${pane} .mg-commented-page`);
    await page.keyboard.press('Escape');
    const letGo = await page.waitForSelector(`${pane} .mg-thread-chosen`, { state: 'detached', timeout: 3_000 }).then(() => true, () => false);
    said(letGo, 'Esc in the spec lets go of the thread the conversation opened');

    // A picture: its Comment at its corner as it is pointed at; the whole of it, then an area of it.
    const button = page.locator(`${pane} .picture-comment`);
    await page.mouse.move(5, 5);
    const unseen = await button.evaluate((one) => getComputedStyle(one).opacity);
    await page.locator(`${pane} .figure-open`).hover();
    const pointed = await until(page, () => getComputedStyle(document.querySelector('#pane-spec .picture-comment')).opacity === '1').then(() => true, () => false);
    await button.click();
    await page.waitForFunction(() => document.activeElement?.closest('.picture-whole'));
    await page.screenshot({ path: join(shots, '21-picture-comment.png') });
    await page.keyboard.type('Warmer, all of it');
    await page.keyboard.press('Enter');
    const whole = await until(page, async () => (await window.panelState()).session.state.pins.find((one) => one.thread[0]?.text === 'Warmer, all of it'));
    await page.keyboard.press('Escape');
    await page.locator(`${pane} .figure-open`).hover();
    await button.click();
    await page.waitForSelector(`${pane} .mg-pins.is-active`);
    const box = await page.locator(`${pane} .mg-pins-layer`).boundingBox();
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.8, { steps: 6 });
    await page.mouse.up();
    await page.waitForSelector(`${pane} .mg-pin-dialog .mg-composer-field`);
    const one = await page.locator(`${pane} .picture-whole`).isHidden();
    await page.waitForFunction(() => document.activeElement?.closest('.mg-pin-dialog'));
    await page.keyboard.type('This corner');
    await page.keyboard.press('Enter');
    const part = await until(page, async () => (await window.panelState()).session.state.pins.find((one) => one.thread[0]?.text === 'This corner'));
    said(unseen === '0' && pointed && whole.target === 'figure' && whole.w === 1 && whole.h === 1 && one && Math.abs(part.w - 0.3) < 0.02, `a picture has its Comment at its corner as it is pointed at: the whole picture, or the area dragged over it (${JSON.stringify({ unseen, pointed, whole: [whole.figure, whole.w, whole.h], one, part: [part.x, part.w] })})`);
    await page.keyboard.press('Escape');

    // A narrow window: the threads after the page, and nothing wider than it.
    await write(4, SPEC('A place to see a kernel run.', KEPT));
    await page.setViewportSize({ width: 760, height: 800 });
    await page.waitForSelector(`${pane} .mg-commented-line`);
    await page.locator(`${pane} .mg-commented-line`).first().click();
    await page.waitForSelector(`${pane} .mg-commented-held .mg-thread`);
    await settled(page);
    await page.screenshot({ path: join(shots, '21-words-narrow.png') });
    const narrow = await page.evaluate(() => {
      const spec = document.querySelector('#pane-spec .spec');
      const held = document.querySelector('#pane-spec .mg-commented-held').getBoundingClientRect();
      return { across: spec.scrollWidth <= spec.clientWidth, seen: held.bottom <= innerHeight + 1 && held.height > 60 };
    });
    said(narrow.across && narrow.seen, `in a narrow window the threads are listed after the page and the one pressed is held at its foot (${JSON.stringify(narrow)})`);
    await page.locator(`${pane} .mg-commented-held textarea`).fill('And the memory lanes?');
    await page.keyboard.press('Enter');
    const replied = await until(page, async (id) => (await window.panelState()).session.state.pins.find((one) => one.id === id)?.thread.at(-1)?.text === 'And the memory lanes?', across.id).then(() => true, () => false);
    said(replied, 'and is answered there');

    // Approved: the bar over the words says where comments go now, and goes there.
    await page.setViewportSize({ width: 1500, height: 900 });
    await post('/api/approve', { version: 4, prototype: null });
    await until(page, async () => (await window.panelState()).session.state.phase === 'approved');
    await page.waitForTimeout(400);
    if (!(await page.isVisible(pane))) await page.keyboard.press('Control+2');
    await page.waitForSelector(`${pane} .doc li`);
    await drag('coloured by', 'is doing');
    const settledBar = await page.waitForSelector(`${BAR} [data-tool="plan"]`, { timeout: 3_000 }).then((one) => one.textContent(), () => '');
    said(settledBar === "Approved: comment on the plan's cards", `approved, the bar says where comments go now (${settledBar})`);
  } finally {
    await end();
  }
}
