// The wait before approval (argofab-79), the longest of the interview: the workspace taking shape, as a drawn window whose
// parts come in as each is done, beside the list of what is being made, each thing waiting, being made or done. What is
// done is opened and read at once; the spec's sections as a draft, which nothing approves. All of it is what has
// arrived (shared/shaping.ts), and what the agent's own list says it is at; nothing else is said to be under way.

import type { ComponentChildren } from 'preact';
import type { Entry, Folded } from '../shared/session.ts';
import type { Item } from '../shared/shaping.ts';
import { draftText, itemsOf } from '../shared/shaping.ts';
import { isApproval, SPEC_SECTIONS } from '../shared/steps.ts';
import { aboutSaid, clockSaid, usual } from '../shared/waiting.ts';
import type { Told } from './live.ts';
import { shown as addressed } from './live.ts';
import { Markdown } from './markdown.tsx';
import { NudgeCopy } from './unheard.tsx';
import { choose } from './views.ts';

/** Whether the spec is out and the agent still at the rest of it: the prototype, its pictures, the plan. */
export const stillMaking = (told: Told): boolean => Boolean(told.progress?.rest && told.working);

/** The list as the page is told it. */
function itemsNow(told: Told): Item[] {
  const session = told.session!;
  const state = session.state;
  const begun = session.entries.findLast((one) => one.kind === 'step' && isApproval(state.steps.find((step) => step.id === one.step)))?.seq ?? state.spec?.seq ?? Infinity;
  return itemsOf({ draft: told.progress.draft, spec: state.spec?.text ?? null, figures: told.progress.figures, prototype: (state.prototype?.seq ?? -1) > begun, cards: state.plan ? (told.making?.board?.cards.length ?? 0) : null, tasks: told.progress.tasks });
}

/** A thing that is done, gone to: a section of the spec at its heading, or its view. */
function read(item: Item): void {
  choose(item.kind === 'prototype' ? 'prototype' : item.kind === 'plan' ? 'plan' : 'spec');
  if (item.kind === 'section') requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`#pane-spec [data-section="${CSS.escape(item.id)}"]`)?.scrollIntoView({ block: 'start' })));
}

const SAYS = { waiting: 'Waiting', doing: 'Being made', done: 'Done' } as const;

export function Shaping({ told, state, sent, gone, now }: { told: Told; state: Folded; entries: readonly Entry[]; sent: Entry | null; gone: boolean; now: number }) {
  const agent = told.agent?.name ?? 'Your agent';
  const { before } = told.progress;
  const items = itemsNow(told);
  const sections = items.filter((one) => one.kind === 'section');
  const rest = items.filter((one) => one.kind !== 'section');
  const been = sent ? Math.max(0, now - Date.parse(sent.at)) : 0;
  const often = usual(before) ?? before.at(-1) ?? null;
  const done = sections.filter((one) => one.stands === 'done').length;
  const line = (one: Item): ComponentChildren => (
    <li key={one.id} class={`shape-item is-${one.stands}`}>
      <button type="button" disabled={one.stands !== 'done'} onClick={() => read(one)}>
        <span class="shape-mark" aria-hidden="true">
          {one.stands === 'done' ? '\u2713' : ''}
        </span>
        <span class="shape-name">{one.name}</span>
        <span class="shape-said">{one.said ?? SAYS[one.stands]}</span>
      </button>
    </li>
  );
  return (
    <div class="waiting shaping" aria-live="off">
      <div class="shape-head">
        <h1 class="shape-title">
          <span role="status">{gone ? `${agent} isn't listening.` : 'Putting your workspace together'}</span>
        </h1>
        <p class="wait-time">
          {gone ? (
            <>
              What has arrived is kept, and it carries on from there. <NudgeCopy />
            </>
          ) : (
            <>
              This may take a few minutes. You can leave this open; we'll tell you when it is ready. <span class="wait-clock">{clockSaid(been)}</span> so far{often !== null && `; it took ${aboutSaid(often)} ${before.length < 3 ? 'last time' : 'as a rule'}`}.
            </>
          )}
        </p>
      </div>
      <div class="shape-body">
        <Window told={told} state={state} items={items} />
        <div class="shape-list">
          {done < sections.length && (
            <h2 class="wait-title">
              The spec <span class="wait-of">{`${done} of ${sections.length}`}</span>
            </h2>
          )}
          {/* Done whole, it is one line, gone to as the rest are; what is being made is what is in sight. */}
          {done < sections.length && <ul>{sections.map(line)}</ul>}
          <ul class={done < sections.length ? 'shape-rest' : ''}>
            {done === sections.length && line({ id: 'spec', name: 'The spec', kind: 'spec', stands: 'done', said: `${done} sections` })}
            {rest.map(line)}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** The colours the person set last on a picture or the prototype, which the drawn window wears. */
function worn(state: Folded): Record<string, string> {
  const last = Object.values(state.palettes).sort((a, b) => a.seq - b.seq).at(-1)?.colours ?? [];
  const of = (name: RegExp) => last.find((one) => name.test(one.name))?.value;
  const all = { '--shape-ground': of(/^(background|ground)$/i), '--shape-ink': of(/^(text|ink)$/i), '--shape-accent': of(/^accent$/i) };
  return Object.fromEntries(Object.entries(all).filter((one): one is [string, string] => Boolean(one[1])));
}

/** The workspace drawn: the spec a page that fills in, the prototype itself in the middle, its pictures and the plan's
 *  cards under it. A drawing of what the list beside it says in words, and so silent to a screen reader. */
function Window({ told, state, items }: { told: Told; state: Folded; items: Item[] }) {
  const session = told.session!;
  const at = (kind: Item['kind']) => items.find((one) => one.kind === kind);
  const sections = items.filter((one) => one.kind === 'section');
  const text = (name: string) => told.progress.draft.sections.find((one) => one.heading === name)?.text.length ?? 400;
  const prototype = state.prototype;
  const figures = told.progress.figures;
  const cards = told.making?.board?.cards ?? [];
  const columns = [0, 1, 2].map((column) => cards.filter((_, nth) => nth % 3 === column).slice(0, 4));
  return (
    <div class="shape-window" aria-hidden="true" style={worn(state)}>
      <div class="shape-bar">
        <span>{state.title?.text ?? told.progress.draft.title}</span>
      </div>
      <div class="shape-page">
        {(sections.length ? sections : SPEC_SECTIONS.map((name) => ({ id: name, name, stands: 'waiting' as const }))).slice(0, 14).map((one) => (
          <div key={one.id} class={`shape-section is-${one.stands}`}>
            <i />
            {Array.from({ length: one.stands === 'done' ? Math.max(1, Math.min(4, Math.round(text(one.name) / 180))) : 2 }, (_, line) => (
              <b key={line} />
            ))}
          </div>
        ))}
      </div>
      <div class={`shape-stage is-${at('prototype')?.stands ?? 'waiting'}`}>
        {at('prototype')?.stands === 'done' && prototype ? (
          <iframe class="arrive" title="" tabIndex={-1} src={addressed(`/prototype/${session.id}/${prototype.version}`, 'frames')} sandbox="allow-scripts" referrerpolicy="no-referrer" />
        ) : (
          <div class="shape-outline">
            <i />
            <i />
            <i />
            <i />
          </div>
        )}
      </div>
      <div class="shape-figures">
        {figures.slice(0, 3).map((name) => (
          <img key={name} class="arrive" alt="" src={addressed(`/api/figures/${session.id}/1/${encodeURIComponent(name)}?at=shape-${told.figured?.[`1/${name}`] ?? 0}`)} />
        ))}
        {at('figures') && Array.from({ length: Math.max(0, 3 - figures.length) }, (_, nth) => <span key={nth} />)}
      </div>
      <div class="shape-board">
        {columns.map((column, nth) => (
          <div key={nth}>
            {column.map((card) => (
              <span key={card.id} class="arrive" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Design before the spec is whole: the sections there are, to be read, and no verdict on them. */
export function DraftSpec({ told }: { told: Told }) {
  const session = told.session!;
  const { draft, figures } = told.progress;
  return (
    <div class="spec">
      <p class="shape-draft" role="status">
        A draft: {draft.sections.length} {draft.sections.length === 1 ? 'section' : 'sections'} so far, for you to read. You approve it once it is whole.
      </p>
      <div class="spec-page">
        <Markdown
          source={draftText(draft)}
          resolve={(src) => {
            const name = src.split('/').pop() ?? '';
            return figures.includes(name) ? addressed(`/api/figures/${session.id}/1/${encodeURIComponent(name)}?at=draft-${told.figured?.[`1/${name}`] ?? 0}`) : null;
          }}
        />
      </div>
    </div>
  );
}
