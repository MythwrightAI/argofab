// What the person types under the look question with no choice pressed is judged before the step moves on (card
// argofab-29): a request is done, shown and the question asked again, the step where it was; an answer in words is
// taken as the answer, and the next question comes. Called by browser.mjs with the look question open.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export async function wordsJudged({ page, said, shown, data }) {
  // The page's own reading of the state, signed in as the person.
  const state = async () => (await page.evaluate(() => window.panelState())).session;
  // Asked for one answer, several may be taken (argofab-75): with Shift and a number, or by Pick more than one; the one
  // that stands alone lets the others go, and they let it go.
  const on = () => page.locator(`${shown} .slide.stage .option[aria-checked="true"] .option-text`).allTextContents();
  for (const one of await page.locator(`${shown} .slide.stage .option[aria-checked="true"]`).all()) await one.click();
  await page.focus(`${shown} .slide.stage .option >> nth=1`);
  await page.keyboard.press('2');
  const one = await on();
  await page.keyboard.press('Shift+Digit3');
  const two = await on();
  // Its three, and Design your own beside them, its choices carrying pictures (argofab-40).
  const roles = await page.locator(`${shown} .slide.stage .option[role="checkbox"]`).count();
  await page.keyboard.press('Shift+Digit1');
  const alone = await on();
  await page.keyboard.press('2');
  const after = await on();
  await page.keyboard.press('3');
  await page.click(`${shown} .card-more`);
  const back = [await on(), await page.textContent(`${shown} .card-more`)];
  said(
    one.length === 1 && two.length === 2 && roles === 4 && alone.join() === 'Keep both as they are' && after.join() === 'Change the light look' && back[0].length === 1 && back[1] === 'Pick more than one',
    `on a question of one answer several may be taken, and the choice that stands alone is alone (${JSON.stringify({ one, two, roles, alone, after, back })})`,
  );
  // Nothing pressed: the choices the keys selected are let go, so the words go alone.
  for (const on of await page.locator(`${shown} .slide.stage .option[aria-checked="true"]`).all()) await on.click();
  const asked = (await state()).state.open;
  // The look step (argofab-28): it says both looks ship and shows each, and asks what to change, never which one.
  const either = asked.options.some((one) => /^(dark|light|follow the system)$/i.test(one.trim()));
  said(/ships with a dark and a light look/.test(asked.question) && !either && (asked.shows ?? []).filter(Boolean).length === 2, `the look step says the editor ships dark and light, shows both, and asks what to change, never one or the other (${JSON.stringify({ question: asked.question, options: asked.options })})`);
  // What is typed is Sent, then Read as the agent takes it, then answered by its one line (argofab-73), in that order,
  // the question where it was. Each is kept as it is drawn, since Sent may stand for a moment only.
  await page.evaluate(() => {
    window.__taken = [];
    const look = () => {
      const now = document.querySelector('.pane:not([hidden]) .remark-taken')?.textContent.replace(/(a second|\d+ seconds)/, 'a while') ?? (window.__taken.length ? 'none' : '');
      if (now && now !== window.__taken.at(-1)) window.__taken.push(now);
    };
    window.__takenSeen = new MutationObserver(look);
    window.__takenSeen.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const look = readFileSync(join(data, 'look.toml'), 'utf8');
  writeFileSync(join(data, 'look.toml'), 'slow_after = "1s"\n');
  await page.fill(`${shown} .card .mg-composer-field`, 'I specialise in Rust, so use it where you can');
  await page.keyboard.press('Enter');
  const noted = await page.waitForSelector(`${shown} .remark.agent:has-text("Noted: Rust wherever it fits")`, { timeout: 15_000 }).then(() => true, () => false);
  await page.waitForTimeout(200);
  const steps = await page.evaluate(() => (window.__takenSeen.disconnect(), window.__taken));
  const under = await page.evaluate((shown) => [...document.querySelectorAll(`${shown} .remarks > *`)].map((one) => one.textContent.slice(0, 40)), shown);
  writeFileSync(join(data, 'look.toml'), look);
  said(noted && /^(Sent,)?Read,Read\. Stand-in agent has been at it for a while\.,none$/.test(steps.join()) && (await state()).state.open?.id === asked.id, `what is typed is said to be taken, then for how long with no word, then answered by one line under it, the question open still (${JSON.stringify({ steps, under })})`);
  await page.fill(`${shown} .card .mg-composer-field`, 'build me an azure themed editor');
  await page.keyboard.press('Enter');
  const shownAzure = await page.waitForSelector(`${shown} .slide.stage .q-visual iframe[data-visual="visual:azure.html"]`, { timeout: 15_000 }).then(() => true, () => false);
  const now = await state();
  const sent = now.entries.findLast((one) => one.kind === 'message');
  said(sent?.text === 'build me an azure themed editor' && sent.during === asked.id && !now.entries.some((one) => one.kind === 'answer' && one.question === asked.id), `typed with no choice pressed, the words go to the agent as words under ${asked.id}, not as its answer`);
  said(
    shownAzure && now.state.open?.id === asked.id && now.state.open.answer === null && /azure/.test(now.state.open.question) && now.state.step === 'look-and-feel' && (await page.locator(`.card[aria-labelledby="q-${asked.id}"]`).count()) === 1,
    `asked for an azure editor, the agent makes it, shows it and asks the look again in place; the step does not move (${JSON.stringify({ shownAzure, open: now.state.open?.id, step: now.state.step })})`,
  );
  await page.fill(`${shown} .card .mg-composer-field`, 'Keep both as they are, thanks');
  await page.keyboard.press('Enter');
  // Read until the agent has judged and taken it (a promise from waitForFunction would count as done at once).
  let then = await state();
  for (const until = Date.now() + 15_000; Date.now() < until && !then.state.questions.find((one) => one.id === asked.id)?.answer; then = await state()) await page.waitForTimeout(200);
  const taken = then.state.questions.find((one) => one.id === asked.id)?.answer?.text === 'Keep both as they are, thanks';
  const answer = then.state.questions.find((one) => one.id === asked.id)?.answer;
  said(taken && answer?.chosen.join() === 'Keep both as they are' && then.entries.at(-1)?.kind !== 'answer' && then.entries.some((one) => one.kind === 'taken' && one.question === asked.id), `an answer in words is taken as the answer, with the choice it names, and the step moves on (${JSON.stringify({ taken, answer, last: then.entries.slice(-4).map((one) => `${one.seq}:${one.kind}:${one.question ?? one.during ?? ''}`) })})`);
}
