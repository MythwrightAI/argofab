// The build plan, as plain values. The plan lives in Mythwright, as the cards of the project's board (decision 0020):
// this is what the wizard makes of them, and the checks a plan the agent writes is held to before any of it is written
// there. A card is of one of the board's kinds (feature, task, bug, or one the plan adds, as an epic), with its
// priority, its workstreams (labels: the first is its lane), the cards it waits on (Mythwright's Waits on), the card
// it is part of (an epic's parts), its milestone (a release of the board) and what it must do to be done (its body). How a plan is laid out from start to finish (each card's depth, lanes, the longest chain) is here too.
// Data only: nothing here knows any application, or how Mythwright is reached. Pure.

import type { Row } from './toml.ts';
import { readToml, tomlValue } from './toml.ts';

export const KINDS = ['feature', 'task', 'bug'] as const;
/** The kinds a board made now ships with. */
export const SHIPPED_KINDS = ['feature', 'task', 'bug', 'issue'];
/** The colours Mythwright draws a kind in. */
export const KIND_COLOURS = ['grey', 'accent', 'amber', 'green', 'blue', 'red', 'purple', 'rose', 'olive'] as const;
/** Mythwright's priorities, as its board has them. */
export const PRIORITIES = ['urgent', 'high', 'normal', 'low'] as const;
export type Kind = (typeof KINDS)[number];
export type Priority = (typeof PRIORITIES)[number];

/** A card of the plan, as Mythwright's board holds it. */
export interface PlanCard {
  /** Mythwright's id of the card (`photo-editor-3`). */
  id: string;
  title: string;
  /** The board's kind, small letters (feature, task, bug, or whatever else the board's people made). */
  kind: string;
  priority: string;
  labels: string[];
  /** The cards it waits on, by id. */
  after: string[];
  /** The release it goes out in, by name, or empty. */
  milestone: string;
  /** What it must do to be done: the card's body. */
  done: string;
  /** The board's column it is in. */
  status: string;
  /** The card it is part of (an epic), by id, or empty. */
  partOf: string;
}

/** A kind of card the board has: its name (small letters), what it is for, and the colour it is drawn in. */
export interface CardKind {
  name: string;
  description: string;
  colour: string;
}

/** The board as Mythwright says it is: its columns in order, its kinds, and its cards. */
export interface Board {
  project: string;
  columns: string[];
  kinds: CardKind[];
  cards: PlanCard[];
}

/** A card of a plan the agent writes: an id of its own for a new card (or none), or Mythwright's for one there. */
export interface Written {
  id: string;
  /** Whether the id is a card of the board already. */
  there: boolean;
  title: string;
  kind: string;
  priority: Priority;
  labels: string[];
  after: string[];
  partOf: string;
  milestone: string;
  done: string;
  /** Take the card off the board (into Mythwright's Trash). */
  remove: boolean;
}

/** A sentence saying why a plan cannot be taken. */
export class PlanRefused extends Error {}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
const list = (value: unknown): string[] => (Array.isArray(value) ? value : typeof value === 'string' && value ? value.split(',') : []).map((one) => String(one).trim()).filter(Boolean);
const oneOf = <T extends string>(value: unknown, of: readonly T[], fallback: T, what: string, card: string): T => {
  const said = String(value ?? '').trim().toLowerCase();
  if (!said) return fallback;
  if ((of as readonly string[]).includes(said)) return said as T;
  throw new PlanRefused(`Card "${card}" has the ${what} "${said}"; it is one of ${of.join(', ')}.`);
};

/**
 * A plan the agent wrote (a plan.toml's [[card]]s), checked against the board as it is: each card new (an id of its
 * own, or none) or one of the board's by its id; every card it waits on is in the plan or on the board; no circle.
 */
export function checkPlan(rows: readonly Record<string, unknown>[], board: readonly PlanCard[], kinds: readonly string[] = SHIPPED_KINDS): Written[] {
  if (!rows.length) throw new PlanRefused('A plan has at least one card.');
  if (rows.length > 300) throw new PlanRefused(`That is ${rows.length} cards; keep a plan to 300, and cards small.`);
  const cards: Written[] = [];
  for (const row of rows) {
    const title = String(row.title ?? '').trim();
    if (!title) throw new PlanRefused(`Card ${cards.length + 1} has no title.`);
    if (title.length > 120) throw new PlanRefused(`Card "${title.slice(0, 40)}…" has a title of ${title.length} characters; keep it under 120.`);
    let id = String(row.id ?? '').trim() || slug(title) || `c${cards.length + 1}`;
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(id)) throw new PlanRefused(`Card "${title}" has the id "${id}"; an id is letters, digits, dashes and underscores.`);
    if (cards.some((one) => one.id === id)) {
      if (row.id) throw new PlanRefused(`Two cards have the id "${id}".`);
      let n = 2;
      while (cards.some((one) => one.id === `${id}-${n}`)) n++;
      id = `${id}-${n}`;
    }
    const milestone = String(row.milestone ?? '').trim();
    if (milestone.length > 60) throw new PlanRefused(`Card "${title}" has a milestone of ${milestone.length} characters; keep it under 60.`);
    cards.push({
      id,
      there: board.some((one) => one.id === id),
      title,
      kind: oneOf(row.kind, kinds, 'task', 'kind', title),
      priority: oneOf(row.priority === 'medium' ? 'normal' : row.priority, PRIORITIES, 'normal', 'priority', title),
      labels: list(row.labels).map((one) => one.toLowerCase().replace(/\s+/g, '-')).slice(0, 8),
      after: list(row.after),
      partOf: String(row.part_of ?? row.partOf ?? '').trim(),
      milestone,
      done: String(row.done ?? '').trim().slice(0, 2000),
      remove: row.remove === true,
    });
  }
  const removed = (id: string) => cards.some((one) => one.id === id && one.remove);
  const known = (id: string) => !removed(id) && (cards.some((one) => one.id === id) || board.some((one) => one.id === id));
  for (const card of cards) {
    if (card.remove) continue;
    const unknown = card.after.find((one) => !known(one));
    if (unknown) throw new PlanRefused(`Card "${card.title}" waits on "${unknown}", which is no card of the plan or the board; the ids are ${[...new Set([...cards, ...board].map((one) => one.id).filter(known))].join(', ')}.`);
    if (card.after.includes(card.id)) throw new PlanRefused(`Card "${card.title}" waits on itself.`);
    if (card.partOf && !known(card.partOf)) throw new PlanRefused(`Card "${card.title}" is part of "${card.partOf}", which is no card of the plan or the board.`);
    if (card.partOf === card.id) throw new PlanRefused(`Card "${card.title}" is part of itself.`);
  }
  // An epic's parts may not hold it in turn: each card's chain of what it is part of ends.
  const partOf = new Map([...board.map((one) => [one.id, one.partOf] as const), ...cards.filter((one) => !one.remove).map((one) => [one.id, one.partOf] as const)]);
  for (const card of cards.filter((one) => !one.remove)) {
    const seen = [card.id];
    for (let at = partOf.get(card.id); at; at = partOf.get(at)) {
      if (seen.includes(at)) throw new PlanRefused(`Cards would be parts of each other in a circle: ${[...seen, at].map((id) => `"${cards.find((one) => one.id === id)?.title ?? board.find((one) => one.id === id)?.title ?? id}"`).join(' is part of ')}.`);
      seen.push(at);
    }
  }
  // The circle is looked for in what the board will be: its cards as the plan leaves them, with the plan's own.
  const merged = [...board.filter((one) => !cards.some((other) => other.id === one.id)).map((one) => ({ id: one.id, after: one.after, title: one.title })), ...cards.filter((one) => !one.remove)];
  const cycle = cycleIn(merged);
  if (cycle) throw new PlanRefused(`The cards would wait on each other in a circle, so none could start: ${cycle.map((id) => `"${merged.find((one) => one.id === id)!.title}"`).join(' waits on ')}. Leave one of them out of what it waits on.`);
  return cards;
}

/**
 * The kinds a plan's [[kind]] tables add to the board: those it does not have yet, each a name, a line on what it is
 * for and a colour of Mythwright's; the board's own and the new, by name, for the cards to be held to.
 */
export function checkKinds(rows: readonly Record<string, unknown>[], board: readonly CardKind[]): { added: CardKind[]; known: string[] } {
  const added: CardKind[] = [];
  for (const row of rows) {
    const name = String(row.name ?? '').trim().toLowerCase();
    if (!/^[a-z][a-z0-9 -]{0,29}$/.test(name)) throw new PlanRefused(`"${name || '(no name)'}" is not a kind's name: a word or two, 30 letters at most.`);
    const colour = String(row.colour ?? row.color ?? 'grey').trim().toLowerCase();
    if (!(KIND_COLOURS as readonly string[]).includes(colour)) throw new PlanRefused(`The kind ${name} has the colour "${colour}"; a kind is drawn in one of ${KIND_COLOURS.join(', ')}.`);
    if (board.some((one) => one.name === name) || added.some((one) => one.name === name)) continue;
    added.push({ name, description: String(row.description ?? '').trim().slice(0, 200), colour });
  }
  return { added, known: [...new Set([...board.map((one) => one.name), ...added.map((one) => one.name)])] };
}

/** The cards that are an epic's parts, by the epic's id. */
export function partsOf(cards: readonly Pick<PlanCard, 'id' | 'partOf'>[]): Map<string, string[]> {
  const parts = new Map<string, string[]>();
  for (const card of cards) if (card.partOf && cards.some((one) => one.id === card.partOf)) parts.set(card.partOf, [...(parts.get(card.partOf) ?? []), card.id]);
  return parts;
}

/** A circle of cards waiting on each other, as ids in order (the first again at the end), or none. */
export function cycleIn(cards: readonly { id: string; after: readonly string[] }[]): string[] | null {
  const by = new Map(cards.map((one) => [one.id, one]));
  const state = new Map<string, 'on' | 'done'>();
  const path: string[] = [];
  const visit = (id: string): string[] | null => {
    if (state.get(id) === 'done') return null;
    if (state.get(id) === 'on') return [...path.slice(path.indexOf(id)), id];
    state.set(id, 'on');
    path.push(id);
    for (const next of by.get(id)?.after ?? []) {
      const found = by.has(next) ? visit(next) : null;
      if (found) return found;
    }
    path.pop();
    state.set(id, 'done');
    return null;
  };
  for (const card of cards) {
    const found = visit(card.id);
    if (found) return found;
  }
  return null;
}

/** Whether `card` waiting on `on` too would make a circle: the circle, or none. */
export function wouldCircle(cards: readonly Pick<PlanCard, 'id' | 'after'>[], card: string, on: string): string[] | null {
  return cycleIn(cards.map((one) => (one.id === card ? { id: one.id, after: [...one.after, on] } : one)));
}

/** Each card's depth: 0 for one that waits on nothing on the board, else one more than the deepest it waits on. */
export function depths(cards: readonly Pick<PlanCard, 'id' | 'after'>[]): Map<string, number> {
  const by = new Map(cards.map((one) => [one.id, one]));
  const depth = new Map<string, number>();
  const of = (id: string, seen: Set<string>): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (seen.has(id)) return 0;
    seen.add(id);
    const after = (by.get(id)?.after ?? []).filter((one) => by.has(one));
    const value = after.length ? Math.max(...after.map((one) => of(one, seen))) + 1 : 0;
    depth.set(id, value);
    return value;
  };
  cards.forEach((one) => of(one.id, new Set()));
  return depth;
}

/** The longest chain of cards from a start to a finish: what decides how long the build takes at the least. */
export function criticalPath(cards: readonly Pick<PlanCard, 'id' | 'after'>[]): string[] {
  if (!cards.length) return [];
  const depth = depths(cards);
  const by = new Map(cards.map((one) => [one.id, one]));
  let end = cards[0]!.id;
  for (const one of cards) if ((depth.get(one.id) ?? 0) > (depth.get(end) ?? 0)) end = one.id;
  const chain: string[] = [];
  for (let at: string | undefined = end; at && !chain.includes(at); ) {
    chain.unshift(at);
    const after: string[] = (by.get(at)?.after ?? []).filter((one) => by.has(one));
    at = after.reduce<string | undefined>((best, one) => (best === undefined || (depth.get(one) ?? 0) > (depth.get(best) ?? 0) ? one : best), undefined);
  }
  return chain;
}

/** The column a board's finished cards are in: its last. */
export const doneColumn = (board: Pick<Board, 'columns'>) => board.columns[board.columns.length - 1] ?? 'done';

/**
 * The cards that can start now: not yet begun (in the board's first two columns), all they wait on done, and not an
 * epic (a card with parts is done as its parts are; it is never worked itself).
 */
export function readyNow(board: Board): string[] {
  const finished = doneColumn(board);
  const done = new Set(board.cards.filter((one) => one.status === finished).map((one) => one.id));
  const first = board.columns.slice(0, 2);
  const epics = partsOf(board.cards);
  return board.cards.filter((one) => !epics.has(one.id) && first.includes(one.status) && one.after.every((id) => done.has(id) || !board.cards.some((card) => card.id === id))).map((one) => one.id);
}

/** The label a card is marked with where the person wants to see a prototype there before work goes past it. */
export const CHECKPOINT = 'checkpoint';

/** Whether a card is a checkpoint. */
export const isCheckpoint = (card: Pick<PlanCard, 'labels'>) => card.labels.includes(CHECKPOINT);

/** A card's lane: its first workstream (a checkpoint's mark is none). */
export const laneOf = (card: Pick<PlanCard, 'labels'>) => card.labels.find((one) => one !== CHECKPOINT) ?? 'other';

export interface Layout {
  nodes: { id: string; x: number; y: number }[];
  lanes: { name: string; y: number; height: number }[];
  milestones: { name: string; x: number; width: number }[];
  width: number;
  height: number;
}

export const CARD_W = 200;
export const CARD_H = 78;
/** The room left of the cards, which each lane's name has to itself: no card and no epic's name comes there. */
export const LANE_NAMES = 136;

/**
 * Each card's column from start to finish: after everything it waits on, and each milestone's cards in columns of
 * their own, after the milestone before (in the order milestones first come); a card of no milestone by what it
 * waits on alone. A milestone waiting on a later one's card stands where that puts it.
 */
export function columns(cards: readonly Pick<PlanCard, 'id' | 'after' | 'milestone'>[]): Map<string, number> {
  const by = new Map(cards.map((one) => [one.id, one]));
  const order: string[] = [];
  for (const card of cards) if (card.milestone && !order.includes(card.milestone)) order.push(card.milestone);
  const start = new Map(order.map((one) => [one, 0]));
  let column = new Map<string, number>();
  for (let round = 0; round <= order.length; round++) {
    column = new Map();
    const of = (id: string, seen: Set<string>): number => {
      const known = column.get(id);
      if (known !== undefined) return known;
      const card = by.get(id)!;
      if (seen.has(id)) return 0;
      seen.add(id);
      const after = card.after.filter((one) => by.has(one));
      const value = Math.max(start.get(card.milestone) ?? 0, ...after.map((one) => of(one, seen) + 1));
      column.set(id, value);
      return value;
    };
    cards.forEach((one) => of(one.id, new Set()));
    let moved = false;
    for (let at = 1; at < order.length; at++) {
      const before = Math.max(...cards.filter((one) => order.indexOf(one.milestone) === at - 1).map((one) => column.get(one.id) ?? 0)) + 1;
      if (before > start.get(order[at]!)!) {
        start.set(order[at]!, before);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return column;
}

/**
 * The plan laid out from start to finish: left to right by its columns, a lane for each workstream (in the order
 * they first come), cards of one lane and column stacked; each milestone a band over the columns its cards stand in.
 */
export function layout(cards: readonly PlanCard[], size = { column: 260, row: 98, lanePad: 34 }): Layout {
  const depth = columns(cards);
  const lanes: string[] = [];
  for (const card of cards) if (!lanes.includes(laneOf(card))) lanes.push(laneOf(card));
  const nodes: Layout['nodes'] = [];
  const laneRows: Layout['lanes'] = [];
  let top = 40;
  for (const lane of lanes) {
    const mine = cards.filter((one) => laneOf(one) === lane);
    const stacked = new Map<number, number>();
    let deepest = 0;
    for (const card of mine) {
      const column = depth.get(card.id) ?? 0;
      const slot = stacked.get(column) ?? 0;
      stacked.set(column, slot + 1);
      deepest = Math.max(deepest, slot + 1);
      nodes.push({ id: card.id, x: LANE_NAMES + column * size.column, y: top + size.lanePad + slot * size.row });
    }
    const height = deepest * size.row + size.lanePad + 16;
    laneRows.push({ name: lane, y: top, height });
    top += height;
  }
  const milestones: Layout['milestones'] = [];
  for (const card of cards) {
    if (!card.milestone || milestones.some((one) => one.name === card.milestone)) continue;
    const columns = cards.filter((one) => one.milestone === card.milestone).map((one) => depth.get(one.id) ?? 0);
    const from = Math.min(...columns);
    milestones.push({ name: card.milestone, x: LANE_NAMES - 12 + from * size.column, width: (Math.max(...columns) - from) * size.column + CARD_W + 24 });
  }
  const width = LANE_NAMES + 24 + Math.max(0, ...[...depth.values()]) * size.column + CARD_W;
  return { nodes, lanes: laneRows, milestones, width, height: top + 8 };
}

/** What a plan written did to the board, in a few words. */
export function planChange(written: readonly Written[], board: readonly PlanCard[]): string {
  const said: string[] = [];
  const added = written.filter((one) => !one.there && !one.remove);
  if (added.length) said.push(`added ${added.length} card${added.length === 1 ? '' : 's'}`);
  const changed = written.filter((one) => one.there && !one.remove && differs(one, board.find((card) => card.id === one.id)!));
  if (changed.length) said.push(`changed ${changed.map((one) => `"${one.title}"`).join(', ')}`);
  const removed = written.filter((one) => one.there && one.remove);
  if (removed.length) said.push(`took away ${removed.map((one) => `"${one.title}"`).join(', ')}`);
  return said.join('; ') || 'nothing that changes the board';
}

/** Whether a written card says anything other than the board's card does. */
export function differs(written: Written, card: PlanCard): boolean {
  return (
    written.title !== card.title ||
    written.kind !== card.kind ||
    written.priority !== card.priority ||
    written.milestone !== card.milestone ||
    written.done !== card.done ||
    written.labels.join(',') !== card.labels.join(',') ||
    written.partOf !== card.partOf ||
    written.after.join(',') !== card.after.join(',')
  );
}

/** A board written as plan.toml: a [[card]] each, with Mythwright's ids, as `plan write` reads it back. */
export function writePlan(board: Board): string {
  const lines = [
    `# The build plan: the cards of Mythwright project ${board.project}'s board, each with its id there. Change one by`,
    '# its id, add one with an id of your own (or none), take one away with remove = true; cards left out stay as they are.',
    `# The board's kinds: ${board.kinds.map((one) => one.name).join(', ')}; add one with a [[kind]] (name, description, colour).`,
    '',
  ];
  for (const card of board.cards) {
    lines.push('[[card]]', `id = ${tomlValue(card.id)}`, `title = ${tomlValue(card.title)}`, `kind = ${tomlValue(card.kind)}`, `priority = ${tomlValue(card.priority)}`);
    lines.push(`labels = ${tomlValue(card.labels)}`, `after = ${tomlValue(card.after)}`);
    if (card.partOf) lines.push(`part_of = ${tomlValue(card.partOf)}`);
    lines.push(`milestone = ${tomlValue(card.milestone)}`, `done = ${tomlValue(card.done)}`, `# in ${card.status}`, '');
  }
  return lines.join('\n');
}

/** A plan.toml read into its [[card]] rows for checkPlan and its [[kind]] rows for checkKinds, or a sentence saying which line is wrong. */
export function readPlan(text: string, file = 'plan.toml'): { cards: Row[]; kinds: Row[]; project: Row | null } {
  let read;
  try {
    read = readToml(text, file);
  } catch (error) {
    throw new PlanRefused(error instanceof Error ? error.message : String(error));
  }
  const rows = read.arrays.card ?? [];
  if (!rows.length) throw new PlanRefused(`${file} has no [[card]]; write a [[card]] with a title for each piece of work.`);
  return { cards: rows, kinds: read.arrays.kind ?? [], project: read.tables.project ?? null };
}
