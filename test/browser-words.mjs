// What the person types under the look question with no choice pressed is judged before the step moves on (card
// argofab-29): a request is done, shown and the question asked again, the step where it was; an answer in words is
// taken as the answer, and the next question comes. Called by browser.mjs with the look question open.

export async function wordsJudged({ page, said, shown }) {
  // The page's own reading of the state, signed in as the person.
  const state = async () => (await page.evaluate(() => window.panelState())).session;
  // Nothing pressed: the choices the keys selected are let go, so the words go alone.
  for (const on of await page.locator(`${shown} .slide.stage .option[aria-checked="true"]`).all()) await on.click();
  const asked = (await state()).state.open;
  // The look step (argofab-28): it says both looks ship and shows each, and asks what to change, never which one.
  const either = asked.options.some((one) => /^(dark|light|follow the system)$/i.test(one.trim()));
  said(/ships with a dark and a light look/.test(asked.question) && !either && (asked.shows ?? []).filter(Boolean).length === 2, `the look step says the editor ships dark and light, shows both, and asks what to change, never one or the other (${JSON.stringify({ question: asked.question, options: asked.options })})`);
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
