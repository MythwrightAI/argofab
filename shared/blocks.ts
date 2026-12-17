// The plan's top layer (argofab-116, decision 0049): its building blocks, the cards nothing else holds, each with its
// state in words a person reads; how many there should be, as the person's setting says (3 to 9 unless they change it);
// and a plan written with none, shown one block for each workstream. Plain values and pure functions: nothing here
// knows how the board is read or drawn.

import type { PlanCard } from './plan.ts';
import { laneOf } from './plan.ts';

/** How many building blocks a plan's top should have, at least and at most; null where the person turned it off. */
export interface BlocksRange {
  least: number;
  most: number;
}

/** The usual range, as `plan_blocks` in settings.toml is written the first time. */
export const BLOCKS_USUAL = '3-9';

/** The setting as written ("3-9", or "off"), or a sentence saying what it may be. */
export function readBlocks(said: string): BlocksRange | null {
  const text = said.trim().toLowerCase();
  if (text === 'off') return null;
  const found = text.match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
  if (!found || Number(found[1]) < 1 || Number(found[1]) > Number(found[2])) throw new Error(`plan_blocks is "${said}"; write it as two numbers, the least and the most, as "${BLOCKS_USUAL}", or "off".`);
  return { least: Number(found[1]), most: Number(found[2]) };
}

/** What a block is, in words: by its parts where it has some, else by where it stands itself. */
export type BlockState = 'Not begun' | 'Being built' | 'In review' | 'Done';

/** Where a card stands, by the board's columns: the first two are waiting, the last done, one called review is review. */
function standing(status: string, columns: readonly string[]): 'waiting' | 'working' | 'review' | 'done' {
  const at = columns.indexOf(status);
  if (columns.length && at === columns.length - 1) return 'done';
  if (/review/i.test(status)) return 'review';
  return at >= 0 && at < Math.min(2, columns.length - 1) ? 'waiting' : 'working';
}

export function blockState(statuses: readonly string[], columns: readonly string[]): BlockState {
  const each = statuses.map((one) => standing(one, columns));
  if (each.length && each.every((one) => one === 'done')) return 'Done';
  if (each.includes('review')) return 'In review';
  if (each.some((one) => one === 'working' || one === 'done')) return 'Being built';
  return 'Not begun';
}

/** The id a workstream's block is given where a plan was written with none: never a card's (an id has no colon). */
export const WORKSTREAM = 'workstream:';
export const isWorkstream = (id: string) => id.startsWith(WORKSTREAM);

/** A workstream's name as a person reads it: `level-editing` is Level editing; `other` is Everything else. */
export const workstreamTitle = (lane: string) => (lane === 'other' ? 'Everything else' : `${lane.charAt(0).toUpperCase()}${lane.slice(1)}`.replace(/[-_]+/g, ' '));

/**
 * The cards as the top layer shows them. Where no card is part of another, there are more than `most` of them and
 * they are in two workstreams or more, each workstream is a block of its own, the cards its parts; `grouped` says so.
 * Otherwise the cards as they are. The blocks made are no cards of the board: `isWorkstream` tells them apart.
 */
export function blocksShown(cards: readonly PlanCard[], range: BlocksRange | null): { cards: PlanCard[]; grouped: boolean } {
  const lanes = [...new Set(cards.map(laneOf))];
  if (!range || cards.some((one) => one.partOf) || cards.length <= range.most || lanes.length < 2) return { cards: [...cards], grouped: false };
  const blocks: PlanCard[] = lanes.map((lane) => ({ id: `${WORKSTREAM}${lane}`, title: workstreamTitle(lane), kind: '', priority: 'normal', labels: [], after: [], milestone: '', done: '', status: '', partOf: '' }));
  return { cards: [...blocks, ...cards.map((one) => ({ ...one, partOf: `${WORKSTREAM}${laneOf(one)}` }))], grouped: true };
}

/**
 * What the agent is told where the plan's top is not what the person's setting asks: one sentence, and the plan kept
 * all the same (the owner, 2026-12-16: a default, not a hard rule). Null where it fits, or the setting is off.
 */
export function blocksNote(cards: readonly Pick<PlanCard, 'id' | 'partOf'>[], range: BlocksRange | null): string | null {
  if (!range || !cards.length) return null;
  const top = cards.filter((one) => !one.partOf).length;
  if (top >= range.least && top <= range.most) return null;
  return `The plan has ${top} card${top === 1 ? '' : 's'} at its top; the person's setting asks for ${range.least} to ${range.most} building blocks there, each a big part of the editor a person would name, with every other card part of one (part_of). Group them so unless there is a reason not to, and say the reason.`;
}
