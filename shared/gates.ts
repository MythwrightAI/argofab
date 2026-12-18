// What Build sets going, and where it waits for the person (argofab-130, decision 0052). Build sets the whole plan going:
// every card but the epics goes to the column the team takes cards from, where Mythwright holds each until what it waits
// on is done. A gate holds back what comes after it until the person says go on: a checkpoint, what waits on it however
// far down the plan; the end of a milestone, where the team says the person approves each, the milestones after it. An
// epic is moved to Done once its parts are, which Mythwright does not do yet (mythwright-1661), so what waits on it can
// start. Each card is moved once: one the person puts back in Backlog stays there. Pure.

import type { Board, PlanCard } from './plan.ts';
import { doneColumn, isCheckpoint, partsOf } from './plan.ts';

export interface Gate {
  /** `card:<id>` for a checkpoint, `milestone:<name>` for the end of a milestone. */
  id: string;
  kind: 'checkpoint' | 'milestone';
  name: string;
  /** The checkpoint is done, or every card of the milestone. */
  done: boolean;
  passed: boolean;
  /** The cards it holds back, in the plan's order. */
  holds: string[];
}

export interface Going {
  /** The gates the person went on from. */
  passed: readonly string[];
  /** Whether the end of a milestone holds what comes after it. */
  milestones: boolean;
  /** The cards the panel moved before: never moved again. */
  released: readonly string[];
}

/** Everything a card waits on, however far back: what it waits on, what the epics it is part of wait on, and each part of
 *  an epic it waits on. */
function waitsOn(board: Board): (id: string) => Set<string> {
  const by = new Map(board.cards.map((one) => [one.id, one]));
  const parts = partsOf(board.cards);
  const known = new Map<string, Set<string>>();
  const direct = (card: PlanCard): string[] => {
    const own = [...card.after];
    for (let up = by.get(card.partOf); up; up = by.get(up.partOf)) own.push(...up.after);
    return own.flatMap((one) => [one, ...allParts(one)]);
  };
  const allParts = (id: string): string[] => (parts.get(id) ?? []).flatMap((one) => [one, ...allParts(one)]);
  const of = (id: string, seen = new Set<string>()): Set<string> => {
    const had = known.get(id);
    if (had) return had;
    const all = new Set<string>();
    const card = by.get(id);
    if (card && !seen.has(id)) {
      seen.add(id);
      for (const one of direct(card).filter((each) => by.has(each))) {
        all.add(one);
        for (const further of of(one, seen)) all.add(further);
      }
    }
    known.set(id, all);
    return all;
  };
  return of;
}

/** The plan's gates, in its order: each checkpoint, then the end of each milestone but the last, where milestones hold. */
export function gatesOf(board: Board, passed: readonly string[], milestones: boolean): Gate[] {
  const finished = doneColumn(board);
  const epics = partsOf(board.cards);
  const worked = board.cards.filter((one) => !epics.has(one.id));
  const before = waitsOn(board);
  const gates: Gate[] = board.cards.filter(isCheckpoint).map((one) => ({
    id: `card:${one.id}`,
    kind: 'checkpoint',
    name: one.title,
    done: one.status === finished,
    passed: passed.includes(`card:${one.id}`),
    holds: worked.filter((each) => before(each.id).has(one.id)).map((each) => each.id),
  }));
  if (milestones) {
    const order = [...new Set(board.cards.map((one) => one.milestone).filter(Boolean))];
    order.forEach((name, at) => {
      const own = worked.filter((one) => one.milestone === name);
      gates.push({
        id: `milestone:${name}`,
        kind: 'milestone',
        name,
        done: own.length > 0 && own.every((one) => one.status === finished),
        passed: passed.includes(`milestone:${name}`),
        holds: worked.filter((one) => order.indexOf(one.milestone) > at).map((one) => one.id),
      });
    });
  }
  return gates.filter((one) => one.holds.length);
}

/** The gates done and waiting for the person to go on. */
export const waiting = (board: Board, passed: readonly string[], milestones: boolean): Gate[] => gatesOf(board, passed, milestones).filter((one) => one.done && !one.passed);

/** The cards to move to where the team takes them now: in the board's first column, no epic, never moved before, and held
 *  back by no gate the person has not gone on from. */
export function toRelease(board: Board, { passed, milestones, released: before }: Going): string[] {
  const epics = partsOf(board.cards);
  const held = new Set(gatesOf(board, passed, milestones).filter((one) => !one.passed).flatMap((one) => one.holds));
  return board.cards.filter((one) => one.status === board.columns[0] && !epics.has(one.id) && !before.includes(one.id) && !held.has(one.id)).map((one) => one.id);
}

/** The epics whose parts are all done and that are not done themselves. */
export function epicsDone(board: Board): string[] {
  const finished = doneColumn(board);
  const by = new Map(board.cards.map((one) => [one.id, one]));
  return [...partsOf(board.cards)].filter(([id, parts]) => by.get(id)!.status !== finished && parts.every((one) => by.get(one)?.status === finished)).map(([id]) => id);
}

/** The cards the panel moved, from the session's entries: those Build started with, and each moved after. */
export const released = (entries: readonly { kind: string; cards?: readonly string[] }[]): string[] => entries.flatMap((one) => (one.kind === 'building' || one.kind === 'released' ? [...(one.cards ?? [])] : []));
