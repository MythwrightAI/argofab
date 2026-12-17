// What a prototype may do besides run (argofab-81, decision 0046), on a server of its own: it keeps its work through a
// reload, its own and the panel's, and into its next version; Start over takes it away, beside the version and over one
// that shows nothing; and what another frame says is not heard. A download it makes is offered, and is a file at the
// person's press and never before. It runs an engine of its own, held to what a machine can spare. And Run's
// window has all of it, by itself.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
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

const EXPORTS = `<!doctype html><html><head><title>Exports</title></head><body>
<button id="export">Export</button> <button id="twice">Twice</button> <button id="worse">Export worse</button> <button id="large">Export large</button> <a id="link" download="notes.txt" href="data:text/plain,hello%20there">Notes</a> <button id="post">Post</button>
<script>
  const save = (name, parts) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts)); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
  document.getElementById('export').onclick = () => save('επίπεδα.json', ['{"count":3}']);
  document.getElementById('twice').onclick = () => { save('first.json', ['first']); save('second.json', ['second']); setTimeout(() => save('third.json', ['third']), 300); };
  document.getElementById('worse').onclick = () => save('count.html', ['<script>1<' + '/script>']);
  document.getElementById('large').onclick = () => save('large.png', [new Uint8Array(21 * 1024 * 1024)]);
  document.getElementById('post').onclick = () => { const bytes = new TextEncoder().encode('as offered').buffer; parent.postMessage({ type: 'argofab:save', name: 'kept.kernel.txt', size: 3, bytes }, '*'); new Uint8Array(bytes).fill(88); };
</script></body></html>`;

/** A file it offers: nothing before the press, the bytes as they were offered after, and one offer at a time. */
async function offersFiles({ page, inside, agent, said, shots }) {
  await agent('prototype', { html: EXPORTS });
  await inside.locator('#export').waitFor({ timeout: 10_000 });
  const card = '#pane-prototype .prototype-saves';
  let downloads = 0;
  page.on('download', () => downloads++);
  const words = () => page.waitForSelector(card, { timeout: 5_000 }).then(async (one) => (await one.innerText()).replace(/\s+/g, ' '), () => '');
  const saved = async (press) => {
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 10_000 }), press()]);
    return [file.suggestedFilename(), readFileSync(await file.path(), 'utf8')].join(': ');
  };
  const away = async () => {
    await page.click(`${card} button:has-text("Not now"), ${card} button:has-text("Close")`);
    await page.waitForTimeout(2_100);
  };
  await inside.locator('#export').click();
  const asks = await words();
  await page.waitForTimeout(400);
  const before = downloads;
  const at = await page.evaluate(() => document.activeElement?.className ?? '');
  if (shots) await page.screenshot({ path: `${shots}/keeps-offer.png` });
  const file = await saved(() => page.keyboard.press('Alt+e'));
  said(/^Counter offers a file export\.json: a JSON file, 11 bytes/.test(asks) && before === 0 && /prototype-saves/.test(at) && file === 'export.json: {"count":3}', `a download it makes is asked of the person by a plain name, the keyboard on the card and not on Save, and Alt+E makes the file (${JSON.stringify({ asks, before, at, file })})`);

  await inside.locator('#worse').click();
  const worse = await words();
  await away();
  await inside.locator('#large').click();
  const large = await words();
  await away();
  await inside.locator('#link').click();
  const notes = await words();
  // Pressed as soon as the card shows, which holds the keyboard from then (argofab-120), and seen put away before the next.
  await page.keyboard.press('Alt+Shift+e');
  const put = await page.waitForSelector(card, { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
  await inside.locator('#export').click();
  await page.waitForTimeout(500);
  const soon = await page.locator(card).count();
  await page.waitForTimeout(1_800);
  said(/count\.html.*not a kind/.test(worse) && /large\.png.*21 MB.*at most 20 MB/.test(large) && /notes\.txt: a text file, 11 bytes/.test(notes) && put && soon === 0 && downloads === 1, `a page is no kind to save, too much is refused, a link's own file is asked of, Alt+Shift+E as it shows puts it away, and after Not now nothing is offered for a while (${JSON.stringify({ worse, large, notes, put, soon, downloads })})`);

  // One stands at a time, as it was made: what comes after it is not taken, nor what the page does to its bytes since.
  await inside.locator('#twice').click();
  await page.waitForTimeout(700);
  const one = await words();
  const first = await saved(() => page.click(`${card} button:has-text("Save")`));
  await inside.locator('#post').click();
  const plainly = await words();
  const kept = await saved(() => page.click(`${card} button:has-text("Save")`));
  await page.evaluate(() => Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => document.body }));
  await inside.locator('#export').click();
  await page.waitForTimeout(600);
  const full = await page.locator(card).count();
  await page.evaluate(() => {
    delete document.fullscreenElement;
    const other = document.createElement('iframe');
    other.sandbox = 'allow-scripts';
    other.srcdoc = `<script>parent.postMessage({type:'argofab:save',name:'x.json',bytes:new ArrayBuffer(3)},'*')<${'/'}script>`;
    document.body.append(other);
    window.postMessage({ type: 'argofab:save', name: 'x.json', bytes: new ArrayBuffer(3) }, '*');
  });
  await page.waitForTimeout(600);
  const others = await page.locator(card).count();
  said(/first\.json/.test(one) && first === 'first.json: first' && /kept-kernel\.txt: a text file/.test(plainly) && kept === 'kept-kernel.txt: as offered' && full === 0 && others === 0, `an offer stands as it was made and alone, its name with one ending as it is shown; none is taken in full screen or from another frame (${JSON.stringify({ one, first, kept, full, others })})`);
}

// The smallest module that answers 42.
const WASM = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 127, 3, 2, 1, 0, 7, 5, 1, 1, 102, 0, 0, 10, 6, 1, 4, 0, 65, 42, 11];
const ENGINE = `<!doctype html><html><head><title>Engine</title></head><body><p id="engine"></p><script>
  (async () => {
    const said = {};
    const tried = async (work) => { try { return await work(); } catch (error) { return error.name; } };
    said.wasm = await tried(async () => (await WebAssembly.instantiate(new Uint8Array(${JSON.stringify(WASM)}))).instance.exports.f());
    said.eval = await tried(() => eval('1'));
    said.made = await tried(() => new Function('return 1')());
    const start = () => new Worker(URL.createObjectURL(new Blob(['postMessage(self.origin)'])));
    const answers = (one) => new Promise((done) => { one.onmessage = (event) => done(event.data); one.onerror = () => done('refused'); });
    const four = [];
    said.workers = [];
    for (let n = 0; n < 4; n++) said.workers.push(await tried(() => { const one = start(); four.push(one); return answers(one); }));
    said.fifth = await tried(() => answers(start()));
    if (four[0]) { four[0].terminate(); four[0].terminate(); }
    said.after = await tried(() => answers(start()));
    said.sixth = await tried(() => answers(start()));
    const memory = await tried(() => new WebAssembly.Memory({ initial: 8000 }));
    said.own = memory instanceof WebAssembly.Memory;
    said.more = await tried(() => memory.grow(8000));
    said.over = [await tried(() => memory.grow(400)), await tried(() => String(new WebAssembly.Memory({ initial: 400 })))];
    document.getElementById('engine').textContent = JSON.stringify(said);
  })();
</script></body></html>`;

/** Its own engine in the prototype on show, held to what it may; and in no other frame that shows it. */
async function runsItsEngine({ page, inside, agent, said, id, version }) {
  await agent('prototype', { html: ENGINE });
  const shown = JSON.parse(await inside.locator('#engine:not(:empty)').textContent({ timeout: 20_000 }));
  const want = { wasm: 42, eval: 'EvalError', made: 'EvalError', workers: ['null', 'null', 'null', 'null'], fifth: 'QuotaExceededError', after: 'null', sixth: 'QuotaExceededError', own: true, more: 8000, over: ['RangeError', 'RangeError'] };
  said(JSON.stringify(shown) === JSON.stringify(want), `the prototype on show runs WebAssembly and four workers at once, with 1 GB of memory in all, and no eval (${JSON.stringify(shown)})`);
  const copies = [];
  for (const how of ['tour', 'press']) {
    await page.evaluate(([how, id, version]) => {
      const one = Object.assign(document.createElement('iframe'), { name: `copy-${how}`, src: `/prototype/${id}/${version}?${how}=1&by=${encodeURIComponent(localStorage.getItem('page-frames'))}` });
      one.setAttribute('sandbox', 'allow-scripts');
      document.body.append(one);
    }, [how, id, version]);
    const words = await page.frameLocator(`iframe[name="copy-${how}"]`).locator('#engine:not(:empty)').textContent({ timeout: 20_000 }).catch((error) => String(error.message));
    copies.push(words);
  }
  said(copies.every((one) => /"wasm":"CompileError"/.test(one) && /"workers":\["(refused|SecurityError)"/.test(one)), `a copy of it, the tour's or the one pressed unseen, runs neither (${copies.join(' ')})`);
}

const WHOLE = PROTOTYPE(9).replace('</body>', '<button id="whole">Whole screen</button><button id="export">Export</button><script>document.getElementById("whole").onclick = () => document.documentElement.requestFullscreen().then(() => document.getElementById("whole").textContent = "whole", (error) => document.getElementById("whole").textContent = error.name);document.getElementById("export").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["run"])); a.download = "run.txt"; a.click(); };</script></body>');

/** Each way known here that a press takes the keyboard, the last four by no function of ours. */
const TAKES = {
  Focus: "document.getElementById('name').focus()",
  Rename: "document.getElementById('name').select()",
  Ask: "document.getElementById('ask').showModal()",
  Mark: "getSelection().selectAllChildren(document.getElementById('page'))",
  Label: "document.getElementById('label').click()",
  Popover: "document.getElementById('over').showPopover()",
  Required: "document.forms[0].reportValidity()",
  Jump: "location.hash = '#name'",
};
const WRITES = `<!doctype html><html><head><title>Writes</title></head><body><textarea id="words"></textarea>
<form><label id="label">Name <input id="name" required></label></form><p id="page" contenteditable>A page to write in</p>
<dialog id="ask"><input><button id="shut">Close</button></dialog><div id="over" popover><input autofocus></div>
${Object.keys(TAKES).map((one) => `<button id="${one}">${one}</button>`).join('')}
<script>
  ${Object.entries(TAKES).map(([one, does]) => `document.getElementById('${one}').onclick = () => { ${does}; };`).join('\n  ')}
  document.getElementById('shut').onclick = () => document.getElementById('ask').close();
</script></body></html>`;

/**
 * The copy whose controls are pressed unseen takes the keyboard at every press, in each way known: whoever writes keeps
 * it (argofab-112). It waits while they are in the prototype, stops between two presses as they begin, goes on after, and
 * what takes the keyboard all the same gives it back and is written down.
 */
async function keyboardKept({ page, inside, agent, said, shots, version }) {
  const pressed = (at = version) => page.evaluate(async (at) => (await window.panelState()).session.state.pressed?.[at] ?? null, String(at));
  const copy = () => page.locator('.prototype-pressed').count();
  const there = async (ms, until) => {
    for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(100)) if (await until()) return true;
    return false;
  };
  // In the prototype, from the moment it is there: nothing is pressed for as long as the keyboard is in it.
  await agent('prototype', { html: WRITES });
  const field = inside.locator('#words');
  await field.waitFor({ timeout: 10_000 });
  await field.click();
  let typed = '';
  const type = async (times) => {
    for (let at = 0; at < times; at++) {
      await page.keyboard.type('abcdefghij', { delay: 30 });
      typed += 'abcdefghij';
    }
  };
  await type(20);
  await page.waitForTimeout(3_500);
  const waits = { copy: await copy(), pressed: await pressed(), all: (await field.inputValue()) === typed };
  said(waits.copy === 0 && !waits.pressed && waits.all, `while one writes in the prototype its copy is not even made, and every letter arrives (${JSON.stringify(waits)})`);

  // The copy asks before each press: how often it has.
  await page.evaluate(() => {
    window.asks = 0;
    addEventListener('message', (event) => event.data?.type === 'argofab:may' && window.asks++);
  });
  const did = () => page.evaluate(() => window.asks);
  // Out of it, it begins; back in it, it stops between two presses and goes on once one has left again.
  await page.focus('#seg-prototype');
  const began = await there(10_000, async () => (await copy()) === 1);
  await there(10_000, async () => (await did()) >= 3);
  await field.click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(300);
  const then = await did();
  await type(12);
  const during = await did();
  const all = (await field.inputValue()) === typed;
  await page.focus('#seg-prototype');
  const done = await there(25_000, async () => Boolean(await pressed()));
  const found = await pressed();
  said(began && then >= 3 && then < 10 && during === then && all && done && found.pressed >= 9 && !found.dead.length, `out of it the copy is pressed, it stops between two presses as one writes again, every letter there, and goes on to its end after (${JSON.stringify({ then, during, all, found })})`);

  // With words half written in the chat beside it, and quiet: every way there is taken, and the keyboard is where it was.
  await page.keyboard.press('Alt+c');
  const box = '.side-box .mg-composer-field';
  await page.waitForSelector(box);
  await page.fill(box, 'half a thought');
  await page.evaluate((box) => document.querySelector(box).setSelectionRange(4, 4), box);
  await agent('prototype', { html: WRITES });
  const ended = await there(35_000, async () => Boolean(await pressed(version + 1)));
  await page.keyboard.type(' of', { delay: 30 });
  const kept = await page.inputValue(box);
  const entry = await page.evaluate(async () => (await window.panelState()).session.entries.findLast((one) => one.kind === 'pressed'));
  if (shots) await page.screenshot({ path: `${shots}/keeps-chat.png` });
  said(ended && kept === 'half of a thought' && entry.pressed >= 9, `with words half written beside it, a copy that takes the keyboard in eight ways leaves it at its letter; what took it all the same is written down (${JSON.stringify({ ended, kept, pressed: entry?.pressed, took: entry?.took ?? [] })})`);
  await page.fill(box, '');
  await page.keyboard.press('Alt+c');
}

/** Run's window is an application: it has the keyboard, keeps its work, saves a file, goes full screen, and its page
 *  around has Start over. */
async function runsByItself({ page, inside, agent, post, unsigned, said, shots, url, id, version }) {
  await agent('prototype', { html: WHOLE });
  await inside.locator('#version:has-text("Version 9")').waitFor({ timeout: 10_000 });
  await inside.locator('#whole').click();
  await page.waitForTimeout(300);
  const panel = await inside.locator('#whole').textContent();
  const { folder } = await post('/api/run', { version });
  const secret = readFileSync(join(dirname(folder), 'keys', String(version)), 'utf8').trim();
  const run = await (await unsigned()).newPage();
  const errors = [];
  run.on('pageerror', (error) => errors.push(String(error)));
  await run.goto(`http://localhost:${new URL(url).port}/run/${id}/${version}/${secret}`);
  const own = run.frameLocator('iframe');
  await own.locator('#add').waitFor({ timeout: 10_000 });
  const keyboard = await run.evaluate(() => document.activeElement?.tagName);
  const start = await run.locator('footer button').count();
  await own.locator('#add').click();
  await own.locator('#add').click();
  await run.waitForSelector('footer button:has-text("Start over")', { timeout: 10_000 });
  await run.waitForTimeout(1_300);
  if (shots) await run.screenshot({ path: `${shots}/run-kept.png` });
  await run.reload();
  const again = await own.locator('#count:text-is("2")').waitFor({ timeout: 10_000 }).then(() => '2', () => own.locator('#count').textContent());
  await own.locator('#reset').click();
  const itself = await own.locator('#count:text-is("40")').waitFor({ timeout: 10_000 }).then(() => '40', () => own.locator('#count').textContent());
  said(keyboard === 'IFRAME' && start === 0 && again === '2' && itself === '40', `in Run's window the prototype has the keyboard and keeps its work, through a reload of the window's and its own (${JSON.stringify({ keyboard, start, again, itself })})`);

  await own.locator('#export').click();
  const asks = (await (await run.waitForSelector('.prototype-saves')).innerText()).replace(/\s+/g, ' ');
  if (shots) await run.screenshot({ path: `${shots}/run-offer.png` });
  const [file] = await Promise.all([run.waitForEvent('download', { timeout: 10_000 }), run.keyboard.press('Alt+e')]);
  const saved = `${file.suggestedFilename()}: ${readFileSync(await file.path(), 'utf8')}`;
  await own.locator('#whole').click();
  await own.locator('#whole:not(:text-is("Whole screen"))').waitFor({ timeout: 5_000 });
  const whole = await own.locator('#whole').textContent();
  await run.evaluate(() => document.exitFullscreen().catch(() => undefined));
  said(/^Counter offers a file run\.txt: a text file, 3 bytes/.test(asks) && saved === 'run.txt: run' && whole === 'whole' && panel === 'TypeError', `it saves a file at the person's press and may fill the screen, which the one in the panel may not (${JSON.stringify({ asks, saved, whole, panel })})`);

  await run.click('footer button:has-text("Start over")');
  const asked = (await run.locator('footer').innerText()).replace(/\s+/g, ' ');
  await run.click('footer button:has-text("Start over")');
  const over = await own.locator('#count:text-is("0")').waitFor({ timeout: 10_000 }).then(() => '0', () => own.locator('#count').textContent());
  await run.waitForTimeout(600);
  const left = await run.locator('footer').innerText();
  // The page inside has neither the window's secret nor a way to write by its address.
  const told = await run.frames()[1].evaluate(async () => [location.href, document.referrer, await fetch(location.href.replace(/[^/]+\/page$/, 'kept'), { method: 'POST', body: '[]' }).then((answer) => answer.status, (error) => error.name)]);
  said(/Take away what you made in it\?/.test(asked) && over === '0' && !/Start over/.test(left) && !told.join(' ').includes(secret) && told[2] === 'TypeError' && !errors.length, `Start over stands around it, asked once more, and the page inside is told no secret and can write nothing itself (${JSON.stringify({ asked, over, left, told: told.slice(1), errors })})`);
}

export async function prototypeKeeps({ said, shots }) {
  const { url, browser, unsigned, post, end, fetch } = await rig();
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

    // The page writes and opens itself again in the same breath: what it wrote last is what it opens with. The server
    // refuses the page that opens itself, and what it said as it went is heard with no sender about half the time
    // (argofab-122): so three times, each after a change of its own.
    const itself = [];
    for (let n = 0; n < 3; n++) {
      if (n) await inside.locator('#add').click();
      await inside.locator('#reset').click();
      itself.push(await count('40'));
    }
    said(itself.every((one) => one === '40'), `a prototype that opens itself again finds what it wrote last (${itself})`);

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

    // Another window of the same browser signs in, and the agent says something: the page goes on where it was.
    await inside.locator('#count').evaluate(() => void (window.open_since = true));
    const second = await context.newPage();
    await second.close();
    await agent('say', { text: 'Noted.' });
    await page.waitForTimeout(1_000);
    const same = await inside.locator('#count').evaluate(() => window.open_since === true);
    said(same, 'another window of the browser signing in does not begin the prototype again');

    // Asked for in the moment that window's sign-in changes, the server refuses the frame: it is drawn again, never left so.
    let refused = 0;
    await page.route(/\/prototype\/.*open=1/, (route) => (refused++ ? route.continue() : route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"This browser is not signed in to the panel."}' })));
    await page.reload();
    await show();
    const mended = await count('40');
    await page.unroute(/\/prototype\/.*open=1/);
    said(refused >= 2 && mended === '40', `a frame the server refuses is drawn again, and shows the prototype (${refused}, ${mended})`);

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
    await offersFiles({ page, inside, agent, said, shots });
    await runsItsEngine({ page, inside, agent, said, id: session.id, version: 5 });
    await runsByItself({ page, inside, agent, post, unsigned, said, shots, url, id: session.id, version: 6 });
    await keyboardKept({ page, inside, agent, said, shots, version: 7 });
    const own = errors.filter((one) => !/old work/.test(one));
    said(!own.length, `no error on the page (${own.join(' | ')})`);
  } finally {
    await end();
  }
}
