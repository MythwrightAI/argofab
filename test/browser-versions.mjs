// The prototype's versions and Open alone (argofab-26), called by test/browser.mjs once the prototype has come back as
// version 2: the head's menu lists every version, an earlier one is shown read only and marked, Latest returns; Open
// alone opens a new tab in a browser, and in the panel's own window (stood in for, as browser-window.mjs does), which
// opens no tab, the prototype alone filling it, with Back.

export async function versionsAndAlone({ page, said, shown }) {
  const pick = `${shown} .spec-title .version-pick`;
  await page.waitForSelector(pick);
  const listed = await page.locator(`${pick} option`).allTextContents();
  await page.selectOption(pick, '1');
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="1"]`);
  const older = await page.locator(`${shown} .spec-title .tag.older`).count();
  const noComment = (await page.locator(`${shown} .spec-actions button:has-text("Comment")`).count()) === 0;
  const first = await page.frameLocator(`${shown} iframe.prototype-frame`).locator('#changed').count();
  await page.click(`${shown} .spec-title .tag.older button:has-text("Latest")`);
  await page.waitForSelector(`${shown} iframe.prototype-frame[data-version="2"]`);
  said(
    listed.length === 2 && /version 2, the latest/.test(listed[0]) && /^version 1/.test(listed[1]) && older === 1 && noComment && first === 0 && (await page.locator(`${shown} .spec-title .tag.older`).count()) === 0,
    `the head lists every version, an earlier one is shown as it was, marked and read only, and Latest returns (${JSON.stringify({ listed, older, noComment, first })})`,
  );

  // In a browser: a new tab, the version shown.
  const [tab] = await Promise.all([page.context().waitForEvent('page', { timeout: 10_000 }).catch(() => null), page.click(`${shown} button:has-text("Open alone")`)]);
  const opened = tab ? tab.url() : '';
  await tab?.close();
  said(/\/prototype\/[0-9-a-f]+\/2\?by=[A-Za-z0-9_-]+$/.test(opened), `in a browser, Open alone opens the prototype in a new tab (${opened})`);

  // In the panel's own window, stood in for: no tab, but the prototype alone over the whole window; Back returns.
  await page.evaluate(() => {
    window.moonglassDesktop = { frame: 'page', platform: 'linux', id: 'check', version: '0', safe: { top: 0, left: 0, right: 0 }, state: {} };
    window.ipc = { postMessage() {} };
  });
  await page.click(`${shown} button:has-text("Open alone")`);
  const alone = await page.waitForSelector('.prototype-alone iframe.prototype-alone-frame', { timeout: 5_000 }).then(() => true, () => false);
  const whole = alone && (await page.evaluate(() => { const box = document.querySelector('.prototype-alone').getBoundingClientRect(); return box.width === innerWidth && box.height === innerHeight; }));
  await page.click('.prototype-alone button:has-text("Back")').catch(() => {});
  const back = (await page.locator('.prototype-alone').count()) === 0;
  await page.evaluate(() => {
    delete window.moonglassDesktop;
    delete window.ipc;
  });
  said(alone && whole && back, `in the panel's own window, Open alone shows the prototype alone over the whole window, and Back returns (${JSON.stringify({ alone, whole, back })})`);
}
