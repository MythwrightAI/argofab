# 0011: Renamed ArgoFab, and the name written once

## Status

accepted

## Date

2026-12-11

## Context

This repository was carmack-factory, a working name that used a real person's surname. The owner, 2026-12-11:
"instead of carmack factory maybe we can just call it ArgoFab", and "whatever we do make renames easier in case we
need to reconsider".

## Decision

- It is **ArgoFab**: the repository and package id `argofab`, the folder `~/mw-2/argofab`, the GitHub repository
  `MythwrightAI/argofab`, and the factory project called ArgoFab.
- **The name is written once**, in `brand.toml` (`name`, `id`); scripts read it there, the package's manifest spells
  it because a manifest cannot read another file, and Markdown spells it as prose. The `name` gate of `./check`
  holds that.
- **Ids that others keep are not names and do not change with a rename**: the factory project's id stays
  `carmack-factory` (`brand.toml`'s `factory_project`), and with it the build-times topic, its key file and the
  factory's pipeline.
- A rename is the steps in AGENTS.md, *Renaming*.

## Reasons

- The owner's words, quoted above.
- A name in one file, and ids kept apart from names, make the next rename a few minutes' work and break nothing
  that was set up under the old name.

## Alternatives considered

- **Rename every id too** (the factory project's id, topics, key files): each would have to be set up again by
  the owner (a new key, the pipeline again), and anything recorded under the old topic would be split.
- **No brand file, the name in each script:** the next rename would be a search through code again.

## Consequences

- Entries 0001 to 0010 keep the name they were written under (the ledger is never rewritten); its README says so.
- Mythwright's own `brand.toml` is the model this follows.

## Where it lives

- `brand.toml`, `./check` (the `name` gate), AGENTS.md *Renaming*.
