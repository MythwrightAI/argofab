// No white flash as Prototype opens (argofab-50), called by browser.mjs once there is a spec and a prototype: on a page of
// its own, with the stand-in's prototype served dark, every frame the browser draws is read as Design and Prototype are
// switched, and while a new frame is still loading; none is near white over the prototype's box. As a control, the white
// ground the frame had is put back, and the switch then shows it. A prototype that gives itself no ground still gets the
// browser's white, so dark words on it are read.

/** What the served prototype says, with its grounds made dark, or with none at all. */
const DARK = 'body, main, main div, aside, button, select { background: #14181f !important; color: #ccd !important; }';
const BARE = 'html, body, main, main div, aside { background: none !important; }';

export async function noFlash({ browser, url, said }) {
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
  let late = 0;
  await page.route('**/prototype/*/*', async (route) => {
    const answer = await route.fetch();
    if (late) await new Promise((done) => setTimeout(done, late));
    await route.fulfill({ response: answer, body: (await answer.text()).replace('</style>', `${style}</style>`) }).catch(() => undefined);
  });
  /** How much of the prototype's box is near white in each frame drawn while `act` is done and for a while after, in %. */
  const watched = async (act, ms = 700) => {
    await page.waitForTimeout(300);
    drawn.length = 0;
    await act();
    await page.waitForTimeout(ms);
    const frames = drawn.splice(0);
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
    await page.goto(address);
    await page.waitForSelector('.session-head .segment');
    await page.click('#seg-spec');
    await page.waitForSelector('#seg-spec[aria-selected="true"]');
  };
  const toPrototype = () => page.click('#seg-prototype');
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

    // A frame still loading: out of sight on the panel's ground, then shown as its page has loaded.
    late = 1200;
    await open();
    const coming = await watched(toPrototype, 100);
    const before = await page.evaluate(() => getComputedStyle(document.querySelector('.prototype-frame')).visibility);
    const arriving = await watched(() => page.waitForFunction(() => getComputedStyle(document.querySelector('.prototype-frame')).visibility === 'visible', null, { timeout: 10_000 }));
    said(before === 'hidden' && [...coming, ...arriving].every((share) => share < 2), `a prototype still loading is kept out of sight, and shown once it has loaded, with no white frame (${before}; ${[...coming, ...arriving].join(' ')})`);

    late = 0;
    style = BARE;
    await open();
    await toPrototype();
    const bare = (await watched(() => page.mouse.move(700, 600), 500)).at(-1) ?? (await watched(() => page.mouse.move(720, 620), 1500)).at(-1);
    said(bare > 50, `a prototype with no ground of its own still has the browser's white under it (${bare}%)`);
  } finally {
    await context.close();
  }
}
