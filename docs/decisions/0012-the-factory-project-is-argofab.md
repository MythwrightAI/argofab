# 0012: The factory project is argofab

## Status

accepted

## Date

2026-12-11

## Context

Decision 0011 kept the factory project's id `carmack-factory`, because Mythwright's `project rename` changes only
what a project is called. The owner (2026-12-11): "we shouldn't have to be using the name carmack-factory though".
The project held nothing yet (no board, tables, agents, key or pipeline), so the owner took it out of the factory
(`mw project forget carmack-factory`) and it was added again as `argofab`, with the same folder.

## Decision

- The factory project's id is `argofab`, called ArgoFab; `brand.toml`'s `factory_project` says so, and the
  build-times topic is `argofab.build.ran` with its key under `~/.config/argofab/`.
- 0011's rule stands for the next rename while Mythwright cannot rename an id: ids that others keep stay. Mythwright
  card 1326 asks for a project's id to be renamable; once it is, a rename follows it.

## Reasons

- The owner's words, quoted above.
- Nothing was set up under the old id, so nothing had to be made again.

## Alternatives considered

- **Keep `carmack-factory` as the id behind the name ArgoFab** (0011's rule): every command would go on saying the
  old name, which is what the owner did not want.

## Consequences

- Entries before this one that say `carmack-factory` as the factory project keep it; this entry supersedes 0011 on
  that point only. 0011 stays accepted for the name written once.

## Where it lives

- `brand.toml`, `insights/build-times.toml`, AGENTS.md.
