// What a prototype may do besides run (argofab-81, decision 0046), on a server of its own: it keeps its work through a
// reload, its own and the panel's, and into its next version; Start over takes it away, beside the version and over one
// that shows nothing; and what another frame says is not heard.

import { rig, until } from './rig.mjs';

const PROTOTYPE = (version) => `<!doctype html><html><head><title>Counter</title></head><body>
<h1 id="version">Version ${version}</h1><button id="add">Add</button> <output id="count"></output>
<button id="reset">Reset</button>
<script>
  const show = () => (document.getElementById('count').textContent = localStorage.getItem('count') ?? '0');
  show();
  document.getElementById('add').onclick = () => { localStorage.setItem('count', Number(localStorage.getItem('count') ?? 0) + 1); show(); };
  document.getElementById('reset').onclick = () => { localStorage.setItem('count', '40'); location.reload(); };
</script></body></html>`;

export async function prototypeKeeps({ said, shots }) {
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A counter' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: 'POST', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
    };
    await agent('title', { text: 'Counter' });
    await agent('spec', { text: '# Counter\n\n## What it is\n\nIt counts.' });
    await agent('prototype', { html: PROTOTYPE(1) });
    const { session } = await (await fetch(`${url}/api/state`)).json();
    const keeps = async () => (await (await fetch(`${url}/api/prototype-kept/${session.id}`)).json()).kept;
    const context = await browser.newContext({ viewport: { width: 1255, height: 870 }, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.goto(url);
    await page.waitForSelector('#seg-prototype');
    const inside = page.frameLocator('#pane-prototype iframe.prototype-frame');
    const show = () => page.click('#seg-prototype');
    const count = (words) => inside.locator(`#count:text-is("${words}")`).waitFor({ timeout: 10_000 }).then(() => words, () => inside.locator('#count').textContent());
    await show();
    const none = await page.locator('#pane-prototype .start-over').count();
    for (let n = 0; n < 3; n++) await inside.locator('#add').click();
    const button = await page.waitForSelector('#pane-prototype .start-over', { timeout: 10_000 }).then(() => true, () => false);
    await page.waitForTimeout(1_500);
    await page.reload();
    await show();
    const again = await count('3');
    await agent('prototype', { html: PROTOTYPE(2) });
    await inside.locator('#version:has-text("Version 2")').waitFor({ timeout: 10_000 });
    const next = await count('3');
    said(none === 0 && button && again === '3' && next === '3', `what is made in the prototype is there after a reload, and in its next version, with Start over beside it (${JSON.stringify({ none, button, again, next })})`);

    // Its copy pressed unseen, where a control opens the page again, ends there and is not pressed for ever.
    const pressed = await until(page, async () => (await window.panelState()).session.state.pressed?.['2'], null, { timeout: 20_000 }).catch(() => null);
    said(Boolean(pressed) && (await count('3')) === '3', `a copy whose control opens it again is pressed once, and what was made is as it was (${JSON.stringify(pressed)})`);

    // The page writes and opens itself again in the same breath: what it wrote last is what it opens with.
    await inside.locator('#reset').click();
    const itself = await count('40');
    said(itself === '40', `a prototype that opens itself again finds what it wrote last (${itself})`);

    // A message like its own from the page itself, or from another frame in it, is not the prototype's.
    await page.evaluate(() => {
      window.postMessage({ type: 'argofab:keep', kept: '[["count","99"]]' }, '*');
      const other = document.createElement('iframe');
      other.sandbox = 'allow-scripts';
      other.srcdoc = `<script>parent.postMessage({type:'argofab:keep',kept:'[["count","98"]]'},'*')<${'/'}script>`;
      document.body.append(other);
    });
    await page.waitForTimeout(2_500);
    await page.reload();
    await show();
    const still = await count('40');
    // The copy pressed unseen presses Add and Reset too, and the tour's copy is the page as it begins.
    const copies = await page.evaluate(async (id) => {
      const by = encodeURIComponent(localStorage.getItem('page-frames'));
      return Promise.all(['', '&tour=1', '&press=1', '&open=1'].map(async (one) => /\\"40\\"/.test(await (await fetch(`/prototype/${id}/2?by=${by}${one}`)).text())));
    }, session.id);
    said(still === '40' && copies.join() === 'false,false,false,true', `what another frame says is not kept, and no copy is given what is (${still}, ${copies})`);

    // Start over: asked first, and all of it gone.
    const dialogs = [];
    page.on('dialog', (dialog) => (dialogs.push(dialog.message()), void dialog.accept()));
    if (shots) await page.screenshot({ path: `${shots}/keeps-start-over.png` });
    await page.keyboard.press('Alt+o');
    const over = await count('0');
    await page.waitForTimeout(1_300);
    const gone = { over, kept: await keeps(), button: await page.locator('#pane-prototype .start-over').count(), asked: dialogs.length };
    said(over === '0' && !gone.kept && gone.button === 0 && gone.asked === 1, `Alt+O asks, then takes away what was made in it (${JSON.stringify(gone)})`);

    // A version that shows nothing, with something kept: Start over is offered in its place.
    await inside.locator('#add').click();
    await page.waitForSelector('#pane-prototype .start-over', { timeout: 10_000 });
    await agent('prototype', { html: '<!doctype html><html><head><title>Broken</title></head><body><script>throw new Error("old work")</script></body></html>' });
    const blank = '.prototype-blank button:has-text("Start over")';
    const offered = await page.waitForSelector(blank, { timeout: 10_000 }).then(() => true, () => false);
    if (shots) await page.screenshot({ path: `${shots}/keeps-blank.png` });
    await page.click(blank);
    const left = await until(page, async () => !document.querySelector('.prototype-blank'), null, { timeout: 5_000 }).then(() => true, () => false);
    said(offered && left && !(await keeps()), 'a version that shows nothing, where something was kept, has Start over offered in its place');
    const own = errors.filter((one) => !/old work/.test(one));
    said(!own.length, `no error on the page (${own.join(' | ')})`);
  } finally {
    await end();
  }
}
