// Boxes set in rows, read left to right and then down, with the links between them led through the room between the rows
// (argofab-89): for a chain too long for one line, which in layers would be drawn small across the middle of an empty
// view. Two beside each other are joined straight, both ways where both wait; every other link leaves by the foot or the
// top of its box, runs in a lane of its own between two rows, and passes a row it must cross beside its boxes, never
// under one. Pure, and it knows nothing of what the boxes are, as the rest of shared/frames.ts.

interface Size {
  width: number;
  height: number;
}

export interface RowLink {
  from: string;
  to: string;
  /** Not drawn at rest, so no room is made for it: it runs between the others. */
  spare: boolean;
}

export interface Rows extends Size {
  at: Map<string, { x: number; y: number }>;
  /** For each link, in the order given: its path, and where its words stand. */
  lines: { path: string; at: [number, number] }[];
}

const n = (value: number) => Math.round(value * 10) / 10;
/** The room what a line says takes, so that two in one lane never stand on each other. */
const WORDS = 100;

/** Between two boxes of one row. */
const gapOf = (words: boolean) => (words ? WORDS + 30 : 44);

/** Things in order cut into so many rows, the widest as narrow as it can be. */
export function cut(order: readonly string[], width: (id: string) => number, count: number, words: boolean): string[][] {
  const gap = gapOf(words);
  const wide = (from: number, to: number) => order.slice(from, to).reduce((sum, id) => sum + width(id) + gap, -gap);
  // best[r][i]: the narrowest the first i can be in r rows, and where the last of those begins.
  let best = order.map((_, at) => ({ width: wide(0, at + 1), cuts: [0] }));
  for (let row = 1; row < count; row += 1) {
    const was = best;
    best = order.map((_, at) => {
      let found = was[at]!;
      for (let from = row; from <= at; from += 1) {
        const before = was[from - 1]!;
        const here = Math.max(before.width, wide(from, at + 1));
        if (here <= found.width - 0.5 || (found.cuts.length <= row && here <= found.width)) found = { width: here, cuts: [...before.cuts, from] };
      }
      return found;
    });
  }
  const cuts = best.at(-1)!.cuts;
  return cuts.map((from, at) => order.slice(from, cuts[at + 1] ?? order.length));
}

/** A path through points, each corner of it a little round. */
function rounded(points: readonly [number, number][]): string {
  const kept = points.filter((one, at) => !at || Math.abs(one[0] - points[at - 1]![0]) + Math.abs(one[1] - points[at - 1]![1]) > 0.5);
  return kept.map(([x, y], at) => {
    if (!at) return `M${n(x)} ${n(y)}`;
    const next = kept[at + 1];
    if (!next) return `L${n(x)} ${n(y)}`;
    const before = kept[at - 1]!;
    const toward = (to: readonly [number, number]): [number, number] => {
      const long = Math.hypot(to[0] - x, to[1] - y) || 1;
      const turn = Math.min(8, long / 2);
      return [x + ((to[0] - x) * turn) / long, y + ((to[1] - y) * turn) / long];
    };
    const [a, b] = [toward(before), toward(next)];
    return `L${n(a[0])} ${n(a[1])}Q${n(x)} ${n(y)} ${n(b[0])} ${n(b[1])}`;
  }).join('');
}

/** Part of a link, in the room over one row: from one x to another, each end coming from over it or from under it. */
interface Run {
  link: number;
  room: number;
  ends: { x: number; over: boolean }[];
  from: number;
  to: number;
  lane: number;
}

/** How much the runs of one room cross each other, or run down the same line, as their lanes are. */
function tangled(runs: readonly Run[], lane: (run: Run) => number): number {
  let sum = 0;
  for (const a of runs)
    for (const b of runs) {
      if (a === b) continue;
      const [la, lb] = [lane(a), lane(b)];
      for (const end of a.ends) {
        const passes = end.over ? lb < la : lb > la;
        const [low, high] = [Math.min(b.ends[0]!.x, b.ends[1]!.x), Math.max(b.ends[0]!.x, b.ends[1]!.x)];
        if (passes && end.x > low && end.x < high) sum += 1;
        // Down through what another says, or along another's own way down.
        if (passes && Math.abs(end.x - (low + high) / 2) < WORDS / 2) sum += 2;
        for (const other of b.ends) if (Math.abs(other.x - end.x) < 5 && other.over !== end.over && (end.over ? la > lb : la < lb)) sum += 8;
      }
    }
  return sum;
}

const orders = (count: number): number[][] => (count < 2 ? [Array.from({ length: count }, (_, at) => at)] : orders(count - 1).flatMap((one) => Array.from({ length: count }, (_, at) => [...one.slice(0, at), count - 1, ...one.slice(at)])));

/**
 * The boxes in their rows with their links: `words` where each says something, which takes more room; `level` where
 * the boxes of a row stand by their tops, and not by their middles.
 */
export function inRows(rows: readonly (readonly string[])[], size: (id: string) => Size, links: readonly RowLink[], { words, level }: { words: boolean; level: boolean }): Rows {
  const gap = gapOf(words);
  const apart = words ? 24 : 10;
  const spot = new Map<string, { row: number; col: number; x: number; width: number; height: number }>();
  rows.forEach((row, at) => {
    let x = 0;
    row.forEach((id, col) => {
      spot.set(id, { row: at, col, x, ...size(id) });
      x += size(id).width + gap;
    });
  });
  let width = Math.max(...[...spot.values()].map((one) => one.x + one.width));

  const both = (link: RowLink) => links.some((one) => one.from === link.to && one.to === link.from);
  // Where each link goes: straight to the one beside it, or the rooms it runs through, one for each row it passes.
  const ways = links.map((link) => {
    const [a, b] = [spot.get(link.from)!, spot.get(link.to)!];
    // Two low boxes have no room between them for what each way says: the way back goes round.
    const round = words && a.col > b.col && Math.min(a.height, b.height) < 80 && both(link);
    if (a.row === b.row && Math.abs(a.col - b.col) === 1 && !round) return { a, b, rooms: [] as number[], leaves: true, comes: true };
    if (a.row === b.row) {
      const room = rows.length === 1 ? (a.col < b.col ? 0 : 1) : a.row < rows.length - 1 ? a.row + 1 : a.row;
      return { a, b, rooms: [room], leaves: room > a.row, comes: room > a.row };
    }
    const down = b.row > a.row;
    const rooms = Array.from({ length: Math.abs(b.row - a.row) }, (_, at) => (down ? a.row + 1 + at : a.row - at));
    return { a, b, rooms, leaves: down, comes: !down };
  });

  // Where along the foot or the top of its box each leaves and comes, in the order of where it goes to.
  const ports = new Map<string, { link: number; end: 0 | 1; toward: number }[]>();
  ways.forEach((way, link) => {
    if (!way.rooms.length) return;
    const put = (id: string, foot: boolean, end: 0 | 1, to: { x: number; width: number }) => {
      const key = `${id}\u0000${foot}`;
      ports.set(key, [...(ports.get(key) ?? []), { link, end, toward: to.x + to.width / 2 }]);
    };
    put(links[link]!.from, way.leaves, 0, way.b);
    put(links[link]!.to, way.comes, 1, way.a);
  });
  const ends = links.map(() => [0, 0] as [number, number]);
  for (const [key, all] of ports) {
    const box = spot.get(key.split('\u0000')[0]!)!;
    for (const spare of [false, true]) {
      const here = all.filter((one) => links[one.link]!.spare === spare).sort((p, q) => p.toward - q.toward || p.link - q.link);
      here.forEach((one, at) => (ends[one.link]![one.end] = box.x + (box.width * (at + (spare ? 0.6 : 1))) / (here.length + 1)));
    }
  }
  ways.forEach((way, link) => {
    if (!way.rooms.length || way.a.row === way.b.row) return;
    if (Math.abs(ends[link]![0] - ends[link]![1]) < 12) return void (ends[link]![1] = ends[link]![0]);
    // One coming up out of the box under another's way down would be read as one line: it comes in at the nearest
    // place of its own box that is clear of those that run in the same room.
    const room = way.rooms.at(-1)!;
    const taken = ways.flatMap((other, at) => (at === link || !other.rooms.length ? [] : [...(other.rooms[0] === room ? [ends[at]![0]] : []), ...(other.rooms.at(-1) === room ? [ends[at]![1]] : [])]));
    const [from, to] = [way.b.x + 8, way.b.x + way.b.width - 8];
    const places = Array.from({ length: Math.floor((to - from) / 2) + 1 }, (_, at) => from + at * 2).sort((p, q) => Math.abs(p - ends[link]![1]) - Math.abs(q - ends[link]![1]));
    const clear = (x: number) => Math.min(99, ...taken.map((one) => Math.abs(one - x)));
    if (clear(ends[link]![1]) < 8) ends[link]![1] = places.find((x) => clear(x) >= 8) ?? places.reduce((best, x) => (clear(x) > clear(best) ? x : best));
  });

  const beside = new Map<string, number>();
  const runs: Run[] = [];
  ways.forEach((way, link) => {
    if (!way.rooms.length) return;
    const down = way.b.row > way.a.row;
    let x = ends[link]![0];
    way.rooms.forEach((room, at) => {
      const last = at === way.rooms.length - 1;
      let to = ends[link]![1];
      if (!last) {
        // Past the row between, in the room beside one of its boxes: whichever is least out of the way.
        const row = rows[down ? room : room - 1]!;
        const gaps = row.map((id) => spot.get(id)!.x + spot.get(id)!.width + gap / 2);
        const pick = gaps.reduce((best, one) => (Math.abs(one - x) + Math.abs(one - ends[link]![1]) < Math.abs(best - x) + Math.abs(best - ends[link]![1]) ? one : best));
        const key = `${room} ${pick}`;
        const nth = beside.get(key) ?? 0;
        beside.set(key, nth + 1);
        to = pick + [0, 9, -9, 18, -18][nth % 5]!;
        width = Math.max(width, to + 10);
      }
      const same = way.a.row === way.b.row;
      runs.push({ link, room, ends: [{ x, over: same ? way.leaves : down }, { x: to, over: same ? way.leaves : !down }], from: Math.min(x, to), to: Math.max(x, to), lane: 0 });
      x = to;
    });
  });
  const says = new Map<number, Run>();
  for (const run of runs) if (run.to - run.from >= (says.get(run.link) ? says.get(run.link)!.to - says.get(run.link)!.from : -1)) says.set(run.link, run);

  const tall = Array.from({ length: rows.length + 1 }, (_, room) => {
    const here = runs.filter((one) => one.room === room && !links[one.link]!.spare);
    const spare = runs.filter((one) => one.room === room && links[one.link]!.spare);
    const takes = (run: Run) => {
      const middle = (run.from + run.to) / 2;
      const least = words && says.get(run.link) === run ? WORDS / 2 : 6;
      return [Math.min(run.from, middle - least) - 6, Math.max(run.to, middle + least) + 6] as const;
    };
    let lanes = 0;
    const placed: Run[] = [];
    for (const run of [...here].sort((a, b) => a.to - a.from - (b.to - b.from))) {
      const [from, to] = takes(run);
      while (placed.some((one) => one.lane === run.lane && takes(one)[0] < to && takes(one)[1] > from)) run.lane += 1;
      placed.push(run);
      lanes = Math.max(lanes, run.lane + 1);
    }
    // The lanes in the order that crosses the least.
    if (lanes > 1 && lanes < 6) {
      const best = orders(lanes).map((order) => ({ order, cost: tangled(here, (run) => order[run.lane]!) })).reduce((a, b) => (b.cost < a.cost ? b : a));
      for (const run of here) run.lane = best.order[run.lane]!;
    }
    spare.forEach((run, at) => (run.lane = (at % Math.max(1, lanes)) + 0.5 * (lanes ? 1 : 0)));
    const outer = room === 0 || room === rows.length;
    if (outer) return { height: lanes || spare.length ? 20 + Math.max(0, lanes - 1) * apart + 14 : 0, top: room === 0 ? 10 : 24 };
    const pad = words ? 30 : 18;
    return { height: 2 * pad + Math.max(0, lanes - 1) * apart, top: pad };
  });

  const at = new Map<string, { x: number; y: number }>();
  const roomTop: number[] = [];
  let y = 0;
  rows.forEach((row, index) => {
    roomTop[index] = y;
    y += tall[index]!.height;
    const high = Math.max(...row.map((id) => size(id).height));
    for (const id of row) at.set(id, { x: spot.get(id)!.x, y: y + (level ? 0 : (high - size(id).height) / 2) });
    y += high;
  });
  roomTop[rows.length] = y;
  const laneAt = (run: Run) => roomTop[run.room]! + tall[run.room]!.top + run.lane * apart;

  const lines = links.map((link, index) => {
    const way = ways[index]!;
    const [a, b] = [at.get(link.from)!, at.get(link.to)!];
    if (!way.rooms.length) {
      // Straight to the one beside it, and where that waits on it too, each its own line.
      const [top, foot] = [Math.max(a.y, b.y), Math.min(a.y + way.a.height, b.y + way.b.height)];
      const forth = b.x > a.x;
      const around = words && Math.min(way.a.height, way.b.height) < 80;
      const line = top + (foot - top) * (both(link) && !around ? (forth ? 0.36 : 0.64) : 0.5);
      const [from, to] = forth ? [a.x + way.a.width, b.x - 1] : [a.x, b.x + way.b.width + 1];
      return { path: `M${n(from)} ${n(line)}H${n(to)}`, at: [(from + to) / 2, line] as [number, number] };
    }
    const mine = runs.filter((one) => one.link === index);
    const points: [number, number][] = [[mine[0]!.ends[0]!.x, a.y + (way.leaves ? way.a.height : 0)]];
    for (const run of mine) points.push([run.ends[0]!.x, laneAt(run)], [run.ends[1]!.x, laneAt(run)]);
    points.push([mine.at(-1)!.ends[1]!.x, b.y + (way.comes ? way.b.height + 1 : -1)]);
    const said = says.get(index)!;
    return { path: rounded(points), at: [(said.from + said.to) / 2, laneAt(said)] as [number, number] };
  });
  return { width, height: y + tall[rows.length]!.height, at, lines };
}
