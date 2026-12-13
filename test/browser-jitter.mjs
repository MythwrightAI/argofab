// Whether a bubble beside content that comes in jitters (the owner, 2026-12-12): every bubble that comes within 120 px of
// the room kept round the content as it changes is followed by its id through moon glass's probe, its centre sampled
// each frame, and the times either axis turns back by more than 2 px counted; the worst is said.

/**
 * Follows every live bubble beside the content for `ms` from now, and counts on each axis its turns back by more than 2 px (a move one
 * way, then back the other by more than 2 px from the furthest point). Gives the worst, which bubble it was, and how
 * many bubbles were followed. `start` is run once the following has begun (the answer sent).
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
        const step = () => {
          for (const one of window.__bubbles?.probe?.()?.bubbles ?? []) {
            if (one.state !== 'live') continue;
            if (!paths.has(one.id)) paths.set(one.id, []);
            paths.get(one.id).push({ t: performance.now(), x: one.x, y: one.y, room: one.room });
          }
          // As long as 1.5 s at 60 frames a second would give, in frames as well as time: a busy machine draws fewer.
          frames += 1;
          if ((performance.now() < until || frames < (ms / 1000) * 60) && performance.now() < until + 4 * ms) return requestAnimationFrame(step);
          // Those beside the content at some moment (their disc within 120 px of the room kept round it): one far off
          // meanders as it always does, and is not what is asked of.
          const all = [...paths].filter(([, path]) => path.length > 10 && path.some((one) => one.room < NEAR)).map(([id, path]) => ({ id, samples: path.length, x: turns(path.map((one) => one.x)), y: turns(path.map((one) => one.y)), path: path.map((one) => `${Math.round(one.x)},${Math.round(one.y)},${Math.round(one.room)}`).join(' ') }));
          const worst = all.sort((a, b) => Math.max(b.x, b.y) - Math.max(a.x, a.y))[0] ?? null;
          // Where one turned back, its raw trace (each frame's time, x and y unrounded, and the room kept), for whoever looks.
          if (worst && (worst.x > 1 || worst.y > 1)) worst.trace = paths.get(worst.id).map((one) => [Math.round(one.t * 10) / 10, Math.round(one.x * 1000) / 1000, Math.round(one.y * 1000) / 1000, Math.round(one.room * 100) / 100]);
          done({ followed: all.length, worst });
        };
        requestAnimationFrame(step);
      }),
    ms,
  );
  await start();
  return following;
}
