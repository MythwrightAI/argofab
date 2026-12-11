# 0010: moon glass lives in a repository of its own

## Status

accepted

## Date

2026-12-11

## Context

Decision 0008 said moon glass would live in this repository, in a folder `moon-glass/`, while carmack-factory's
recipes were its only users, and move to a repository of its own once something else used it. As its first prototype
was begun, the owner said (2026-12-11): "carmack-factory is one project/repo, moonglass is another project/repo".
This entry records that change of place. It does not supersede 0008: what moon glass is and how it degrades the look
still hold; only the consequence about where it lives is changed, here.

## Decision

moon glass is built in its own repository, `moonglass` (beside this one, no remote, written as if public), as a
project of its own. Nothing of it is kept here. carmack-factory's recipes will use it from there, as they use
carmack-canvas.

## Reasons

- The owner's word, quoted above.
- moon glass is meant to be used by more than carmack-factory (0008 names Mythwright and the film studio), so it is
  kept apart from the start rather than moved later.

## Alternatives considered

- **A folder `moon-glass/` here until a second user comes**, as 0008 first said. Set aside by the owner's word; a
  move later would also carry this repository's history into the other.

## Consequences

- moon glass's own decisions are recorded in its own ledger, starting with restatements of 0008 and 0009.
- 0008's line "It lives in this repository while carmack-factory's recipes are its only users" no longer holds; the
  rest of 0008 does.

## Where it lives

- The repository `moonglass`, beside this one, and its `docs/decisions/`.
