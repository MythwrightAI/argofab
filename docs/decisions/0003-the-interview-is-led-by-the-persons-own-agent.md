# 0003: The interview is led by the person's own agent, by its own judgment, with no table of verdicts

## Status

accepted

## Date

2026-12-11

## Context

The owner, 2026-12-11 (@-topics-1272): "It's up to the AI on what it decides to recommend and not recommend. I would
expect an agent to be able to identify that hey ImGui is a good editor especially for creating debugging dashboards
but for making whole games it's actually pretty lousy ... there shouldn't necessarily be a data point that conveys
this; it's more or less just up to the agent to interject if it feels like it should." And: "The wizard process will
also have to be dynamic."

## Decision

The first half of carmack-factory is an interview led by the person's own coding agent, not a fixed wizard. The
agent asks until it is clear what the canvas is for and what the editor must do, recommends a stack and argues
against a poor fit by its own judgment, and ends in a written brief (`carmack.toml` and a spec page) the person
agrees to. Nothing in this repository says when a stack is right: recipes say what each stack *is*, never when to
use it.

## Reasons

- The owner's word, quoted above.
- Judgment about fit changes with each person's aim; a table of verdicts would be wrong for someone and hard to
  change.

## Alternatives considered

- **A fixed wizard with a recommendation table.** Ruled out by the owner: no data point says when to use a stack.

## Consequences

- Two interviews may recommend different stacks for one idea. The spec page records the reasons; the brief is what
  is repeatable.
- The build after the brief is deterministic where it can be: the same brief gives the same files.

## Where it lives

- README.md, *The interview, led by your own coding agent*; the spec @-topics-1272, *How it works*; `recipes/`
  (once written: what each stack is, never when).
