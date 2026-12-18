// What Chat's stage says once the spec is approved and no question is open (argofab-128): that the plan comes next or is
// there, and after Build how far its cards are. Counted from the board as Mythwright says it, and nothing promised: that
// a card is under way is said where one is, never because Build was pressed. Pure, and tested alone.

import type { Board } from './plan.ts';
import { doneColumn, partsOf, readyNow } from './plan.ts';

export interface After {
  title: string;
  sub: string;
  /** Whether Build is offered beside it, and the way to the Plan. */
  build: boolean;
  plan: boolean;
}

const cards = (count: number) => `${count} ${count === 1 ? 'card' : 'cards'}`;
const UNREAD = 'cannot be read just now. The Plan says why, and what to do.';

export function afterApproval({ board, error, building }: { board: Board | null; /** Why the board cannot be read. */ error: string | null; building: boolean }): After {
  if (!building) {
    if (error && !board) return { title: 'Approved.', sub: `The plan ${UNREAD}`, build: false, plan: true };
    if (!board?.cards.length) return { title: 'Approved.', sub: 'The plan comes next: cards on a board, for you to look over before anything is built.', build: false, plan: false };
    return { title: 'Approved.', sub: `The plan is on its board, and ${cards(readyNow(board).length)} can start now. Nothing starts until you press Build.`, build: true, plan: true };
  }
  const title = 'The build has started.';
  if (!board) return { title, sub: error ? `Its board ${UNREAD}` : 'Reading its board…', build: false, plan: true };
  // An epic is done as its parts are, and never worked itself.
  const epics = partsOf(board.cards);
  const worked = board.cards.filter((one) => !epics.has(one.id));
  const done = worked.filter((one) => one.status === doneColumn(board)).length;
  const under = worked.filter((one) => board.columns.slice(2, -1).includes(one.status)).length;
  if (worked.length && done === worked.length) return { title: 'Every card is done.', sub: `All ${cards(done)} of the plan are done. What should change, write to your agent.`, build: false, plan: true };
  const far = done ? `${done} of ${cards(worked.length)} ${done === 1 ? 'is' : 'are'} done` : `None of its ${cards(worked.length)} is done yet`;
  return { title, sub: `${far}, and ${under || 'none'} ${under > 1 ? 'are' : 'is'} under way.`, build: false, plan: true };
}
