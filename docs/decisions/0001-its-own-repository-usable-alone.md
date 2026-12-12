# 0001: Its own repository, usable with no factory at all

## Status

superseded by [0019](0019-from-approval-on-the-build-is-made-with-mythwright.md)

## Date

2026-12-11

## Context

The owner asked for an editor factory that Mythwright supports "extensively", and settled on the spec
(@-topics-1272, *Settled*, the owner's word, 2026-12-11) that it is a repository of its own, written as if public.
The templates decision of the same day: complex templates get their own repository and a thin Mythwright package.

## Decision

carmack-factory is a repository of its own, with no remote, written as if public. It works with no factory at all:
the interview can be run by any coding agent and the generator reads only the brief and the recipes. Mythwright is
one door to it, its best, through the package in `mythwright/` (0002).

## Reasons

- Anyone can use it, with or without Mythwright: it is not a lock-in (the spec's *Benefits*, as the owner asked).
- Mythwright's core stays whole without it, as with carmack-canvas.

## Alternatives considered

- **Inside Mythwright.** Ties its recipes, which follow other projects' releases, to the application's, and ships
  them to everyone.

## Consequences

- Nothing here may need a running factory to build, generate or test.
- Mythwright never depends on anything here.

## Where it lives

- README.md, *It runs on its own*; the spec @-topics-1272, *Settled* and *Links*.
