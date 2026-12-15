// Whether a bubble beside content that comes in jitters (the owner, 2026-12-12): every bubble that comes within 120 px of
// the room kept round the content as it changes is followed by its id through moon glass's probe, its centre sampled
// each frame, and the times either axis turns back by more than 2 px counted; the worst is said. What was there leaves
// and what comes in arrives, so the room itself moves away from a bubble and back once or twice: it is right to turn
// then, and the turns are counted between those moments. A room that comes and goes more than that is itself a jitter.

import { loadavg } from 'node:os';

/**
 * Follows every live bubble beside the content for `ms` from now, and counts on each axis its turns back by more than 2 px (a move one
 * way, then back the other by more than 2 px from the furthest point). Gives the worst, which bubble it was, and how
 * many bubbles were followed; `moved`, how often the room moved by more than 20 px from one frame to the next. `start` is run once the following has begun (the answer sent).
 */
export async function bubbleTurns(page, ms, start) {
  const following = page.evaluate(
    (ms) =>
      new Promise((done) => {
        const paths = new Map();
        const NEAR = 120;
        const until = performance.now() + ms;
        let frames = 0;
        const turns = (values) => {
          let turned = 0;
          let way = 0;
          let far = values[0];
          for (const value of values) {
            if (way === 0) {
              if (Math.abs(value - values[0]) > 2) {
                way = value > values[0] ? 1 : -1;
                far = value;
              }
              continue;
            }
            if ((way > 0 && value > far) || (way < 0 && value < far)) far = value;
            else if (Math.abs(value - far) > 2) {
              turned += 1;
              way = -way;
              far = value;
            }
          }
          return turned;
        };
        /** The most turns between two moments the room moved, on one axis. */
        const between = (path, axis) => {
          const parts = [[]];
          path.forEach((one, at) => {
            if (at && Math.abs(one.room - path[at - 1].room) > 20) parts.push([]);
            parts.at(-1).push(one[axis]);
          });
          return Math.max(...parts.map(turns));
        };
        const moved = (path) => path.filter((one, at) => at && Math.abs(one.room - path[at - 1].room) > 20).length;
        const step = () => {
          for (const one of window.__bubbles?.probe?.()?.bubbles ?? []) {
            if (one.state !== 'live') continue;
            if (!paths.has(one.id)) paths.set(one.id, []);
            paths.get(one.id).push({ t: performance.now(), x: one.x, y: one.y, room: one.room });
          }
          frames += 1;
          if (performance.now() < until) return requestAnimationFrame(step);
          // Those beside the content at some moment (their disc within 120 px of the room kept round it): one far off
          // meanders as it always does, and is not what is asked of.
          const all = [...paths].filter(([, path]) => path.length > 10 && path.some((one) => one.room < NEAR)).map(([id, path]) => ({ id, samples: path.length, x: between(path, 'x'), y: between(path, 'y'), moved: moved(path), path: path.map((one) => `${Math.round(one.x)},${Math.round(one.y)},${Math.round(one.room)}`).join(' ') }));
          const worst = all.sort((a, b) => Math.max(b.x, b.y, b.moved - 3) - Math.max(a.x, a.y, a.moved - 3))[0] ?? null;
          // Where one turned back, its raw trace (each frame's time, x and y unrounded, and the room kept), for whoever looks.
          if (worst && (worst.x > 1 || worst.y > 1 || worst.moved > 4)) worst.trace = paths.get(worst.id).map((one) => [Math.round(one.t * 10) / 10, Math.round(one.x * 1000) / 1000, Math.round(one.y * 1000) / 1000, Math.round(one.room * 100) / 100]);
          done({ followed: all.length, worst, frames });
        };
        requestAnimationFrame(step);
      }),
    ms,
  );
  await start();
  // How loaded the machine was, said where the page drew too few frames to judge.
  return { ...(await following), load: loadavg()[0].toFixed(1) };
}
