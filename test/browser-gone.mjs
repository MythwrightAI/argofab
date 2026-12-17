// A prototype run by itself whose panel has stopped (argofab-99), on a server of its own: the window's page says so in
// our words, with what to do, and where the frame would be drawn again (Start over, or the prototype opening itself
// again) shows that in place of the browser's own page of a server that refused it.

import { rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { rig, root, windowAt } from './rig.mjs';

const PAGE = '<!doctype html><title>Quotes</title><meta name="view" content="Quote"><body style="background:#1d2530;color:#eee"><p id="made">A quote</p></body>';

export async function goneServer({ said }) {
  const { url, browser, post, cli, data, end, stopServer } = await rig();
  try {
    const { code } = await post('/api/invitation');
    cli(['connect', '--name', 'Stand-in', '--model', 'None'], code);
    await post('/api/begin', { text: 'A quote builder' });
    cli(['spec', 'write'], '# Quotes\n\n## What it is\n\nA quote builder.\n');
    cli(['prototype', 'write'], PAGE);
    // No window to run it in: Run hands back the address the window would have been shown.
    rmSync(windowAt(dirname(data)), { force: true });
    const { address } = await post('/api/run', { version: 1 });
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    await page.goto(address);
    await page.waitForSelector('#run iframe.has-come', { timeout: 15_000 });
    const before = await page.locator('footer').textContent();

    await stopServer();
    const told = await page.waitForFunction(() => /no longer served/.test(document.querySelector('footer [role="alert"]')?.textContent ?? ''), null, { timeout: 10_000 }).then(() => true, () => false);
    const words = told ? await page.locator('footer [role="alert"]').textContent() : await page.locator('footer').textContent();
    said(!/no longer served/.test(before) && told && /press Run/.test(words), `a prototype's own window says in our words when the panel serving it stops, and how to run it again (${words})`);

    // The frame drawn again with nothing to serve it: our page in its place, not the browser's.
    await page.evaluate(() => {
      const frame = document.querySelector('#run iframe');
      frame.src = frame.src;
    });
    const shown = await page.waitForSelector('#run .run-gone', { timeout: 10_000 }).then(() => true, () => false);
    const frames = await page.locator('#run iframe').count();
    said(shown && frames === 0 && /no longer served/.test(await page.locator('#run .run-gone').textContent()), `drawn again with no server, the window shows that in place of the browser's own page (${shown}, ${frames} frames left)`);
    await page.screenshot({ path: join(root, 'target', 'shots', '19-run-gone.png') });
  } finally {
    await end();
  }
}
