// A session's views behind one segmented pill at the top centre, level with the header: Chat (the interview's
// slides), Design (the spec as it builds up) and Prototype, always there from the first message on, and, once the
// spec is approved, the Plan, the Setup and the Team. Views of one session, not documents: chosen, never closed or
// moved. One not ready yet is dim, says when it will come in its tooltip, and cannot be chosen; it comes alive the
// moment it exists. Each segment has its icon, its name, the version where there is one and a dot where something
// arrived that the person has not looked at. It is a tablist: Ctrl/Cmd+1 to 6 (Alt in a browser that keeps
// Ctrl+number for its own tabs) choose a view, and the arrow keys move along it when it has the keyboard.

import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { Told } from './live.ts';
import { useFollowing } from './live.ts';
import type { ViewId } from './views.ts';
import { choose, chosenView, isNew, listenViews } from './views.ts';
import { Glide } from '../../moonglass/src/preact/index.ts';

const ICONS: Record<ViewId, string> = {
  interview: 'M4 5h16v10H9l-5 4z',
  spec: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  prototype: 'M4 5h16v14H4zM4 9h16M9 9v10',
  devtools: 'M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12',
  plan: 'M3 5h5v5H3zM16 5h5v5h-5zM9.5 14h5v5h-5zM8 7.5h8M18.5 10v3l-4 3.5M5.5 10v3l4 3.5',
  setup: 'M9.9 2.7h4.2l0.6 2.7 1.65 0.9 2.55 -0.9 2.1 3.6 -1.95 1.8v2.4l1.95 1.8 -2.1 3.6 -2.55 -0.9 -1.65 0.9 -0.6 2.7H9.9l-0.6 -2.7 -1.65 -0.9 -2.55 0.9L3 15l1.95 -1.8V10.8L3 9l2.1 -3.6 2.55 0.9 1.65 -0.9zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0 -6z',
  team: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 3-5 6-5s6 2 6 5M16 11a2.5 2.5 0 1 0 0-5M18 14c2 .5 3 2 3 5',
};

export const VIEW_NAMES: Record<ViewId, string> = { interview: 'Chat', spec: 'Design', prototype: 'Prototype', devtools: 'Developer tools', plan: 'Plan', setup: 'Setup', team: 'Team' };

/** What a view not ready yet waits for, said in its tooltip. */
const NOT_YET: Partial<Record<ViewId, string>> = {
  spec: 'The design appears once your agent writes the spec',
  prototype: 'The prototype appears once your agent starts one',
};

/** Each view's key, as the ? sheet shows them. */
const VIEW_KEYS: Record<ViewId, string> = { interview: 'Alt+1', spec: 'Alt+2', prototype: 'Alt+3', devtools: 'Alt+7', plan: 'Alt+4', setup: 'Alt+5', team: 'Alt+6' };

function Icon({ view }: { view: ViewId }) {
  return (
    <svg class="segment-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[view]} />
    </svg>
  );
}

export function Segments({ told, views }: { told: Told; views: ViewId[] }) {
  useFollowing(listenViews, chosenView);
  const holder = useRef<HTMLDivElement>(null);
  const state = told.session?.state;
  const now = chosenView();
  const available = (view: ViewId) => (view === 'spec' ? Boolean(state?.spec || told.progress?.draft.sections.length) : view === 'prototype' ? Boolean(state?.prototype) : view === 'plan' ? Boolean(told.making) : view === 'team' ? Boolean(state?.plan || state?.team) : view === 'setup' ? Boolean(state?.phase === 'approved' || state?.setup) : true);
  const cards = told.making?.board?.cards.length ?? 0;
  // No version marks (argofab-57): a version is said where it is chosen, beside the spec and the prototype; the plan's
  // count of cards stays, which is no version.
  const badge = (view: ViewId) => (view === 'plan' && cards ? String(cards) : '');
  const onKeyDown = (event: KeyboardEvent) => {
    const open = views.filter(available);
    const here = open.indexOf(now);
    const to = { ArrowRight: here + 1, ArrowLeft: here - 1, Home: 0, End: open.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = open[(to + open.length) % open.length]!;
    choose(next);
    requestAnimationFrame(() => holder.current?.querySelector<HTMLElement>(`#seg-${next}`)?.focus());
  };
  return (
    <div class="segments" role="tablist" aria-label="Views of this session" ref={holder} onKeyDown={onKeyDown}>
      <Glide class="glide" />
      {views.map((view) => {
        const selected = view === now;
        const fresh = isNew(view);
        return (
          <button
            key={view}
            id={`seg-${view}`}
            role="tab"
            data-no-drag
            aria-selected={selected}
            aria-controls={`pane-${view}`}
            class={`segment ${available(view) ? '' : 'is-dim'}`}
            tabIndex={selected ? 0 : -1}
            aria-disabled={available(view) ? undefined : 'true'}
            data-tip={available(view) ? VIEW_NAMES[view] : NOT_YET[view] ?? `No ${VIEW_NAMES[view].toLowerCase()} yet`}
            data-tip-key={available(view) ? VIEW_KEYS[view] : undefined}
            aria-keyshortcuts={VIEW_KEYS[view]}
            onClick={() => available(view) && choose(view)}
          >
            <Icon view={view} />
            <span class="segment-name">{VIEW_NAMES[view]}</span>
            {badge(view) && <span class="segment-badge">{badge(view)}</span>}
            {fresh && <span class="segment-dot" role="img" aria-label="something new" />}
          </button>
        );
      })}
    </div>
  );
}

/** One view's panel: drawn always, so it keeps its place and scroll, and shown while its segment is chosen. */
export function Pane({ view, children }: { view: ViewId; children: ComponentChildren }) {
  useFollowing(listenViews, chosenView);
  return (
    <div class="pane" id={`pane-${view}`} role="tabpanel" aria-labelledby={`seg-${view}`} hidden={chosenView() !== view}>
      {children}
    </div>
  );
}

/**
 * The head over the session's views: the segmented control, on the same centre axis as the view below it. The
 * Interview and the Spec have the steps bar down their left, so the head leaves its width and the control centres
 * over the content, as the question does; the Prototype takes the whole width, and so does its head.
 */
export function SessionHead({ told, views }: { told: Told; views: ViewId[] }) {
  useFollowing(listenViews, chosenView);
  // From the first message on: Chat, Design and Prototype always (dim until there is one), and the Plan, the
  // Setup and the Team once they are there.
  const state = told.session?.state;
  if (!state || state.brief === null) return null;
  const there = views.filter((view) => view === 'interview' || view === 'spec' || view === 'prototype' || view === 'devtools' || (view === 'plan' && told.making) || (view === 'team' && (state.plan || state.team)) || (view === 'setup' && (state.phase === 'approved' || state.setup)));
  return (
    <div class="session-head" data-drag-region>
      <Segments told={told} views={there} />
    </div>
  );
}
