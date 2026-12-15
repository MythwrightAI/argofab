// Files sent with a pinned comment (argofab-51), called by browser.mjs with pin p1's thread open: the picture attached as
// the pin was put is shown in the thread and read by the agent from its path; one sent with a reply, with no words, too;
// a press opens it whole, and Esc puts it away and leaves the thread open.

import { join } from 'node:path';

/** Attaches a small picture of colours to the composer in `at`; how many bytes it is. */
export async function attachTo(page, at, name) {
  const drawn = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 160 });
    const draw = canvas.getContext('2d');
    ['#22303c', '#3f6f8f', '#8fb8c9', '#e8c07d', '#c8553d'].forEach((colour, nth) => {
      draw.fillStyle = colour;
      draw.fillRect(nth * 80, 0, 80, 160);
    });
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const buffer = Buffer.from(drawn, 'base64');
  await page.setInputFiles(`${at} input[type=file]`, { name, mimeType: 'image/png', buffer });
  await page.waitForSelector(`${at} .mg-composer-chips`);
  return buffer.length;
}

export async function pinFiles({ page, said, shown, shots, bytes }) {
  const dialog = `${shown} .mg-pin-dialog`;
  const line = (nth) => `${dialog} .mg-pin-thread > li:nth-child(${nth})`;
  const drawn = (nth) => page.waitForFunction((at) => document.querySelector(at)?.naturalWidth === 400, `${line(nth)} .pin-files img`, { timeout: 10_000 }).then(() => true, () => false);
  const shows = await drawn(1);
  const answer = await page.locator(`${line(2)} .mg-pin-text`).textContent();
  said(shows && answer.includes(`I looked at palette.png, ${bytes} bytes`), `a picture attached to a comment is shown in its thread, and the agent reads it from its path (${shows}, "${answer}")`);
  // A reply of a picture alone.
  const more = await attachTo(page, dialog, 'logo.png');
  await page.locator(`${dialog} .mg-composer-field`).press('Enter');
  const answered = await page.waitForSelector(`${line(4)}:has-text("I looked at logo.png, ${more} bytes")`, { timeout: 20_000 }).then(() => true, () => false);
  said(answered && (await drawn(3)), 'and one sent alone in a reply reaches the agent too');
  await page.locator(`${line(3)} .pin-files img`).scrollIntoViewIfNeeded();
  const inside = await page.evaluate((at) => {
    const box = document.querySelector(at).getBoundingClientRect();
    return [...document.querySelectorAll(`${at} .pin-files img`)].map((one) => one.getBoundingClientRect()).every((one) => one.left >= box.left && one.right <= box.right && one.width > 40);
  }, dialog);
  said(inside, 'each is drawn inside the thread');
  await page.screenshot({ path: join(shots, '3-pin.png') });
  await page.locator(`${line(3)} .pin-files img`).click();
  const opened = await page.waitForSelector('.mg-viewer', { timeout: 5_000 }).then(() => true, () => false);
  await page.keyboard.press('Escape');
  const away = await page.waitForSelector('.mg-viewer', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  said(opened && away && (await page.locator(dialog).count()) === 1, 'a press opens it whole, and Esc puts it away, the thread still open');
}
