// Which of a session's views is in front (the interview, the spec, the prototype, the plan), and what arrived in each that the
// person has not looked at yet: plain state the segmented control and the keys share. These are three views of one session, not documents, so they are chosen, never closed or moved.

import type { Told } from './live.ts';

export type ViewId = 'interview' | 'spec' | 'prototype' | 'devtools' | 'plan' | 'setup' | 'team';

type Heard = () => void;
const heard = new Set<Heard>();
let chosen: ViewId = 'interview';
/** What each view showed when last in front: an entry count, or a spec or prototype version. */
const seen: Record<ViewId, number> = { interview: 0, spec: 0, prototype: 0, devtools: 0, plan: 0, setup: 0, team: 0 };
const latest: Record<ViewId, number> = { interview: 0, spec: 0, prototype: 0, devtools: 0, plan: 0, setup: 0, team: 0 };

export function listenViews(one: Heard): () => void {
  heard.add(one);
  return () => heard.delete(one);
}

const tell = () => heard.forEach((one) => one());

export function chosenView(): ViewId {
  return chosen;
}

export function choose(view: ViewId): void {
  seen[view] = latest[view];
  if (chosen === view) return tell();
  seen[chosen] = latest[chosen];
  chosen = view;
  tell();
}

// Another view whose words are on the screen too: the conversation, in the drawer beside the one in front (side.ts).
let also: () => ViewId | null = () => null;
export function alsoInFront(says: () => ViewId | null): void {
  also = says;
}

/** Whether something arrived in a view since the person last had it in front. */
export function isNew(view: ViewId): boolean {
  return view !== chosen && view !== also() && latest[view] > seen[view];
}

/** What counts as new in each view: something the agent said or asked; a new version. */
let trackedSession = '';

export function track(told: Told | null): void {
  const session = told?.session;
  if (!session) return;
  // A prototype that comes before any spec (one started from a template, as the interview begins) is put in front
  // as it comes, for the person to try; one that comes after the spec waits as a marked segment.
  const first = session.id === trackedSession && latest.prototype === 0 && (session.state.prototype?.version ?? 0) > 0 && !session.state.spec;
  trackedSession = session.id;
  latest.interview = session.entries.filter((one) => one.from === 'agent' && (one.kind === 'ask' || one.kind === 'say')).length;
  latest.spec = session.state.spec?.version ?? 0;
  latest.prototype = session.state.prototype?.version ?? 0;
  latest.plan = session.state.plan?.version ?? 0;
  latest.setup = session.entries.filter((one) => one.kind === 'setup' && one.from === 'agent').length;
  latest.team = session.entries.filter((one) => one.kind === 'team' && one.from === 'agent').length;
  if (first) {
    seen[chosen] = latest[chosen];
    chosen = 'prototype';
  }
  seen[chosen] = latest[chosen];
  sawBeside();
  tell();
}

/** What stands beside the view in front was seen as it stands there. */
export function sawBeside(): void {
  const beside = also();
  if (beside) seen[beside] = latest[beside];
}

/** Starts a view's count afresh from what is there now (a page just opened has seen everything). */
export function seenAll(): void {
  for (const view of Object.keys(seen) as ViewId[]) seen[view] = latest[view];
  tell();
}
