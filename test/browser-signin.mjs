// The panel's own sign-in in a browser (decision 0036): a page opened with no link is shown how to sign in and asks
// for nothing of the interview; a link signs it in and leaves the address; a reload stays signed in; and the same link
// in another browser is refused, once used.

import { join } from 'node:path';

export async function signInByLink({ unsigned, url, link, said, shots }) {
  const context = await unsigned({ viewport: { width: 1275, height: 800 } });
  const asked = [];
  context.on('request', (one) => asked.push(new URL(one.url()).pathname));
  try {
    const page = await context.newPage();
    await page.goto(url);
    const shown = await page.waitForSelector('.signin', { timeout: 15_000 }).then(() => true, () => false);
    const words = shown ? ((await page.locator('.signin').textContent()) ?? '').replace(/\s+/g, ' ') : '';
    await page.screenshot({ path: join(shots, '0-signin.png') });
    said(shown && /not signed in/.test(words) && / open( |$|`)/.test(words) && (await page.locator('.front, .shell').count()) === 0, `a browser with no link is shown how to sign in, and nothing of the panel (${words.slice(0, 120)})`);
    said(!asked.some((path) => path === '/api/events' || path === '/api/state' || path === '/api/sessions'), `and asks for nothing of the interview (${[...new Set(asked.filter((path) => path.startsWith('/api/')))].join(', ')})`);
    const once = link();
    await page.goto(once);
    const opened = await page.waitForSelector('.front-line', { timeout: 15_000 }).then(() => true, () => false);
    said(opened && (await page.evaluate(() => location.hash)) === '' && Boolean(await page.evaluate(() => localStorage.getItem('page-key'))), 'a link signs it in: the panel opens, and the link leaves the address');
    await page.reload();
    said(await page.waitForSelector('.front-line', { timeout: 15_000 }).then(() => true, () => false), 'and a reload stays signed in');
    const other = await (await unsigned({ viewport: { width: 1275, height: 800 } })).newPage();
    await other.goto(once);
    const refused = await other.waitForSelector('.signin', { timeout: 15_000 }).then(() => true, () => false);
    said(refused && /used already/.test((await other.locator('.signin').textContent()) ?? ''), 'the same link in another browser is refused, used once already');
    await other.context().close();
  } finally {
    await context.close();
  }
}
