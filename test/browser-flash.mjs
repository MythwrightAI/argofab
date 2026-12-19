// No white flash as Prototype opens (argofab-50), on a server of its own, so that it may be played again by itself
// (argofab-134): with a prototype served dark, every frame the browser draws is read as Design and Prototype are switched,
// and while a new frame is still loading; none is near white over the prototype's box. As a control, the white ground the
// frame had is put back, and the switch then shows it. A prototype that gives itself no ground still gets the browser's
// white, so dark words on it are read.
//
// Each step waits for what it names and for no fixed time: a prototype still loading is one whose page was asked for and is
// held back here until it was read to be out of sight, however slow the machine is.

import { rig } from './rig.mjs';

const PROTOTYPE = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tile Forge</title><style>body { margin: 0; font: 16px sans-serif; } main { display: flex; gap: 12px; padding: 12px; }</style></head><body><main><aside><button>Stone</button> <button>Grass</button></aside><div>The level, drawn in tiles</div></main></body></html>';

/** What the served prototype says, with its grounds made dark, or with none at all. */
const DARK = 'body, main, main div, aside, button, select { background: #14181f !important; color: #ccd !important; }';
const BARE = 'html, body, main, main div, aside { background: none !important; }';

export async function noFlash({ said }) {
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A level editor' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
    };
    await agent('wait?timeout=0');
    await agent('spec', { text: '# Tile Forge\n\n## What it is\n\nA level editor.' });
    await agent('prototype', { html: PROTOTYPE });
    await switched({ browser, url, said });
  } finally {
    await end();
  }
}

async function switched({ browser, url, said }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const reader = await context.newPage();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const drawn = [];
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    drawn.push(data);
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
  });
  let style = DARK;
  /** The prototype's page held back until it is let go; and whether the one on show (`open=1`) was asked for. */
  let held = null;
  let asked = false;
  await page.route('**/prototype/*/*', async (route) => {
    const answer = await route.fetch();
    if (/[?&]open=1/.test(route.request().url())) asked = true;
    if (held) await held.gone;
    await route.fulfill({ response: answer, body: (await answer.text()).replace('</style>', `${style}</style>`) }).catch(() => undefined);
  });
  /**
   * How much of the prototype's box is near white in each frame drawn while `act` is done and for a while after, in %: the
   * page has drawn what came of it, and at least one frame of that was handed over here, however late on a busy machine.
   */
  const watched = async (act, ms = 700) => {
    await page.waitForTimeout(300);
    drawn.length = 0;
    await act();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.waitForTimeout(ms);
    for (const last = Date.now() + 10_000; !drawn.length && Date.now() < last; ) await page.waitForTimeout(50);
    return whiteOf(drawn.splice(0));
  };
  const whiteOf = async (frames) => {
    const box = await page.locator('#pane-prototype .prototype-frame').boundingBox();
    return reader.evaluate(
      async ({ frames, box }) => {
        const shares = [];
        for (const data of frames) {
          const image = new Image();
          image.src = `data:image/png;base64,${data}`;
          await image.decode();
          const k = image.width / 1440;
          const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
          const draw = canvas.getContext('2d');
          draw.drawImage(image, 0, 0);
          const seen = draw.getImageData(box.x * k, box.y * k, box.width * k, box.height * k).data;
          let white = 0;
          let all = 0;
          for (let at = 0; at < seen.length; at += 4 * 29) {
            all += 1;
            if (Math.min(seen[at], seen[at + 1], seen[at + 2]) >= 239) white += 1;
          }
          shares.push(Math.round((1000 * white) / all) / 10);
        }
        return shares;
      },
      { frames, box },
    );
  };
  const open = async (address = url) => {
    // Not waited for whole: a prototype held back is part of the page.
    await page.goto(address, { waitUntil: 'commit' });
    await page.waitForSelector('.session-head .segment');
    await page.click('#seg-spec');
    await page.waitForSelector('#seg-spec[aria-selected="true"]');
  };
  const toPrototype = async () => {
    await page.click('#seg-prototype');
    await page.waitForSelector('#seg-prototype[aria-selected="true"]');
  };
  const seen = () => page.evaluate(() => getComputedStyle(document.querySelector('.prototype-frame')).visibility);
  const arrived = () => page.waitForFunction(() => getComputedStyle(document.querySelector('.prototype-frame')).visibility === 'visible', null, { timeout: 20_000 });
  try {
    await page.evaluate(() => localStorage.setItem('panel.background', 'none'));
    await open();
    await page.bringToFront();
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
    const switches = [];
    for (let nth = 0; nth < 3; nth += 1) {
      switches.push(await watched(toPrototype));
      await page.click('#seg-spec');
    }
    said(switches.every((one) => one.length > 0 && one.every((share) => share < 2)), `switching from Design to Prototype draws no white frame (near white, % of its box: ${switches.map((one) => one.join(' ')).join(' | ')})`);

    await page.evaluate(() => (document.querySelector('.prototype-frame').style.background = '#fff'));
    const control = await watched(toPrototype);
    said(control.some((share) => share > 50), `with the frame's ground white, as it was, the same switch shows it, so the check sees it (${control.join(' ')})`);

    // A frame still loading: asked for and held back, it is out of sight on the panel's ground; let go, it is shown as
    // its page has loaded.
    let letGo;
    held = { gone: new Promise((done) => (letGo = done)) };
    asked = false;
    await open();
    const coming = await watched(toPrototype, 100);
    for (const last = Date.now() + 20_000; !asked && Date.now() < last; ) await page.waitForTimeout(50);
    const before = asked ? await seen() : 'never asked for';
    held = null;
    const arriving = await watched(async () => {
      letGo();
      await arrived();
    });
    said(before === 'hidden' && arriving.length > 0 && [...coming, ...arriving].every((share) => share < 2), `a prototype still loading is kept out of sight, and shown once it has loaded, with no white frame (${before}; ${[...coming, ...arriving].join(' ')})`);

    style = BARE;
    await open();
    await toPrototype();
    await arrived();
    const [bare] = await whiteOf([(await page.screenshot()).toString('base64')]);
    said(bare > 50, `a prototype with no ground of its own still has the browser's white under it (${bare}%)`);
  } finally {
    await context.close();
  }
}
