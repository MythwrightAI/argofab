// What Chat's stage says once the spec is approved and no question is open (argofab-128): that the plan comes next or is
// there, and after Build how far its cards are. Counted from the board as Mythwright says it, and nothing promised: that
// a card is under way is said where one is, never because Build was pressed. Pure, and tested alone.

import type { Board } from './plan.ts';
import { doneColumn, partsOf, readyNow } from './plan.ts';
import type { BuildStands } from './work.ts';
import type { Gate } from './gates.ts';

export interface After {
  title: string;
  sub: string;
  /** Whether Build's button is beside it (Stop or Start once it was pressed), and the way to the Plan. */
  build: boolean;
  plan: boolean;
  /** A gate is done and waits for the person to go on (argofab-130). */
  goOn?: boolean;
}

const cards = (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`;
const UNREAD = 'cannot be read just now. The Plan says why, and what to do.';

/** How far a build is: the cards that are worked, so an epic counts by its parts and never itself. */
export function progressOf(board: Board): { done: number; under: number; of: number } {
  const epics = partsOf(board.cards);
  const worked = board.cards.filter((one) => !epics.has(one.id));
  return { done: worked.filter((one) => one.status === doneColumn(board)).length, under: worked.filter((one) => board.columns.slice(2, -1).includes(one.status)).length, of: worked.length };
}

export function afterApproval({ board, error, building, work, waits = null }: { board: Board | null; /** Why the board cannot be read. */ error: string | null; building: boolean; /** Whether it is stopped, where Mythwright can. */ work: BuildStands | null; /** The gate that waits for the person, where one does. */ waits?: Gate | null }): After {
  if (!building) {
    if (error && !board) return { title: 'Approved.', sub: `The plan ${UNREAD}`, build: false, plan: true };
    if (!board?.cards.length) return { title: 'Approved.', sub: 'The plan comes next: cards on a board, for you to look over before anything is built.', build: false, plan: false };
    return { title: 'Approved.', sub: `The plan is on its board, and ${cards(readyNow(board).length)} can start now. Nothing starts until you press Build.`, build: true, plan: true };
  }
  const title = work?.stopped ? 'The build is stopped.' : 'The build has started.';
  if (!board) return { title, sub: error ? `Its board ${UNREAD}` : 'Reading its board…', build: Boolean(work), plan: true };
  const { done, under, of } = progressOf(board);
  if (waits) {
    const held = `${cards(waits.holds.length)} wait${waits.holds.length === 1 ? 's' : ''} for you`;
    const sub = waits.kind === 'checkpoint' ? `The checkpoint is done, and ${held}. Look at what was made, then go on.` : `Every card of ${waits.name} is done, and ${held}. Look at what was made, then go on.`;
    return { title: `Waiting for you: ${waits.name}.`, sub, build: Boolean(work), plan: true, goOn: true };
  }
  if (of && done === of) {
    const count = of < board.cards.length ? `${cards(done)} completed, counting each epic by its parts.` : '';
    return { title: 'Every card is done.', sub: `${count} Ask your agent for changes.`.trim(), build: false, plan: true };
  }
  const far = done ? `${done} of ${cards(of)} ${done === 1 ? 'is' : 'are'} done` : `None of its ${cards(of)} is done yet`;
  return { title, sub: work?.stopped ? `${far}. Start goes on from where it was.` : `${far}, and ${under || 'none'} ${under > 1 ? 'are' : 'is'} under way.`, build: Boolean(work), plan: true };
}
