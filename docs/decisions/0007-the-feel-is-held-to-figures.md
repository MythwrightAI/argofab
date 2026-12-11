# 0007: The feel is held to figures, not taste alone

## Status

accepted

## Date

2026-12-11

## Context

The owner, 2026-12-11 (@-topics-1272): "It should feel like im in the start screen of a video game for something like
need for speed." And: "Mythwright offers experimental tooling to build applications in general and making editors
performant is important."

## Decision

carmack-factory's own screens (the interview, the builder, the preview) have very smooth movement and rich visuals
that cost little power. The feel is ours, not a copy of any game's look, and it is held to figures: every frame
inside its budget at 60 Hz and 120 Hz; nothing drawn when nothing moves, so a still screen keeps the GPU idle;
motion that eases rather than jumps; and a calm mode for people who ask the system for reduced motion. The figures
are measured with Mythwright (`mw measure`, comparisons, budgets held by checks).

## Reasons

- The owner's words, quoted above.
- A feel held to taste alone drifts as features are added; figures make the drift seen.

## Alternatives considered

- **Taste alone, judged by eye.** Cannot be checked, and nobody sees a frame budget slip.

## Consequences

- Each screen, once built, has its frame and idle figures in `build-budget.toml` or a check of its own.
- Reduced motion is a mode tested like any other.

## Where it lives

- The spec @-topics-1272, *Settled*; `build-budget.toml` and `./check` once there are screens to measure.
