// Developer tools (argofab-36), called by browser.mjs mid-interview: Profile's switch puts Developer tools in the views'
// pill after Prototype (Alt+7), its view listing what runs the interview, the newest first (the session's entries, the
// stand-in agent's commands, its files), filtered by kind, each opening its whole JSON; switched off, the view goes.

/** Profile's Developer tools switch, set by the keyboard and the dialog as a person would. */
export async function toggleDeveloper(page, on) {
  await page.keyboard.press('F1');
  await page.waitForSelector('.mg-dialog .help-developer');
  if ((await page.isChecked('.mg-dialog .help-developer')) !== on) await page.click('.mg-dialog .help-developer');
  await page.waitForFunction((on) => document.querySelector('.mg-dialog .help-developer')?.checked === on, on);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog', { state: 'detached' });
}

export async function devTools({ page, said }) {
  const toggle = (on) => toggleDeveloper(page, on);
  const before = await page.locator('#seg-devtools').count();
  await toggle(true);
  await page.waitForSelector('#seg-devtools', { timeout: 5_000 });
  const order = await page.evaluate(() => [...document.querySelectorAll('.segments .segment')].map((one) => one.id.slice('seg-'.length)));
  said(before === 0 && order.slice(0, 4).join() === 'interview,spec,prototype,devtools', `Profile's switch puts Developer tools in the pill after Prototype (${order.join(', ')})`);
  await page.keyboard.press('Alt+7');
  await page.waitForSelector('#seg-devtools[aria-selected="true"]');
  await page.waitForSelector('#pane-devtools .devtools-line', { timeout: 10_000 });
  const kinds = await page.evaluate(() => [...new Set([...document.querySelectorAll('#pane-devtools .devtools-line')].map((one) => one.dataset.kind))]);
  const commands = await page.evaluate(() => [...document.querySelectorAll('#pane-devtools .devtools-line[data-kind="command"] .devtools-title')].map((one) => one.textContent));
  said(['entry', 'command', 'file'].every((one) => kinds.includes(one)) && commands.some((one) => /^GET wait/.test(one)), `Alt+7 shows it: the session's entries, the agent's commands as they came and its files (${kinds.join(', ')}; ${commands.slice(0, 3).join(' | ')})`);
  await page.selectOption('#pane-devtools .devtools-filter select', 'command');
  const only = await page.evaluate(() => [...new Set([...document.querySelectorAll('#pane-devtools .devtools-line')].map((one) => one.dataset.kind))]);
  await page.click('#pane-devtools .devtools-line summary >> nth=0');
  const json = await page.locator('#pane-devtools .devtools-line details[open] .devtools-json').textContent();
  said(only.join() === 'command' && /"method":/.test(json), `filtered by kind, and a line opens its whole JSON (${only.join()})`);
  await page.keyboard.press('Control+2');
  await page.waitForSelector('#seg-spec[aria-selected="true"]');
  await toggle(false);
  const gone = await page.waitForSelector('#seg-devtools', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  said(gone, 'switched off, Developer tools leaves the pill');
}
