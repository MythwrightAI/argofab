// The views' pill stands at the window's middle and holds still (argofab-52, decision 0042), called by browser.mjs once
// every view is there: in each view, in both layouts, at three widths, in a browser and under the window's own buttons,
// its middle is the window's within a pixel and its box the same from one view to the next; a version mark that makes it
// wider leaves its middle where it was; and it covers nothing of the column beside it, down to the narrowest window the
// column stands in.

import { settled } from './rig.mjs';
import { windowSays } from './browser-window.mjs';

const SIZES = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  // Just wide enough for the golden layout's column to stand beside the stage (golden.ts's goldenFoldBelow).
  [980, 800],
];

/** The pill's box, and what of the column beside it (its words, its lines) the pill covers. */
const seen = (page) =>
  page.evaluate(() => {
    const pill = document.querySelector('.session-head .segments').getBoundingClientRect();
    const under = [...document.querySelectorAll('.pane:not([hidden]) .with-rail > .steprail :is(.column-name, .column-item, .mg-outline-line)')]
      .map((one) => ({ what: one.textContent.trim().slice(0, 30), box: one.getBoundingClientRect() }))
      .filter(({ box }) => box.width && box.left < pill.right && box.right > pill.left && box.top < pill.bottom && box.bottom > pill.top)
      .map(({ what }) => what);
    return { off: pill.left + pill.width / 2 - innerWidth / 2, left: pill.left, width: pill.width, under };
  });

export async function pillHeld({ browser, url, said }) {
  for (const layout of ['usual', 'golden']) {
    for (const framed of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      try {
        await page.evaluate(() => localStorage.setItem('panel.background', 'none'));
        if (framed) await page.addInitScript(windowSays);
        await page.goto(`${url}/?layout=${layout}`);
        await page.waitForSelector('.session-head .segment');
        if (framed) await page.evaluate(() => window.dispatchEvent(new CustomEvent('moonglass-desktop', { detail: { frame: 'page', maximized: false, fullscreen: false, focused: true, safe: { top: 0, left: 0, right: 0 } } })));
        const views = await page.evaluate(() => [...document.querySelectorAll('.session-head .segment:not(.is-dim)')].map((one) => one.id));
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          const boxes = [];
          for (const id of views) {
            await page.click(`#${id}`);
            await page.waitForSelector(`#${id}[aria-selected="true"]`);
            await settled(page);
            boxes.push({ view: id.replace('seg-', ''), ...(await seen(page)) });
          }
          // No segment carries a version (argofab-57); a mark made wider for the asking (the plan's count of cards
          // grows) leaves the pill's middle where it was.
          const marked = await page.evaluate(() => {
            const versions = [...document.querySelectorAll('#seg-spec .segment-badge, #seg-prototype .segment-badge')].length;
            const segment = document.querySelector('#seg-prototype');
            const before = document.querySelector('.session-head .segments').getBoundingClientRect().width;
            const badge = Object.assign(document.createElement('span'), { className: 'segment-badge', textContent: '128' });
            segment.append(badge);
            const pill = document.querySelector('.session-head .segments').getBoundingClientRect();
            badge.remove();
            return { versions, wider: pill.width - before, off: pill.left + pill.width / 2 - innerWidth / 2 };
          });
          const still = boxes.every((one) => Math.abs(one.left - boxes[0].left) < 0.5 && Math.abs(one.width - boxes[0].width) < 0.5);
          said(
            views.length >= 5 && still && boxes.every((one) => Math.abs(one.off) <= 1 && !one.under.length) && marked.versions === 0 && marked.wider > 3 && Math.abs(marked.off) <= 1,
            `${layout}${framed ? ', in the window' : ''}, ${width}×${height}: the pill at the window's middle in ${views.length} views, held still, clear of the column (${JSON.stringify(boxes.map((one) => [one.view, Math.round(one.off * 10) / 10, Math.round(one.left), ...one.under]))}, and ${JSON.stringify(marked)} with a longer mark)`,
          );
        }
      } finally {
        await page.close();
      }
    }
  }
}
