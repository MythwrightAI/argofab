// Things that hold things, laid out with the links between them (argofab-89): big ones joined by one arrow each way,
// then each opened into a frame where it stood with what it holds inside, and so on down; or one opened alone, the
// others small beside it. It knows nothing of plans (a thing has an id, a kind the app names and what it is inside; a link, its two ends and its kind), so moon
// glass may take it over (moonglass-151). Pure: the same things always lay out the same. The layers
// are moon glass's own (`layDiagram`). Two big things may each wait on the other through what they hold, where no two
// parts do: they stand in the order of the heavier way, and the lighter is a link back, never a fault. Told the room there
// is, it lays them out in layers or in rows (framerows.ts), whichever is drawn the larger there.

import type { DiagramEdge } from '../../moonglass/src/core/diagram.ts';
import { layDiagram, NODE_PAD } from '../../moonglass/src/core/diagram.ts';
import { cut, inRows } from './framerows.ts';

/** A thing of any kind, named by the app (`feature`, `page`, `environment`). */
export interface FrameThing {
  id: string;
  /** What it is inside; empty for one of the biggest. */
  of: string;
  kind?: string;
}

/** A link of any kind between two of them, named by the app (`before`, `uses`, `deploys to`). It may be part of a circle. */
export interface FrameLink {
  from: string;
  to: string;
  kind?: string;
}

export interface Size {
  width: number;
  height: number;
}

export interface Sizes {
  /** One of the biggest that holds others, shown whole; any other thing, so its words are never cut. */
  big: (id: string) => Size;
  card: (id: string) => Size;
  /** One beside the one opened alone. */
  small: Size;
  /** The head of a frame, over what it holds. */
  head: number;
  /** The room there is to see it in: of the ways to lay it out, the one drawn largest there is taken. */
  room?: Size;
}

export interface Box extends Size {
  id: string;
  /** What it is inside, as it is drawn; empty for one of the biggest. */
  of: string;
  x: number;
  y: number;
  /** How far down it is: 1 for the biggest. */
  depth: number;
  as: 'big' | 'card' | 'small' | 'frame';
}

export interface LaidLink {
  key: string;
  /** Between two boxes of one frame, or of none. */
  from: string;
  to: string;
  path: string;
  /** The links it stands for: one, or every one between what its two ends hold. */
  pairs: FrameLink[];
  /** `sum`: one arrow for all that waits between two; `inside`: between two things of one frame; `across`: from a thing of
   *  one frame to one of another, there to be lit with either, since the arrow between their frames says it already. */
  as: 'sum' | 'inside' | 'across';
  /** It goes back against the order the rest read in: the lighter way of two. */
  back: boolean;
  /** Another line says it already, or a longer way through other things: there to be lit with a thing it joins, and not
   *  drawn else. */
  implied: boolean;
  /** Where its words stand. */
  at: [number, number];
}

export interface Laid extends Size {
  boxes: Box[];
  links: LaidLink[];
}

const PAD = 12;
/** Between a frame's two columns, where its links run, and between its rows. */
const GUTTER = 46;
const ROW_GAP = 18;
const LANES = 6;
const BETWEEN = 34;
/** More room between the biggest, where an arrow says how much waits. */
const APART = 48;
/** Between the one opened alone and those beside it: the same words, and the arrow on both sides of them; and the most. */
const BESIDE = 132;
const BESIDE_MOST = 260;
/** How large anything is drawn to fill the room, at most. */
export const MOST_FILLED = 1.6;
/** The room round the whole, in pixels. */
export const EDGE = 28;
/** Layers say the order best, so rows are taken only where they are drawn this much larger. */
const ROWS_ABOVE = 1.12;

/** What things there are, read once: what each holds, and everything in each, itself too. */
export function treeOf(things: readonly FrameThing[], links: readonly FrameLink[] = []) {
  const byId = new Map(things.map((one) => [one.id, one]));
  const parentOf = (id: string): string => {
    const of = byId.get(id)?.of ?? '';
    return of && of !== id && byId.has(of) ? of : '';
  };
  /** Whether going up from it comes back to it: such a thing is held by nothing. */
  const circles = (id: string): boolean => {
    const seen = new Set<string>();
    for (let at = parentOf(id); at; at = parentOf(at)) {
      if (at === id) return true;
      if (seen.has(at)) return false;
      seen.add(at);
    }
    return false;
  };
  const within = (id: string) => (circles(id) ? '' : parentOf(id));
  const holds = new Map<string, string[]>();
  for (const one of things) {
    const of = within(one.id);
    holds.set(of, [...(holds.get(of) ?? []), one.id]);
  }
  const kids = (id: string) => holds.get(id) ?? [];
  const all = (id: string): string[] => [id, ...kids(id).flatMap(all)];
  const deep = (id: string): number => 1 + Math.max(0, ...kids(id).map(deep));
  const path = (id: string): string[] => (within(id) ? [...path(within(id)), id] : byId.has(id) ? [id] : []);
  // Each thing's links out, those to or from a thing that is not there left out, and one to itself.
  const out = new Map<string, FrameLink[]>();
  for (const link of links) if (link.from !== link.to && byId.has(link.from) && byId.has(link.to)) out.set(link.from, [...(out.get(link.from) ?? []), link]);
  return { out, byId, kids, all, within, path, roots: kids(''), levels: Math.max(0, ...kids('').map(deep)) };
}

type Tree = ReturnType<typeof treeOf>;

/** The things of each level, the biggest first: how many there are at each. */
export function levelsOf(things: readonly FrameThing[]): number[] {
  const tree = treeOf(things);
  const counts: number[] = [];
  const walk = (ids: readonly string[], at: number) => {
    if (!ids.length) return;
    counts[at] = (counts[at] ?? 0) + ids.length;
    for (const id of ids) walk(tree.kids(id), at + 1);
  };
  walk(tree.roots, 0);
  return counts;
}

/** The links between any two of `ids`, through all that each holds: one for each way there is one. */
function between(tree: Tree, ids: readonly string[]): Between[] {
  const inside = new Map<string, string>();
  for (const id of ids) for (const one of tree.all(id)) inside.set(one, id);
  const found = new Map<string, Between>();
  for (const [one, from] of inside)
    for (const link of tree.out.get(one) ?? []) {
      const to = inside.get(link.to);
      if (!to || from === to) continue;
      const key = `${from}\u0000${to}`;
      const held = found.get(key) ?? { from, to, pairs: [] };
      held.pairs.push(link);
      found.set(key, held);
    }
  return [...found.values()];
}

interface Between {
  from: string;
  to: string;
  pairs: FrameLink[];
}

/**
 * The links that say the order and those that go back against it: the heaviest taken first, and one that would close a
 * circle with those taken goes back. Of those kept, one a longer way says already is `implied`.
 */
export function inOrder(links: readonly Between[]): { forward: Between[]; back: Between[]; implied: Set<Between> } {
  const next = new Map<string, Set<string>>();
  const reaches = (from: string, to: string, seen = new Set<string>()): boolean => {
    if (from === to) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    return [...(next.get(from) ?? [])].some((one) => reaches(one, to, seen));
  };
  const forward: Between[] = [];
  const back: Between[] = [];
  for (const link of [...links].sort((a, b) => b.pairs.length - a.pairs.length)) {
    if (reaches(link.to, link.from)) {
      back.push(link);
      continue;
    }
    forward.push(link);
    next.set(link.from, (next.get(link.from) ?? new Set()).add(link.to));
  }
  const implied = new Set(forward.filter((link) => [...next.get(link.from)!].some((one) => one !== link.to && reaches(one, link.to))));
  return { forward, back, implied };
}

/**
 * Things of given sizes in moon glass's layers, left to right or down: where each stands, its layer, and its links'
 * points. `apart` is room between the layers beyond the kit's own, for what an arrow says: each thing is laid that much
 * longer, and drawn as it is.
 */
function layers(ids: readonly string[], links: readonly { from: string; to: string }[], size: (id: string) => Size, apart = 0, down = false) {
  const edges: DiagramEdge[] = links.map((one) => ({ from: one.from, to: one.to }));
  const [wide, high] = down ? [0, apart] : [apart, 0];
  const laid = layDiagram({ direction: down ? 'down' : 'right', nodes: ids.map((id) => ({ id, label: id })), edges }, (id) => ({ width: size(id).width + wide - 2 * NODE_PAD[0], height: size(id).height + high - 2 * NODE_PAD[1] }));
  // A link's ends stand at the edges of the longer boxes: back to the drawn ones'.
  const back = (at: number, of: number) => -apart / 2 + (at === 0 ? -apart / 2 : at === of - 1 ? apart / 2 : 0);
  return {
    width: laid.width - wide,
    height: laid.height - high,
    nodes: laid.nodes.map((one) => ({ ...one, width: one.width - wide, height: one.height - high })),
    edges: laid.edges.map((one) => one.points.map(([x, y], at): [number, number] => (down ? [x, y + back(at, one.points.length)] : [x + back(at, one.points.length), y]))),
  };
}

const n = (value: number) => Math.round(value * 10) / 10;
/** A line through points, left to right or down, each stretch a soft curve. */
export const curve = (points: readonly (readonly [number, number])[], down = false): string =>
  points.map(([x, y], at) => {
    if (!at) return `M${n(x)} ${n(y)}`;
    const [px, py] = points[at - 1]!;
    const half = (x - px) / 2;
    const mid = (y - py) / 2;
    if (down) return `C${n(px)} ${n(py + mid)} ${n(x)} ${n(y - mid)} ${n(x)} ${n(y)}`;
    return `C${n(px + half)} ${n(py)} ${n(x - half)} ${n(y)} ${n(x)} ${n(y)}`;
  }).join('');

interface Inner extends Size {
  boxes: Box[];
  links: LaidLink[];
}
const moved = (inner: Inner, x: number, y: number): Inner => ({
  ...inner,
  boxes: inner.boxes.map((one) => ({ ...one, x: one.x + x, y: one.y + y })),
  links: inner.links.map((one) => ({ ...one, at: [one.at[0] + x, one.at[1] + y] as [number, number], path: one.path.replace(/([MLCQHV])([^A-Z]*)/g, (_, way: string, said: string) => {
    const numbers = said.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    return way + numbers.map((value, at) => n(value + (way === 'H' ? x : way === 'V' ? y : at % 2 ? y : x))).join(' ');
  }) })),
});

/** One thing as a box of its own: a card, or a frame with what it holds where it is open. */
function boxed(tree: Tree, id: string, depth: number, open: number, sizes: Sizes, as: 'big' | 'card', cell?: Size): Inner {
  if (depth >= open || !tree.kids(id).length) {
    const size = as === 'big' ? sizes.big(id) : sizes.card(id);
    return { ...size, boxes: [{ id, of: tree.within(id), x: 0, y: 0, ...size, depth, as }], links: [] };
  }
  if (!cell) return framed(tree, id, depth, held(tree, id, depth, open, sizes), sizes);
  // What it holds as large as it can be in the room it has among the others.
  const parts = new Map(tree.kids(id).map((one) => [one, boxed(tree, one, depth + 1, open, sizes, 'card')]));
  const inner = placed(tree, tree.kids(id), parts, 'inside', (width, height) => Math.min(cell.width / (width + 2 * PAD), cell.height / (height + sizes.head + PAD)));
  return framed(tree, id, depth, inner, sizes);
}

/** A frame round what it holds, its head over it. */
function framed(tree: Tree, id: string, depth: number, inner: Inner, sizes: Sizes): Inner {
  const width = inner.width + 2 * PAD;
  const height = inner.height + sizes.head + PAD;
  const inside = moved(inner, PAD, sizes.head);
  return { width, height, boxes: [{ id, of: tree.within(id), x: 0, y: 0, width, height, depth, as: 'frame' }, ...inside.boxes], links: inside.links };
}

/**
 * What a frame holds, two things wide, in the order they can be done: rows down the page, a thing under what it comes
 * after where it can be, joined straight down; every other link runs in the room between the columns, each thing's in a
 * lane of its own, and comes in from the side.
 */
function held(tree: Tree, id: string, depth: number, open: number, sizes: Sizes): Inner {
  const ids = tree.kids(id);
  const parts = new Map(ids.map((one) => [one, boxed(tree, one, depth + 1, open, sizes, 'card')]));
  const links = between(tree, ids);
  const { forward, back } = inOrder(links);
  const laid = layers(ids, forward, (one) => parts.get(one)!);
  const rank = new Map(laid.nodes.map((one) => [one.id, one.rank]));
  const order = [...ids].sort((a, b) => rank.get(a)! - rank.get(b)! || laid.nodes.find((one) => one.id === a)!.y - laid.nodes.find((one) => one.id === b)!.y);
  const two = ids.length > 2;
  const rows: string[][] = [];
  for (const one of order) {
    const last = rows.at(-1);
    if (two && last && last.length < 2 && rank.get(last[0]!) === rank.get(one)) last.push(one);
    else rows.push([one]);
  }
  // Each in the column of what it comes after, where that is free.
  const column = new Map<string, 0 | 1>();
  const wanted = (one: string) => {
    const before = links.filter((link) => link.to === one && column.has(link.from)).map((link) => column.get(link.from)!);
    return before.length ? before.reduce<number>((sum, each) => sum + each, 0) / before.length : 0.5;
  };
  for (const row of rows) {
    if (row.length === 2 && wanted(row[0]!) > wanted(row[1]!)) row.reverse();
    if (row.length === 2) (column.set(row[0]!, 0), column.set(row[1]!, 1));
    else column.set(row[0]!, two && wanted(row[0]!) > 0.5 ? 1 : 0);
  }
  const wide = [0, 1].map((side) => Math.max(0, ...ids.filter((one) => column.get(one) === side).map((one) => parts.get(one)!.width)));
  const right = wide[0]! + GUTTER;
  const boxes: Box[] = [];
  const all: LaidLink[] = [];
  const spot = new Map<string, Box & { row: number }>();
  let y = 0;
  rows.forEach((row, at) => {
    const tall = Math.max(...row.map((one) => parts.get(one)!.height));
    for (const one of row) {
      const part = parts.get(one)!;
      const inner = moved(part, column.get(one) ? right : 0, y);
      boxes.push(...inner.boxes);
      all.push(...inner.links);
      spot.set(one, { ...inner.boxes[0]!, row: at });
    }
    y += tall + ROW_GAP;
  });
  const lanes: { lane: number; from: number; to: number }[] = [];
  const laneOf = new Map<string, number>();
  for (const { from, to, pairs } of links) {
    const a = spot.get(from)!;
    const b = spot.get(to)!;
    const common = { key: `${from}>${to}`, from, to, pairs, as: 'inside' as const, back: back.some((one) => one.from === from && one.to === to), implied: false };
    if (b.row === a.row + 1 && column.get(from) === column.get(to)) {
      const x = Math.min(a.x + a.width, b.x + b.width) / 2 + Math.max(a.x, b.x) / 2;
      all.push({ ...common, path: `M${n(x)} ${n(a.y + a.height)}V${n(b.y - 1)}`, at: [x, (a.y + a.height + b.y) / 2] });
      continue;
    }
    // One lane a thing that others come after, shared by all of those, clear of another's over the same rows.
    if (!laneOf.has(from)) {
      const reach = links.filter((one) => one.from === from).map((one) => spot.get(one.to)!.row);
      const [top, foot] = [Math.min(a.row, ...reach), Math.max(a.row, ...reach)];
      let lane = 0;
      while (lane < LANES - 1 && lanes.some((one) => one.lane === lane && one.from <= foot && top <= one.to)) lane += 1;
      lanes.push({ lane, from: top, to: foot });
      laneOf.set(from, lane);
    }
    const lane = laneOf.get(from)!;
    const out = column.get(from) ? -1 : 1;
    const come = column.get(to) ? 1 : -1;
    const x = wide[0]! + 8 + [2, 3, 1, 4, 0, 5][lane]! * 6;
    const [sx, sy] = [out === 1 ? a.x + a.width : a.x, a.y + Math.min(a.height / 2 + 9, a.height - 6)];
    const [tx, ty] = [come === 1 ? b.x : b.x + b.width, b.y + Math.max(b.height / 2 - 8, 6)];
    const way = ty > sy ? 1 : -1;
    const turn = Math.min(4, Math.abs(ty - sy) / 2);
    all.push({ ...common, path: `M${n(sx)} ${n(sy)}H${n(x - turn * out)}Q${n(x)} ${n(sy)} ${n(x)} ${n(sy + turn * way)}V${n(ty - turn * way)}Q${n(x)} ${n(ty)} ${n(x + turn * come)} ${n(ty)}H${n(tx - come)}`, at: [x, (sy + ty) / 2] });
  }
  // One column alone needs the room beside it only where a link runs there.
  return { width: wide[1] ? right + wide[1] : wide[0]! + (laneOf.size ? GUTTER - PAD : 0), height: Math.max(0, y - ROW_GAP), boxes, links: all };
}

/** The whole of it with the first `open` levels in sight: the last of them as cards, those over it as frames. */
export function layLevel(things: readonly FrameThing[], links: readonly FrameLink[], open: number, sizes: Sizes): Laid {
  const tree = treeOf(things, links);
  const fills = filling(sizes.room);
  const lay = (down: number, rows: string[][] = [], cell?: Size) => {
    const parts = new Map(tree.roots.map((id) => [id, boxed(tree, id, 1, down, sizes, tree.kids(id).length ? 'big' : 'card', cell)]));
    return placed(tree, tree.roots, parts, 'sum', fills, rows);
  };
  let laid = lay(open);
  // Opened where they stood: in the rows of the level over it, what each holds laid to fill its place there, unless that
  // is drawn smaller than frames in a line.
  const over = open > 1 ? lay(1).rows : [];
  if (over.length) {
    const room = sizes.room ?? ROOM;
    const across = Math.max(...over.map((one) => one.length));
    const there = lay(open, over, { width: (room.width - 2 * EDGE) / across - 130, height: (room.height - 2 * EDGE) / over.length - 60 });
    if (fills(there.width, there.height) >= 0.95 * fills(laid.width, laid.height)) laid = there;
  }
  const { rows: _, ...drawn } = laid;
  return { ...drawn, links: [...laid.links, ...acrossOf(tree, laid.boxes, between(tree, tree.roots))] };
}

/** How large something of a size is drawn to be seen whole, with so much of it that is always there. */
const ROOM: Size = { width: 1600, height: 900 };
const filling = (room: Size = ROOM) => (width: number, height: number) =>
  Math.min(MOST_FILLED, Math.max(1, room.width - 2 * EDGE) / width, Math.max(1, room.height - 2 * EDGE) / height);

/**
 * Boxes set out with the links between them: in layers left to right, in layers down, or in rows, whichever is drawn the
 * largest in the room, the layers where it hardly differs; or in the `rows` given and no other way. `rows` of what it
 * gives is which it is in, none in layers.
 */
function placed(tree: Tree, ids: readonly string[], parts: Map<string, Inner>, as: 'sum' | 'inside', fills: (width: number, height: number) => number, must: string[][] = []): Laid & { rows: string[][] } {
  const size = (id: string): Size => parts.get(id)!;
  const links = between(tree, ids);
  const { forward, back, implied } = inOrder(links);
  const apart = as === 'sum' ? APART : 0;
  const along = layers(ids, forward, size, apart);
  const where = new Map(along.nodes.map((one) => [one.id, one]));
  const tall = ids.some((id) => parts.get(id)!.boxes.length > 1);
  type Line = { path: string; at: [number, number] };
  interface Way extends Size {
    at: Map<string, { x: number; y: number }>;
    line: (link: Between) => Line;
  }
  const layered = (laid: ReturnType<typeof layers>, down: boolean): Way => {
    const at = new Map(laid.nodes.map((one) => [one.id, one]));
    const routed = new Map(forward.map((link, index) => [link, laid.edges[index]!]));
    let far = 0;
    const lines = new Map(links.map((link): [Between, Line] => {
      const [a, b] = [at.get(link.from)!, at.get(link.to)!];
      const points = routed.get(link);
      if (!points) {
        // Back beside the two it joins: under them, or on their right.
        const edge = down ? Math.max(a.x + a.width, b.x + b.width) + BETWEEN : Math.max(a.y + a.height, b.y + b.height) + BETWEEN;
        far = Math.max(far, edge + (down && apart ? 46 : 14));
        const [s, t] = down ? [a.y + a.height * 0.35, b.y + b.height * 0.65] : [a.x + a.width * 0.35, b.x + b.width * 0.65];
        const middle = (s + t) / 2;
        const path = down
          ? `M${n(a.x + a.width)} ${n(s)}C${n(edge)} ${n(s)} ${n(edge)} ${n(s)} ${n(edge)} ${n(middle)}C${n(edge)} ${n(t)} ${n(edge)} ${n(t)} ${n(b.x + b.width + 1)} ${n(t)}`
          : `M${n(s)} ${n(a.y + a.height)}C${n(s)} ${n(edge)} ${n(s)} ${n(edge)} ${n(middle)} ${n(edge)}C${n(t)} ${n(edge)} ${n(t)} ${n(edge)} ${n(t)} ${n(b.y + b.height + 1)}`;
        return [link, { path, at: down ? [edge, middle] : [middle, edge] }];
      }
      const middle = points[Math.floor(points.length / 2)]!;
      const before = points[Math.floor(points.length / 2) - 1] ?? middle;
      const flat = !down && Math.abs(middle[1] - before[1]) < 2;
      return [link, { path: curve(points, down), at: points.length % 2 ? [middle[0], middle[1]] : [(middle[0] + before[0]) / 2, (middle[1] + before[1]) / 2 - (flat ? 13 : 0)] }];
    }));
    return { width: down ? Math.max(laid.width, far) : laid.width, height: down ? laid.height : Math.max(laid.height, far), at, line: (link) => lines.get(link)! };
  };
  const order = [...ids].sort((a, b) => where.get(a)!.rank - where.get(b)!.rank || where.get(a)!.y - where.get(b)!.y);
  const given = links.map((link) => ({ from: link.from, to: link.to, spare: implied.has(link) }));
  const rows = (cuts: string[][]): Way => {
    const laid = inRows(cuts, size, given, { words: as === 'sum', level: tall });
    return { ...laid, line: (link) => laid.lines[links.indexOf(link)]! };
  };
  const ways: { way: Way; worth: number; rows: string[][] }[] = [];
  const offer = (way: Way, over: number, rows: string[][] = []) => ways.push({ way, worth: fills(way.width, way.height) / over, rows });
  if (!must.length) offer(layered(along, false), 1 / 1.03);
  // What says something stands across the way of layers that go down, and frames are too tall for them.
  if (as === 'inside' && !must.length) offer(layered(layers(ids, forward, size, 0, true), true), 1);
  const cuts = must.length ? [must] : Array.from({ length: Math.min(ids.length, 8) }, (_, at) => cut(order, (id) => size(id).width, at + 1, as === 'sum'));
  for (const one of cuts) offer(rows(one), ROWS_ABOVE * (1 + one.length / 100), one);
  const { way, rows: taken } = ways.reduce((best, one) => (one.worth > best.worth ? one : best));
  const boxes: Box[] = [];
  const all: LaidLink[] = [];
  for (const id of ids) {
    const inner = moved(parts.get(id)!, way.at.get(id)!.x, way.at.get(id)!.y);
    boxes.push(...inner.boxes);
    all.push(...inner.links);
  }
  for (const link of links) all.push({ key: `${link.from}>${link.to}`, ...link, ...way.line(link), as, back: back.includes(link), implied: implied.has(link) });
  return { width: way.width, height: way.height, boxes, links: all, rows: taken };
}

/** The links between the parts of two frames, each from the part itself: lit with it, the arrow between the frames saying them at rest. */
function acrossOf(tree: Tree, boxes: readonly Box[], links: readonly Between[]): LaidLink[] {
  const spot = new Map(boxes.map((one) => [one.id, one]));
  /** The innermost of what it is inside that is drawn. */
  const seen = (id: string): Box => spot.get([...tree.path(id)].reverse().find((one) => spot.has(one))!)!;
  const found = new Map<string, LaidLink>();
  for (const link of links)
    for (const pair of link.pairs) {
      const [a, b] = [seen(pair.from), seen(pair.to)];
      if (a.id === link.from && b.id === link.to) continue;
      const key = `${a.id}>${b.id}`;
      const had = found.get(key);
      if (had) {
        had.pairs.push(pair);
        continue;
      }
      // Out of the side that faces the other, and in at the side that faces it; one over the other, foot to top.
      const [ax, ay, bx, by] = [a.x + a.width / 2, a.y + a.height / 2, b.x + b.width / 2, b.y + b.height / 2];
      const down = a.x < b.x + b.width && b.x < a.x + a.width;
      const way = down ? Math.sign(by - ay) : Math.sign(bx - ax);
      const points: [number, number][] = down ? [[ax, ay + (way * a.height) / 2], [bx, by - way * (b.height / 2 + 1)]] : [[ax + (way * a.width) / 2, ay], [bx - way * (b.width / 2 + 1), by]];
      found.set(key, { key, from: a.id, to: b.id, pairs: [pair], path: curve(points, down), as: 'across', back: false, implied: true, at: [(ax + bx) / 2, (ay + by) / 2] });
    }
  return [...found.values()];
}

/**
 * One thing opened alone: a frame with what it holds, one level further opened where a part holds more, as large as the
 * room allows; and beside it, small, the others of its kind, what it comes after on its left and the rest on its right.
 */
export function layAlone(things: readonly FrameThing[], given: readonly FrameLink[], id: string, sizes: Sizes): Laid {
  const tree = treeOf(things, given);
  const depth = tree.path(id).length;
  const ids = tree.kids(id);
  const others = tree.kids(tree.within(id)).filter((one) => one !== id);
  const links = between(tree, [...others, id]);
  const before = new Set<string>();
  const reach = (one: string) => {
    for (const link of links) if (link.to === one && link.from !== id && !before.has(link.from)) (before.add(link.from), reach(link.from));
  };
  reach(id);
  // What it waits on and what waits on it too stands with what it waits on.
  const left = others.filter((one) => before.has(one));
  const right = others.filter((one) => !before.has(one));
  const tall = (all: readonly string[], gap = BETWEEN) => all.length * sizes.small.height + Math.max(0, all.length - 1) * gap;
  const sides = [left, right].filter((one) => one.length).length;
  const least = Math.max(tall(left), tall(right));
  const fills = filling(sizes.room);
  const around = (width: number, height: number): [number, number] => [width + 2 * PAD + sides * (sizes.small.width + BESIDE), Math.max(height + sizes.head + PAD, least)];
  const parts = new Map(ids.map((one) => [one, boxed(tree, one, depth + 1, depth + 2, sizes, 'card')]));
  const inner = placed(tree, ids, parts, 'inside', (width, height) => fills(...around(width, height)));
  const frame = framed(tree, id, depth, inner, sizes);
  // What is left of the room is between it and those beside it, and between those.
  const scale = fills(...around(inner.width, inner.height));
  const room = sizes.room ?? ROOM;
  const spare = (room.width - 2 * EDGE) / scale - around(inner.width, inner.height)[0];
  const beside = sides ? Math.min(BESIDE_MOST, BESIDE + Math.max(0, spare) / sides) : 0;
  const height = Math.max(frame.height, least);
  const spread = (all: readonly string[]) => (all.length > 1 ? Math.min(sizes.small.height, (height - all.length * sizes.small.height) / (all.length - 1)) : 0);
  const start = left.length ? sizes.small.width + beside : 0;
  const stood = moved(frame, start, (height - frame.height) / 2);
  const boxes: Box[] = [...stood.boxes];
  const kept = stood.links;
  const stack = (all: readonly string[], x: number) => all.forEach((one, at) => boxes.push({ id: one, of: tree.within(one), x, y: (height - tall(all, spread(all))) / 2 + at * (sizes.small.height + spread(all)), ...sizes.small, depth, as: 'small' }));
  stack(left, 0);
  stack(right, start + frame.width + beside);
  const spot = new Map(boxes.map((one) => [one.id, one]));
  // Only what joins the one opened: how the others wait on each other is the level over this one.
  const joined = links.filter((one) => one.from === id || one.to === id);
  const own = spot.get(id)!;
  for (const link of joined) {
    const other = spot.get(link.from === id ? link.to : link.from)!;
    const onLeft = left.includes(other.id);
    const back = (link.to === id) !== onLeft;
    // Two that join the same two stand one over the other, each with its own words.
    const both = joined.some((one) => one.from === link.to && one.to === link.from);
    const y = other.y + other.height / 2 + (both ? (back ? 20 : -20) : 0);
    const near: [number, number] = [onLeft ? other.x + other.width : other.x, y];
    const edge: [number, number] = [onLeft ? own.x : own.x + own.width, Math.max(own.y + 16, Math.min(own.y + own.height - 16, y))];
    kept.push({ key: `${link.from}>${link.to}`, ...link, path: curve(link.to === id ? [near, edge] : [edge, near]), as: 'sum', back, implied: false, at: [(edge[0] + near[0]) / 2, (edge[1] + near[1]) / 2] });
  }
  return { width: Math.max(...boxes.map((one) => one.x + one.width)), height, boxes, links: kept };
}
