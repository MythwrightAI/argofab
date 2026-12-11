# 0002: A local Mythwright package, never shipped with Mythwright

## Status

accepted

## Date

2026-12-11

## Context

The owner, 2026-12-11 (@-topics-1272): "moving forward I would like a local extension for the carmack factory (but
don't ship it with mythwright)."

## Decision

The Mythwright side of carmack-factory is a package kept in this repository's `mythwright/`, added to a factory
locally with `mw package add <folder>`. It does not ship with Mythwright. Everything it does goes through features
any package has: blueprints, forms, channels, pages, projects and the Design library.

## Reasons

- The owner's word, quoted above.
- A package using only what any package may use shows what the factory offers, and asks nothing of its core.

## Alternatives considered

- **A package that ships with Mythwright.** Refused by the owner's word.
- **Changes to Mythwright's core for it.** Where the package needs something the factory lacks, that is a card for
  Mythwright, made general, never a door for this package alone.

## Consequences

- `mw package check` refuses the skeleton until its first blueprint is written; that is expected.
- Which doors it uses first (a channel, a form, the Design library) is still open on the spec.

## Where it lives

- `mythwright/` (`extension.yaml`, `README.md`); README.md, *The Mythwright package*.
