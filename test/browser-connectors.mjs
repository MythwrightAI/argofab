// Help and settings' Connectors and extensions (argofab-62), the last of its sections, opened and walked by the keys:
// with no agent, no Mythwright of the person's and nothing chosen, each says the one thing to do or how something comes
// to be there; a Mythwright connected and not answering is said so; and with an agent connected and extensions chosen,
// both are there, the extensions as the editor's. No key is ever in it.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SECTION = '.mg-dialog .connectors';

async function opened(page) {
  await page.keyboard.press('F1');
  await page.waitForSelector('.mg-dialog .mg-dialog-section[aria-selected="true"]');
  const names = await page.locator('.mg-dialog-section').allTextContents();
  await page.click('.mg-dialog-section:has-text("Connectors and extensions")');
  await page.waitForSelector(`${SECTION} [data-connector="mythwright"]`, { timeout: 10_000 });
  return names;
}
const read = (page) =>
  page.evaluate((at) => ({
    rows: [...document.querySelectorAll(`${at} [data-connector], ${at} [data-extension]`)].map((one) => ({ id: one.dataset.connector ?? one.dataset.extension, name: one.querySelector('.connector-name').textContent, state: one.querySelector('.connector-state').textContent, more: one.querySelector('.connector-more')?.textContent ?? '' })),
    none: [...document.querySelectorAll(`${at} .connectors-none`)].map((one) => one.textContent),
    words: document.querySelector(at).textContent,
  }), SECTION);
const shut = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog', { state: 'detached', timeout: 5_000 });
};

/** On the front screen: nothing connected, nothing chosen; then a Mythwright of the person's that does not answer. */
export async function connectorsBare({ page, said, data, shots }) {
  const names = await opened(page);
  const bare = await read(page);
  const keys = [readFileSync(join(data, 'engine', 'key'), 'utf8').trim()];
  if (shots) await page.screenshot({ path: join(shots, '0-connectors.png') });
  said(names.at(-1) === 'Connectors and extensions' && names.at(-2) === 'About', `Connectors and extensions is the last section, after About (${names.join(', ')})`);
  said(
    JSON.stringify(bare.rows.map((one) => [one.id, one.state])) === JSON.stringify([['agent', 'not connected'], ['mythwright', 'not connected, optional']]) && /Connect agent/.test(bare.rows[0].more) && /inside this app, which needs nothing from you/.test(bare.rows[1].more) && bare.none.length === 2,
    `with nothing connected each row says so and the one thing to do, and each empty part how something comes to be in it (${JSON.stringify(bare)})`,
  );
  // Every row is reached by Tab from the section's list.
  const reached = new Set();
  await page.focus('.mg-dialog-section[aria-selected="true"]');
  for (let nth = 0; nth < 8; nth += 1) {
    await page.keyboard.press('Tab');
    reached.add(await page.evaluate(() => document.activeElement?.dataset?.connector ?? ''));
  }
  said(reached.has('agent') && reached.has('mythwright'), `Tab reaches every row (${[...reached].filter(Boolean).join(', ')})`);
  await shut(page);
  // One of the person's named in the settings, at an address nothing answers.
  const file = join(data, 'settings.toml');
  const was = readFileSync(file, 'utf8');
  writeFileSync(file, was.replace('factory_url = ""', 'factory_url = "http://127.0.0.1:9"'));
  try {
    await opened(page);
    const away = (await read(page)).rows.find((one) => one.id === 'mythwright');
    said(away.state === 'does not answer' && /http:\/\/127\.0\.0\.1:9/.test(away.more) && !keys.some((key) => bare.words.includes(key)), `a Mythwright of the person's that does not answer is said so, with what to do (${JSON.stringify(away)})`);
    await shut(page);
  } finally {
    writeFileSync(file, was);
  }
}

/** In an interview: the agent with its model, and the extensions chosen, the editor's. */
export async function connectorsThere({ page, said, agent, extensions, shots }) {
  await opened(page);
  const there = await read(page);
  if (shots) await page.screenshot({ path: join(shots, '3-connectors.png') });
  await shut(page);
  const [first] = there.rows;
  const chosen = there.rows.filter((one) => one.state === "your editor's").map((one) => one.name);
  said(first.name === agent && /^connected, /.test(first.state) && /^Runs on /.test(first.more), `the agent connected is there by name, with its state and its models (${JSON.stringify(first)})`);
  said(JSON.stringify(chosen) === JSON.stringify(extensions) && /for the editor being made, not for this panel/.test(there.words), `the extensions chosen are listed as the editor's, with what each does and what the person supplies (${JSON.stringify(there.rows.slice(2))})`);
}
