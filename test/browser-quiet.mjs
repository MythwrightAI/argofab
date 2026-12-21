// The agent's line between one wait and the next (argofab-39), called by test/browser.mjs with no question open and the
// stand-in waiting: handed something and not waiting again, the agent is working, never inactive, and no nudge comes
// whatever sits unread; silent for longer than `working_for`, it is inactive, with when it last listened, and what sits
// unread is said so with a nudge to copy; waiting again, it picks that up. `hold` is the file that keeps the stand-in
// from waiting while it is there.

import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { until } from './rig.mjs';

export async function quietAgent({ page, said, shown, data, hold, shots }) {
  const line = `${shown} .agent-line`;
  const send = async (words) => {
    await page.locator(`${shown} .talk .mg-composer-field`).fill(words);
    await page.keyboard.press('Enter');
  };
  await until(page, async () => (await window.panelState()).waiting);
  // Short here: fourteen seconds of silence (ten minutes to start), and three for the nudge (45 seconds to start).
  writeFileSync(join(data, 'settings.toml'), 'working_for = "14s"\nnudge_after = "3s"\n');
  writeFileSync(hold, '');
  await send('One more thing');
  await page.waitForSelector(`${line}.is-working:has-text("working")`, { timeout: 5_000 });
  // The stage says what was heard, and after a few seconds for how long the agent has been at it (argofab-76).
  const heard = await page.waitForSelector(`${shown} .waiting .stage-title:has-text("Stand-in agent has what you sent")`, { timeout: 5_000 }).then(() => page.textContent(`${shown} .wait-heard .past-said-words`), () => '');
  const early = await page.locator(`${shown} .wait-doing`).count();
  const clock = await page.waitForSelector(`${shown} .wait-doing .wait-clock`, { timeout: 8_000 }).then((one) => one.textContent(), () => '');
  said(heard === 'One more thing' && early === 0 && /^\d+ s$/.test(clock), `what was sent is said to be taken, in the person's words, and after a few seconds for how long it has been at it (${JSON.stringify({ heard, early, clock })})`);
  const tip = await page.getAttribute(`${line} .dot`, 'data-tip');
  const at = () => page.locator(line).evaluate((one) => ({ text: one.textContent, name: Math.round(one.querySelector('.agent-line-name').getBoundingClientRect().left), ends: [one.querySelector('.agent-line-state'), [...one.children].findLast((each) => !each.matches('.agent-line-state'))].map((each) => each && Math.round(Math.min(each.getBoundingClientRect().left - one.getBoundingClientRect().left, one.getBoundingClientRect().right - each.getBoundingClientRect().right))) }));
  await send('Are you there?');
  await until(page, async () => (await window.panelState()).session.entries.at(-1)?.text === 'Are you there?');
  said((await page.locator(`${shown} .stage-title:has-text("Sent to Stand-in agent")`).count()) === 1, 'sent while it works, the status says so');
  // Past the nudge's own wait, and at work all the while.
  const seen = [];
  for (const end = Date.now() + 4_500; Date.now() < end; await page.waitForTimeout(250)) seen.push({ ...(await at()), nudged: await page.locator(`${shown} .unheard`).count() });
  said(
    seen.every((one) => /working/.test(one.text) && !/inactive/.test(one.text) && !one.nudged) && new Set(seen.map((one) => one.name)).size === 1,
    `between waits the line says working throughout, never inactive, standing still, and no nudge comes though what was sent is unread (${tip}; ${JSON.stringify([...new Set(seen.map((one) => one.text))])})`,
  );
  // "working" alone over the composer's left end, the agent's name and model over its right (argofab-78).
  said(seen.every((one) => one.ends.every((off) => off !== null && Math.abs(off) <= 1)), `the word stands alone at the line's left end and the name and model at its right (${JSON.stringify(seen.at(-1).ends)} px off)`);
  await page.screenshot({ path: join(shots, '17-working.png') });

  await page.waitForSelector(`${line}.is-gone`, { timeout: 20_000 });
  const gone = await page.textContent(line);
  said(/^No agent connected; Stand-in agent was last here (just now|\d+ min ago)$/.test(gone) && (await page.locator(`${shown} .front-connect`).count()) === 1, `silent for longer than working_for, the line says no agent is connected and when this one was last there, Connect agent in Send's place (${gone})`);
  await page.waitForSelector(`${shown} .stage-title.unheard:has-text("Stand-in agent isn't listening.")`, { timeout: 8_000 });
  said((await page.locator(`${shown} .stage-sub`).count()) === 0 && (await page.locator(`${shown} .slides-foot .unheard`).count()) === 0, 'one voice: the status says it isn\'t listening, nothing says it may still be working, and nothing under the field');
  await page.waitForFunction(() => (document.querySelector('.pane:not([hidden]) .unheard-copy')?.getAttribute('title') ?? '') !== '', null, { timeout: 5_000 }).catch(() => {});
  const nudge = await page.getAttribute(`${shown} .unheard-copy`, 'title');
  said((await page.locator(`${shown} .unheard-copy`).textContent()) === 'Copy nudge' && nudge.includes(' wait` and answer') && nudge.includes('again each time it ends, without ending your turn'), `unread once it is inactive, the status offers a nudge to copy, which says to wait again in the same turn (${nudge})`);

  rmSync(hold, { force: true });
  await page.waitForSelector(`${shown} .unheard`, { state: 'detached', timeout: 20_000 });
  writeFileSync(join(data, 'settings.toml'), '');
  await page.waitForSelector(`${line}:not(.is-gone)`, { timeout: 10_000 });
  said((await page.locator(`${shown} .front-connect`).count()) === 0, 'the agent waits again and picks it up: the line goes, and the agent is there');
}
