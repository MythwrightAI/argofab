# 0020: The plan is drafted with the spec, on the real board, and approved with it

## Status

superseded by [0030](0030-a-factory-from-the-first-message.md)

## Date

2026-12-12

## Context

0019 made the build Mythwright's from the approved spec on, with the session's project made at approval and the
plan written to its board after. The owner then asked that the board be part of what the person reviews: "during the
interview process ... we should present the board of tasks/features/bugs/etc that will be done" (2026-12-12). The
recommendation relayed with it was to make the project when the plan is first written, during the interview, so the
board shown is the real one and 0019's one source of truth holds. This entry replaces 0019 for that reason; all else
0019 decided is restated here.

## Decision

- The interview, the spec and the prototype work with no factory (as 0001 and 0019 said).
- The agent drafts the plan with the spec, right after the prototype. The first time it writes the plan, ArgoFab makes
  the session's Mythwright project, and the cards are written to its board in Backlog (kind, priority, labels for
  workstreams, Waits on, a release for a milestone, the body for what each must do to be done). The person sees the
  board beside the spec and the prototype, may change it and pin comments on its cards, and approves the three
  together. A project is still made at approval where no plan was written.
- From the plan on, ArgoFab is opinionated and builds with Mythwright, as the owner said for 0019: no path without
  it; where no factory answers, it says so and how to point it at one.
- The panel draws what Mythwright says, never a copy; the transcript records only what each change did.
- After approval: the team (the agent proposes, the person edits); Start building makes it in Mythwright, checks it,
  and only then moves the cards that wait on nothing to Ready.
- Where Mythwright's board cannot say something the plan needs, that is a Mythwright card, not a workaround here.
- ArgoFab is a repository of its own, written as if public, and Mythwright's core never depends on it.

## Reasons

- The owner's word, above: the board is reviewed during the interview, not only after it.
- The board shown is the one that will be built from: a draft kept apart until approval would be the copy 0019 ruled
  out.

## Alternatives considered

- **The plan drafted in ArgoFab and written to Mythwright at approval.** The person would review something that is
  not the board, and the two would need keeping in step.
- **The project made at the first spec.** A project for every spec, plan or not; the plan is what needs the board.

## Consequences

- A session whose spec is never approved leaves a Mythwright project with its draft board behind, which the person
  may forget in Mythwright (`mw project forget`).
- The agent's instructions draft the plan after the prototype, and the team after approval.
- 0019 is superseded by this entry.

## Where it lives

- `shared/session.ts` (`drafting`, `planning`), `server/building.ts`, `test/standin.mjs`, AGENT-INSTRUCTIONS.md
  (*The plan*, *The team*).
