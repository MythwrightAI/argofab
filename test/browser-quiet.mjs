// The agent's line between one wait and the next (argofab-39), called by test/browser.mjs with no question open and the
// stand-in waiting: handed something and not waiting again, the agent is working, never inactive, and no nudge comes
// whatever sits unread; silent for longer than `working_for`, it is inactive, with when it last listened, and what sits
// unread is said so with a nudge to copy; waiting again, it picks that up. `hold` is the file that keeps the stand-in
// from waiting while it is there.

import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { until } from './rig.mjs';

export async function quietAgent({ page, said, shown, data, hold, shots }) {
  const line = `${shown} .agent-line`;
  const send = async (words) => {
    await page.locator(`${shown} .talk .mg-composer-field`).fill(words);
    await page.keyboard.press('Enter');
  };
  await until(page, async () => (await window.panelState()).waiting);
  // Short here: nine seconds of silence (ten minutes to start), and three for the nudge (45 seconds to start).
  writeFileSync(join(data, 'settings.toml'), 'working_for = "9s"\nnudge_after = "3s"\n');
  writeFileSync(hold, '');
  await send('One more thing');
  await page.waitForSelector(`${line}.is-working:has-text("working")`, { timeout: 5_000 });
  // Taken and with no word from the agent for longer than look.toml's slow_after, it says since when (argofab-73).
  const look = readFileSync(join(data, 'look.toml'), 'utf8');
  writeFileSync(join(data, 'look.toml'), 'slow_after = "1s"\n');
  const read = await page.waitForSelector(`${shown} .remark-taken[data-taken="read"]`, { timeout: 5_000 }).then((one) => one.textContent(), () => '');
  const slow = await page.waitForSelector(`${shown} .remark-taken:has-text("has been at it for")`, { timeout: 8_000 }).then((one) => one.textContent(), () => '');
  said(read.startsWith('Read') && /^Read\. Stand-in agent has been at it for (a second|\d+ seconds)\.$/.test(slow), `what it has read and not answered is said to be so, and after a while how long it has been at it (${slow})`);
  writeFileSync(join(data, 'look.toml'), look);
  const tip = await page.getAttribute(`${line} .dot`, 'data-tip');
  const at = () => page.locator(line).evaluate((one) => ({ text: one.textContent, name: Math.round(one.querySelector('.agent-line-name').getBoundingClientRect().left) }));
  const asked = await page.locator(`${shown} .remark.person .remark-who, ${shown} .remark.person`).first().textContent();
  said(asked.startsWith('You said'), `what the person wrote is captioned You said (${JSON.stringify(asked.slice(0, 40))})`);
  await send('Are you there?');
  await until(page, async () => (await window.panelState()).session.entries.at(-1)?.text === 'Are you there?');
  said((await page.locator(`${shown} .stage-title:has-text("Sent to Stand-in agent")`).count()) === 1, 'sent while it works, the status says so');
  said((await page.locator(`${shown} .remark-taken`).textContent()) === 'Sent', 'and under what was written: Sent, until the agent takes it');
  // Past the nudge's own wait, and at work all the while.
  const seen = [];
  for (const end = Date.now() + 4_500; Date.now() < end; await page.waitForTimeout(250)) seen.push({ ...(await at()), nudged: await page.locator(`${shown} .unheard`).count() });
  said(
    seen.every((one) => /working/.test(one.text) && !/inactive/.test(one.text) && !one.nudged) && new Set(seen.map((one) => one.name)).size === 1,
    `between waits the line says working throughout, never inactive, standing still, and no nudge comes though what was sent is unread (${tip}; ${JSON.stringify([...new Set(seen.map((one) => one.text))])})`,
  );
  await page.screenshot({ path: join(shots, '17-working.png') });

  await page.waitForSelector(`${line}:has-text("(inactive)")`, { timeout: 15_000 });
  const inactive = await page.getAttribute(`${line} .dot`, 'data-tip');
  said(inactive.startsWith('Inactive, last listening') && !/working/.test((await at()).text), `silent for longer than working_for, the line says (inactive), its dot grey, and when it last listened (${inactive})`);
  await page.waitForSelector(`${shown} .stage-title.unheard:has-text("Stand-in agent isn't listening.")`, { timeout: 8_000 });
  said((await page.locator(`${shown} .stage-sub`).count()) === 0 && (await page.locator(`${shown} .slides-foot .unheard`).count()) === 0, 'one voice: the status says it isn\'t listening, nothing says it may still be working, and nothing under the field');
  await page.waitForFunction(() => (document.querySelector('.pane:not([hidden]) .unheard-copy')?.getAttribute('title') ?? '') !== '', null, { timeout: 5_000 }).catch(() => {});
  const nudge = await page.getAttribute(`${shown} .unheard-copy`, 'title');
  said((await page.locator(`${shown} .unheard-copy`).textContent()) === 'Copy nudge' && nudge.includes(' wait` and answer'), `unread once it is inactive, the status offers a nudge to copy (${nudge})`);

  rmSync(hold, { force: true });
  await page.waitForSelector(`${shown} .unheard`, { state: 'detached', timeout: 20_000 });
  writeFileSync(join(data, 'settings.toml'), '');
  said(!/inactive/.test((await at()).text), 'the agent waits again and picks it up: the line goes, and the agent is there');
}
