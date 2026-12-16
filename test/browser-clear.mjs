// The bubbles behind the page flow round its content and never cross it: each live disc is read against the room kept
// round the places it was given, as moon glass's own probe measures it, twelve times in three seconds. Where one is inside,
// the line says which bubble, how long, whether it moved, and between which things of the page it stands, so that nobody
// takes it for chance: one was seen once at a load of 50, and had no way out of a gap narrower than itself.

import { loadavg } from 'node:os';

/** What is there now: the places, the passers, and each live disc inside the room kept, with the two things nearest it. */
const read = () => {
  const seen = window.__bubbles?.probe?.() ?? null;
  if (!seen) return null;
  const far = (one, box) => Math.hypot(Math.max(box.x - one.x, 0, one.x - box.x - box.width), Math.max(box.y - one.y, 0, one.y - box.y - box.height));
  const same = (box, at) => ['x', 'y', 'width', 'height'].every((key) => Math.abs(box[key] - at[key]) < 1.5);
  // What stands at a place now, by its class; the innermost, which is what is read.
  const called = (box) => {
    const there = [...document.querySelectorAll('body *')].filter((one) => same(box, one.getBoundingClientRect())).at(-1);
    return there ? `.${String(there.className?.baseVal ?? there.className).trim().split(/\s+/)[0] || there.tagName.toLowerCase()}` : 'what is there no more';
  };
  const live = seen.bubbles.filter((one) => one.state === 'live');
  const inside = live.filter((one) => !one.passer && one.room <= -1).map((one) => {
    const near = seen.clear.map((box) => ({ box, px: far(one, box) })).sort((a, b) => a.px - b.px).slice(0, 2);
    return { id: one.id, x: one.x, y: one.y, radius: one.radius, room: one.room, near: near.map(({ box, px }) => `${Math.round(px)} px from ${called(box)}`) };
  });
  return { time: seen.time, places: seen.clear.length, passers: live.filter((one) => one.passer).length, worst: Math.min(Infinity, ...live.filter((one) => !one.passer).map((one) => one.room)), inside };
};

/** Says whether the bubbles keep clear of what `where` shows, and of one that does not, what it was seen to do. */
export async function discsClear({ page, said, where }) {
  // Once the page stands still: what was there as the content moved has had its moment to flow out. A passer (now and
  // then one drifts behind the content, by design) is left out, and there is at most one at a time.
  await page.waitForTimeout(2_000);
  const seen = [];
  for (let i = 0; i < 12; i += 1) {
    const now = await page.evaluate(read);
    if (now) seen.push(now);
    await page.waitForTimeout(250);
  }
  const places = seen.at(-1)?.places ?? 0;
  const worst = Math.min(Infinity, ...seen.map((one) => one.worst));
  const passers = Math.max(0, ...seen.map((one) => one.passers));
  const discs = new Map();
  for (const one of seen) for (const disc of one.inside) discs.set(disc.id, [...(discs.get(disc.id) ?? []), disc]);
  const tell = [...discs.values()].sort((a, b) => Math.min(...a.map((one) => one.room)) - Math.min(...b.map((one) => one.room))).slice(0, 3).map((path) => {
    const last = path.at(-1);
    const moved = Math.hypot(last.x - path[0].x, last.y - path[0].y);
    return `bubble ${last.id}, ${Math.round(last.radius)} px in radius at ${Math.round(last.x)},${Math.round(last.y)}, inside in ${path.length} of ${seen.length} looks and ${path.length > 1 && moved < 2 ? 'standing still' : `gone ${Math.round(moved)} px`}, ${last.near.join(' and ')}`;
  });
  const ran = seen.length ? Math.round((seen.at(-1).time - seen[0].time) * 10) / 10 : 0;
  said(places > 0 && worst > -1 && passers <= 1, `${where}: the bubbles flow round the content and never cross it, a passer aside (${places} places; the nearest disc ${Number.isFinite(worst) ? worst.toFixed(1) : 'none'} px from the room kept; at most ${passers} passer)${tell.length ? `: ${tell.join('; ')}; the scene went ${ran} s while it was looked at, load ${loadavg()[0].toFixed(0)}` : ''}`);
}
