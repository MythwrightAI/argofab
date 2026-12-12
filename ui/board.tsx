// The plan as a board: Mythwright's columns in order, Backlog first, each card where Mythwright says it is. A card
// is dragged to another column, or moved with Alt and an arrow, and Mythwright moves it; Enter (or a click) opens it
// to edit. Cards may be grouped in each column by kind or by workstream.

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Board, PlanCard } from '../shared/plan.ts';
import { laneOf } from '../shared/plan.ts';
import type { Grouping, Marks } from './plan.tsx';
import { Chips, columnName } from './plan.tsx';

interface Props {
  board: Board;
  cards: PlanCard[];
  marks: Marks;
  grouping: Grouping;
  edit: (id: string) => void;
  act: (body: Record<string, unknown>) => Promise<boolean>;
  pinned: (card: PlanCard, face: ComponentChildren) => ComponentChildren;
}

export function BoardView({ board, cards, marks, grouping, edit, act, pinned }: Props) {
  const [over, setOver] = useState<string | null>(null);
  const title = (id: string) => board.cards.find((one) => one.id === id)?.title ?? id;
  const groupOf = (card: PlanCard) => (grouping === 'kind' ? card.kind || 'other' : grouping === 'lane' ? laneOf(card) : grouping === 'epic' ? (card.partOf ? title(card.partOf) : marks.parts.has(card.id) ? card.title : 'No epic') : '');
  const move = (card: PlanCard, by: number) => {
    const to = board.columns[board.columns.indexOf(card.status) + by];
    if (to) void act({ id: card.id, status: to }).then(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(`.plan-card[data-card="${card.id}"]`)?.focus()));
  };
  return (
    <div class="plan-board" role="list" aria-label="The board's columns">
      {board.columns.map((column) => {
        const mine = cards.filter((one) => one.status === column);
        const order = board.kinds.map((one) => one.name);
        const groups = grouping === 'none' ? [''] : [...new Set(mine.map(groupOf))].sort((a, b) => (grouping === 'kind' ? order.indexOf(a) - order.indexOf(b) : grouping === 'epic' ? Number(a === 'No epic') - Number(b === 'No epic') : 0));
        return (
          <section
            key={column}
            class={`plan-column ${over === column ? 'is-over' : ''}`}
            role="listitem"
            aria-label={`${columnName(column)}, ${mine.length} cards`}
            onDragOver={(event) => {
              event.preventDefault();
              setOver(column);
            }}
            onDragLeave={() => setOver((was) => (was === column ? null : was))}
            onDrop={(event) => {
              event.preventDefault();
              setOver(null);
              const id = event.dataTransfer?.getData('text/plain');
              const card = board.cards.find((one) => one.id === id);
              if (card && card.status !== column) void act({ id: card.id, status: column });
            }}
          >
            <h3 class="plan-column-head">
              {columnName(column)} <span class="dim">{mine.length}</span>
            </h3>
            <div class="plan-column-cards">
              {groups.map((group) => (
                <div key={group} class="plan-group-cards">
                  {group && <h4 class="plan-group-head">{group}</h4>}
                  {mine
                    .filter((one) => groupOf(one) === group)
                    .map((card) => (
                      <div key={card.id} class="plan-card-holder">
                        {pinned(
                          card,
                          <div
                            class={`plan-card ${marks.done.has(card.id) ? 'is-done' : ''} ${marks.parts.has(card.id) ? 'is-epic' : ''}`}
                            data-card={card.id}
                            tabIndex={0}
                            role="button"
                            aria-label={`${card.title}, ${card.kind || 'card'}, ${card.priority}${marks.ready.has(card.id) ? ', can start now' : ''}`}
                            draggable
                            onDragStart={(event) => event.dataTransfer?.setData('text/plain', card.id)}
                            onClick={() => edit(card.id)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                                edit(card.id);
                              } else if (event.altKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
                                event.preventDefault();
                                event.stopPropagation();
                                move(card, event.key === 'ArrowRight' ? 1 : -1);
                              }
                            }}
                          >
                            <Chips card={card} marks={marks} />
                            <span class="plan-card-title">{card.title}</span>
                            <span class="plan-card-meta">
                              {card.labels.map((one) => (
                                <span key={one} class="plan-label">
                                  {one}
                                </span>
                              ))}
                              {card.milestone && <span class="plan-milestone">{card.milestone}</span>}
                            </span>
                            {card.after.length > 0 && <span class="plan-waits">waits on {card.after.map(title).join(', ')}</span>}
                            {card.partOf && <span class="plan-part">part of {title(card.partOf)}</span>}
                            {marks.parts.has(card.id) && <Parts parts={marks.parts.get(card.id)!} board={board} marks={marks} />}
                          </div>,
                        )}
                      </div>
                    ))}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** An epic's parts on its card: how many are done, and each by its title. */
function Parts({ parts, board, marks }: { parts: string[]; board: Board; marks: Marks }) {
  const done = parts.filter((id) => marks.done.has(id)).length;
  return (
    <span class="plan-parts">
      <span class="plan-parts-count">
        {done} of {parts.length} parts done
      </span>
      <span class="plan-parts-bar" aria-hidden="true">
        <span style={{ width: `${(done / parts.length) * 100}%` }} />
      </span>
      {parts.map((id) => (
        <span key={id} class={`plan-parts-one ${marks.done.has(id) ? 'is-done' : ''}`}>
          {board.cards.find((one) => one.id === id)?.title ?? id}
        </span>
      ))}
    </span>
  );
}
