// The browser check's last part (test/browser.mjs calls it): a new project whose agent starts the prototype from moon
// glass's video editor template as the interview begins. The Prototype view comes forward with the template in it;
// the person drags the Inspector's tab to the left edge of the Media panel, and the agent's wait hears the change in
// words; the question beside it shows the template open at the Inspector, marked.

import { join } from 'node:path';

export async function fromTemplate({ page, said, shown, url, shots, standin }) {
  await page.click('.away button:has-text("New project")');
  await page.click('.projects-modal.confirm button:has-text("Start new project")');
  await page.waitForSelector('.front-line');
  const invited = await (await fetch(`${url}/api/invitation`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json();
  const agent = standin(invited.code, 'standin-template.mjs');
  await page.waitForSelector('.front .agent-line.is-listening:has-text("Template agent")', { timeout: 15_000 });
  await page.locator('.front .mg-composer-field').focus();
  await page.keyboard.type('A video editor for cutting trailers');
  await page.keyboard.press('Enter');

  // The prototype comes from the template within moments, and comes forward, the pill's segment lit.
  const forward = await page.waitForSelector('#seg-prototype[aria-selected="true"]', { timeout: 20_000 }).then(() => true, () => false);
  said(forward, 'a prototype started from a template, before any spec, comes forward in the Prototype view');
  said((await page.getAttribute('#seg-prototype', 'aria-disabled')) !== 'true', 'and its segment of the pill is lit');
  const inside = page.frameLocator('iframe.prototype-frame');
  await inside.locator('[data-group="side"] [role="tab"]:has-text("Inspector")').waitFor({ timeout: 15_000 });
  said((await inside.locator('[data-view="timeline"]').count()) === 1 && (await inside.locator('[data-view="media"]').count()) === 1, 'the Prototype view shows the video editor template: Media, Preview, Inspector, Timeline');
  const written = (agent.printed.match(/prototype from → (.*)/) ?? [])[1] ?? '';
  said(written.includes('video-editor template'), `the agent found the template from the first message and wrote it with one command (${written.slice(0, 80)})`);
  await page.screenshot({ path: join(shots, '12-template.png') });

  // The person drags the Inspector's tab to the left edge of the Media panel: it docks there.
  const tab = await inside.locator('[data-group="side"] [role="tab"]:has-text("Inspector")').boundingBox();
  const media = await inside.locator('[data-group="browser"]').boundingBox();
  await page.mouse.move(tab.x + tab.width / 2, tab.y + tab.height / 2);
  await page.mouse.down();
  for (let step = 1; step <= 12; step++) await page.mouse.move(tab.x + (media.x + 12 - tab.x) * (step / 12), tab.y + (media.y + media.height / 2 - tab.y) * (step / 12));
  await page.mouse.up();
  const moved = await inside.locator('[data-group="side"]').count().then((count) => count === 0);
  said(moved, 'the Inspector, dragged to the left edge of Media, docks there');
  const told = await page.waitForSelector(`${shown} .layout-told:not([hidden])`, { timeout: 10_000 }).then(() => true, () => false);
  const line = told ? await page.locator(`${shown} .layout-told`).textContent() : '';
  said(/moved Inspector to the (top )?left/.test(line), `the panel says what the agent was told: ${line}`);
  const heard = await waitFor(() => /changed the prototype's layout \(video-editor\): moved Inspector to the (top )?left/.test(agent.printed) && agent.printed.includes('"template":"video-editor"'));
  said(heard, "the agent's wait receives the change in words, and the layout as JSON");
  await page.screenshot({ path: join(shots, '13-template-moved.png') });

  // The question beside it shows the template at the Inspector, marked; answered, the agent ends.
  // The keyboard is in the prototype's frame after the drag: the segment is clicked.
  await page.click('#seg-interview');
  const visual = `${shown} .slide.stage .q-visual iframe[data-visual="prototype#inspector"]`;
  await page.waitForSelector(visual, { timeout: 10_000 });
  const marked = await page
    .frameLocator(visual)
    .locator('.mg-group[data-shown="1"] [data-view="inspector"]')
    .waitFor({ state: 'attached', timeout: 10_000 })
    .then(() => true, () => false);
  said(marked, 'a question with --show prototype#inspector shows the template with the Inspector open and marked');
  await page.locator(`${shown} .slide.stage button.option:has-text("Yes")`).click();
  await page.keyboard.press('Enter');
  said((await Promise.race([agent.ended, new Promise((done) => setTimeout(() => done('still running'), 20_000))])) === 0, 'the agent, answered, ends');
  return agent;
}

async function waitFor(check, ms = 10_000) {
  for (const until = Date.now() + ms; Date.now() < until; await new Promise((done) => setTimeout(done, 100))) if (check()) return true;
  return check();
}
