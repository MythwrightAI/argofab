# 0019: From the approved spec on, the build is made with Mythwright, and the plan is its board

## Status

superseded by [0020](0020-the-plan-is-drafted-with-the-spec-on-the-real-board.md)

## Date

2026-12-12

## Context

0001 said ArgoFab works with no factory at all, Mythwright being one door to it, its best. The owner then asked for
a board triage of the implementation after the spec is approved (features, tasks and bugs) and a graph that takes the
project from start to finish, and for a team to build it (@-topics-1317). Asked how far ArgoFab should go without
Mythwright there, the owner said, on 2026-12-12: "yeah, and we're using mythwright no matter what. especially for
this board stuff. that part we will be opinionated about".

This entry supersedes 0001 in part: what it said of the interview, the repository and Mythwright's core still holds
and is restated below; what it said of working with no factory holds only up to the approved spec.

## Decision

- The interview, the spec and the prototype work with no factory, as 0001 said: any coding agent runs them, and
  nothing in them needs Mythwright.
- From the approved spec on, ArgoFab is opinionated and builds with Mythwright. There is no path without it. Where
  no factory answers, ArgoFab says so plainly, with how to point it at one (`factory_url` in the data folder's
  `settings.toml`, or `ARGOFAB_MW_URL`), and the approval stands.
- At approval ArgoFab makes the session's Mythwright project. The plan's cards live there from the start, one source
  of truth: written as real board cards in Backlog, with their kind, priority, labels (workstreams), Waits on
  (`after`), release (milestone) and body (what each must do to be done). `argofab plan write` writes them through
  `mw` as the person; the panel's edits do the same; the panel draws what Mythwright says (the board read through
  `mw`, followed by its events), never a copy of its own. The session's transcript records only what each change did.
- Starting the build adds the team and moves the first cards (those waiting on nothing) to Ready; nothing more.
- Where Mythwright's board cannot say something the plan needs, that is a Mythwright card, not a workaround here.
- Still as 0001 said: ArgoFab is a repository of its own, written as if public, and Mythwright's core never depends
  on anything in it.

## Reasons

- The owner's word, above: the board is where ArgoFab is opinionated.
- One source of truth: a plan kept in ArgoFab and copied to Mythwright would drift the moment anyone moved a card in
  Mythwright's own client, and the fleet that builds it works from Mythwright's board.
- Mythwright's board already holds what a plan is (kinds, priorities, labels, Waits on and Blocking kept in step, a
  circle refused, releases), so the plan needs nothing of its own beyond its drawing.

## Alternatives considered

- **A plan of ArgoFab's own, written out as files (plan.toml, team.toml, BUILD.md) where there is no Mythwright.**
  The first design of this batch; dropped by the owner's word above. Two paths to keep alike, and a plan that is not
  the one being built.
- **The plan kept in ArgoFab and synced to Mythwright.** Two sources of truth, and a sync to get wrong.

## Consequences

- Plan, Team and Start building need a Mythwright factory. The checks use a stand-in `mw` (`test/standin-mw.mjs`)
  or a factory of their own on a port of their own (`test/factory.mjs`), never the person's.
- ArgoFab runs `mw` as the person, who must be signed in to the factory it asks.
- A card is taken off the board through `mw api DELETE /api/board/items/<id>`: `mw board` has no command for it.
- 0001 is superseded by this entry in part, as said above.

## Where it lives

- `server/factory.ts` (the `mw` door), `server/building.ts` (the project, the plan written, the board followed),
  `shared/plan.ts` (the checks and the layout), `ui/plan.tsx`, `ui/board.tsx`, `ui/graph.tsx`.
- AGENT-INSTRUCTIONS.md, *The plan*; @-topics-1317.
