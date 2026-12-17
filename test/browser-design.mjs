// Design your own (argofab-40), on a server of its own: a question whose choices carry pictures of a layout has a last
// choice, Design your own; chosen, the preview is a blank slate (moon glass's sketch canvas); two boxes and a text drawn
// there go with the answer as the shapes and a picture of them, read by the agent from their paths; and a choice's
// picture copied in as a start puts its boxes on the slate.

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rig, root } from './rig.mjs';

const LAYOUT = (title) =>
  `<!doctype html><title>${title}</title><body style="margin:0;background:#1b1f27;color:#eee;font:14px sans-serif"><header style="height:60px;background:#2b3a55">${title} quote</header><main style="display:flex"><aside style="width:200px;height:300px;background:#333b48"></aside><section style="flex:1;height:300px;background:#dde3ea;color:#123"><p style="margin:0;padding:8px">Total</p></section></main></body>`;

export async function designOwn({ said, shots }) {
  const { url, browser, post, cli, end } = await rig();
  try {
    const folder = mkdtempSync(join(tmpdir(), 'design-'));
    writeFileSync(join(folder, 'one.html'), LAYOUT('One'));
    writeFileSync(join(folder, 'two.html'), LAYOUT('Two'));
    const { code } = await post('/api/invitation');
    cli(['connect', '--name', 'Stand-in', '--model', 'None'], code);
    await post('/api/begin', { text: 'A quote builder' });
    cli(['wait', '--timeout', '1']);
    cli(['ask', 'What should the customer see on a quote?', '--options', `One::${join(folder, 'one.html')}|Two::${join(folder, 'two.html')}`]);

    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.evaluate(() => localStorage.setItem('panel.background', 'none'));
    await page.goto(url);
    const options = '.pane:not([hidden]) .slide.stage .option';
    await page.waitForSelector(options, { timeout: 15_000 });
    const names = await page.locator(`${options} .option-text`).allTextContents();
    said(names.join('|') === 'One|Two|Design your own', `where the choices carry pictures, Design your own is the last choice (${names.join(', ')})`);

    await page.click(`${options}:has-text("Design your own")`);
    const slate = '.pane:not([hidden]) .slide.stage .q-design';
    const blank = await page.waitForSelector(`${slate} .mg-sketchcanvas-stage`, { timeout: 5_000 }).then(() => true, () => false);
    const hidden = await page.locator('.pane:not([hidden]) .slide.stage .q-visual iframe').evaluateAll((frames) => frames.length > 0 && frames.every((one) => getComputedStyle(one).visibility === 'hidden'));
    said(blank && hidden && (await page.locator(`${slate} .mg-sketchcanvas-shape`).count()) === 0, 'chosen, the preview is a blank slate to draw on');

    // Two boxes and a text, by the pointer.
    const stage = await page.locator(`${slate} .mg-sketchcanvas-stage`).boundingBox();
    const drag = async (tool, from, to) => {
      await page.click(`${slate} .mg-sketchcanvas-tool[aria-label^="${tool}"]`);
      await page.mouse.move(stage.x + from[0], stage.y + from[1]);
      await page.mouse.down();
      await page.mouse.move(stage.x + (from[0] + to[0]) / 2, stage.y + (from[1] + to[1]) / 2);
      await page.mouse.move(stage.x + to[0], stage.y + to[1]);
      await page.mouse.up();
    };
    await drag('Box', [20, 20], [220, 80]);
    await drag('Box', [20, 100], [160, 220]);
    await drag('Text', [180, 120], [330, 150]);
    await page.waitForSelector(`${slate} .mg-sketchcanvas-words`, { timeout: 5_000 });
    await page.waitForFunction(() => document.activeElement?.matches('.mg-sketchcanvas-words'), null, { timeout: 5_000 });
    await page.keyboard.type('Total');
    await page.keyboard.press('Enter');
    await page.screenshot({ path: join(shots, '20-design-own.png') });
    const drawn = await page.locator(`${slate} .mg-sketchcanvas-shape`).count();

    await page.click('.pane:not([hidden]) .glass .mg-composer-send');
    const heard = cli(['wait', '--timeout', '10']);
    const paths = Object.fromEntries([...heard.matchAll(/^ {4}f\d+ (design\.(?:json|png)) \([^)]*\): (\/.+)$/gm)].map((one) => [one[1], one[2]]));
    const kept = paths['design.json'] ? JSON.parse(readFileSync(paths['design.json'], 'utf8')) : null;
    const png = paths['design.png'] ? readFileSync(paths['design.png']).subarray(0, 4).toString('hex') : '';
    const kinds = kept?.shapes.map((one) => one.kind).sort().join(',');
    said(
      drawn === 3 && /The person answered q1/.test(heard) && kinds === 'box,box,text' && kept.shapes.some((one) => one.text === 'Total') && png === '89504e47' && /I drew the layout I want/.test(heard),
      `two boxes and a text drawn there reach the agent at wait as the shapes and a picture of them (${drawn} drawn; ${kinds}; png ${png}; ${JSON.stringify(kept?.shapes.map((one) => one.text ?? one.kind))})`,
    );

    // Copied in as a start: a choice's picture's boxes on the slate.
    cli(['ask', 'And the second page of the quote?', '--options', `One::${join(folder, 'one.html')}|Two::${join(folder, 'two.html')}`]);
    await page.waitForSelector(`${options}:has-text("Design your own")`, { timeout: 15_000 });
    await page.waitForFunction((at) => document.querySelector(at)?.textContent.includes('second page'), '.pane:not([hidden]) .slide.stage .card-question', { timeout: 15_000 });
    await page.click(`${options}:has-text("Design your own")`);
    await page.waitForSelector(`${slate} .mg-sketchcanvas-stage`);
    await page.click(`${slate} .q-design-from button:has-text("Two")`);
    const copied = await page
      .waitForFunction((at) => document.querySelectorAll(at).length >= 3 && document.querySelectorAll(at), `${slate} .mg-sketchcanvas-shape`, { timeout: 10_000 })
      .then(async () => page.locator(`${slate} .mg-sketchcanvas-shape`).count(), () => 0);
    const words = await page.locator(`${slate} .mg-sketchcanvas-stage`).textContent();
    said(copied >= 3 && /Total/.test(words), `copying a choice in as a start puts its picture's boxes on the slate (${copied} shapes; ${words.trim().slice(0, 60)})`);
  } finally {
    await end();
  }
}

// Played alone: node test/browser-design.mjs
if (process.argv[1]?.endsWith('browser-design.mjs')) {
  let failed = 0;
  await designOwn({ said: (ok, line) => (console.log(`${ok ? 'ok    ' : 'failed'} ${line}`), ok || failed++), shots: join(root, 'target', 'shots') });
  process.exit(failed ? 1 : 0);
}
