// Whether a bubble beside content that comes in jitters (the owner, 2026-12-12), on a server of its own, so that it may be
// played again by itself (argofab-134): an answer is sent, and the question after it comes in beside the bubbles. Every
// bubble that comes within 120 px of the room kept round the content is followed by its id through moon glass's probe, its
// centre sampled each frame, and the times either axis turns back by more than 2 px counted; the worst is said. What was
// there leaves and what comes in arrives, so the room itself moves away from a bubble and back once or twice: it is right
// to turn then, and the turns are counted between those moments. A room that comes and goes more than that is a jitter.
//
// The following goes on until the question it names is there, and from then until enough is seen: 1.5 s of the bubbles' own
// time and 45 frames. A busy machine draws fewer frames, and moon glass moves the bubbles on by at most 0.1 s in each, so
// they are judged over every 1.5 s of their own time, however long that takes: as strict there as on a quiet one.

import { loadavg } from 'node:os';
import { rig, settled } from './rig.mjs';

/** How near the room kept round the content a bubble has to come to be judged, in px; one far off meanders as it does. */
const NEAR = 120;
/** The stretch of the bubbles' own time judged, in seconds, and the fewest frames after the question came. */
export const STRETCH = 1.5;
export const FRAMES = 45;
/** The longest it is followed, in seconds of the clock. */
const LONGEST = 40;

/** How often the values turn back by more than 2 px: a move one way, then back by more than that from its furthest point. */
export function turns(values) {
  let turned = 0;
  let way = 0;
  let far = values[0];
  for (const value of values) {
    if (way === 0) {
      if (Math.abs(value - values[0]) > 2) {
        way = value > values[0] ? 1 : -1;
        far = value;
      }
    } else if ((way > 0 && value > far) || (way < 0 && value < far)) far = value;
    else if (Math.abs(value - far) > 2) {
      turned += 1;
      way = -way;
      far = value;
    }
  }
  return turned;
}

const jumps = (one, at, path) => at > 0 && Math.abs(one.room - path[at - 1].room) > 20;

/** The most of what `count` counts in any stretch of `STRETCH` seconds of the bubbles' own time along a path. */
function most(path, count) {
  let worst = 0;
  let to = 0;
  for (let from = 0; from < path.length; from += 1) {
    while (to < path.length && path[to].t - path[from].t <= STRETCH) to += 1;
    worst = Math.max(worst, count(path.slice(from, to)));
    if (to === path.length) break;
  }
  return worst;
}

/** The most turns on one axis in any stretch, between two moments the room moved by more than 20 px. */
function turned(path, axis) {
  const parts = [[]];
  path.forEach((one, at) => {
    if (jumps(one, at, path)) parts.push([]);
    parts.at(-1).push(one);
  });
  return Math.max(...parts.map((part) => most(part, (some) => turns(some.map((one) => one[axis])))));
}

/**
 * Of the bubbles followed ([id, its samples]), those beside the content at some moment, and the worst of them: its turns on
 * each axis and how often the room moved, each the most in any stretch; with its trace where it is more than is right.
 */
export function judged(paths) {
  const all = paths
    .filter(([, path]) => path.length > 10 && path.some((one) => one.room < NEAR))
    .map(([id, path]) => ({ id, samples: path.length, x: turned(path, 'x'), y: turned(path, 'y'), moved: most(path, (some) => some.filter(jumps).length) }));
  const worst = all.sort((a, b) => Math.max(b.x, b.y, b.moved - 3) - Math.max(a.x, a.y, a.moved - 3))[0] ?? null;
  const still = Boolean(worst && worst.x <= 1 && worst.y <= 1 && worst.moved <= 4);
  if (worst && !still) worst.trace = paths.find(([id]) => id === worst.id)[1].map((one) => [one.t, one.x, one.y, one.room].map((value) => Math.round(value * 100) / 100));
  return { followed: all.length, worst, still };
}

/**
 * Follows every live bubble from now: `start` is run once the following has begun (the answer sent), and it ends once what
 * `selector` names is there and enough was seen after it, or at `LONGEST`. Gives the paths, how many frames were drawn
 * after it came, how long it took to come in seconds of the clock, null where it never did, and the machine's load.
 */
async function follow(page, selector, start) {
  const following = page.evaluate(
    ({ selector, STRETCH, FRAMES, LONGEST }) =>
      new Promise((done) => {
        const paths = new Map();
        const began = performance.now();
        let came = null;
        let frames = 0;
        const step = () => {
          const seen = window.__bubbles?.probe?.() ?? null;
          for (const one of seen?.bubbles ?? []) {
            if (one.state !== 'live') continue;
            if (!paths.has(one.id)) paths.set(one.id, []);
            paths.get(one.id).push({ t: seen.time, x: one.x, y: one.y, room: one.room });
          }
          if (came) frames += 1;
          else if (document.querySelector(selector)) came = { t: seen?.time ?? 0, after: (performance.now() - began) / 1000 };
          const enough = came && frames >= FRAMES && (seen?.time ?? 0) - came.t >= STRETCH;
          if (!enough && performance.now() - began < LONGEST * 1000) return requestAnimationFrame(step);
          done({ paths: [...paths], frames, came: came && Math.round(came.after * 10) / 10 });
        };
        requestAnimationFrame(step);
      }),
    { selector, STRETCH, FRAMES, LONGEST },
  );
  await start();
  return { ...(await following), load: loadavg()[0].toFixed(1) };
}

export async function bubblesGoRound({ said }) {
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A level editor for a 2D platformer' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    await agent('wait?timeout=0');
    await agent('ask', { question: 'Who will use it?', options: ['Just me', 'My team', 'Players', 'Anyone', 'Not sure yet'] });
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(url);
    const shown = '.pane:not([hidden])';
    await page.waitForSelector(`${shown} .card button.option`);
    await page.click(`${shown} .card button.option >> nth=0`);
    await settled(page);
    // The bubbles there, and what was pressed settled, in their own time: only what the answer brings is followed.
    const live = () => page.evaluate(() => { const seen = window.__bubbles?.probe?.(); return { time: seen?.time ?? 0, live: (seen?.bubbles ?? []).filter((one) => one.state === 'live').length }; });
    const from = (await live()).time;
    for (const last = Date.now() + 30_000; Date.now() < last; await page.waitForTimeout(100)) {
      const now = await live();
      if (now.live > 5 && now.time - from >= STRETCH) break;
    }
    // The owner's case: the answer brings the next question in beside a bubble, which goes round it. The agent hears the
    // answer, is at work for half a second, and asks.
    const asks = agent('wait?timeout=30').then(() => page.waitForTimeout(500)).then(() => agent('ask', { question: 'Which of these must the first version do?', options: ['Draw tiles', 'Undo', 'Save a level', 'Play it at once', 'Share it', 'Music'], multi: true }));
    const { paths, frames, came, load } = await follow(page, `${shown} .card[aria-labelledby="q-q2"]`, () => page.click(`${shown} .card .mg-composer-send`));
    await asks;
    const { followed, worst, still } = judged(paths);
    const judge = came !== null && frames >= FRAMES && followed > 3;
    said(judge && still, judge
      ? `the bubbles go round the question that comes in without jitter: it came ${came} s after the answer, and over ${frames} frames from then on no bubble's axis turned back by more than 2 px more than once in any ${STRETCH} s of its own time (${followed} followed, load ${load}; the worst ${JSON.stringify(worst)})`
      : `the bubbles go round the question that comes in: ${came === null ? `it did not come in ${LONGEST} s` : `too little to judge in ${LONGEST} s`}: ${frames} frames after it came, ${followed} bubbles beside it (load ${load})`);
  } finally {
    await end();
  }
}
