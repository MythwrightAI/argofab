# 0004: Starting templates are starting points

## Status

accepted

## Date

2026-12-11

## Context

The owner, 2026-12-11 (@-topics-1272): "Some people may want an open ended prompt and to just plainly say what they
want and then maybe the agent assembles a list of questions to ask to sharpen the idea. And maybe we provide some
initial starting templates."

## Decision

An interview begins wherever the person likes: an open prompt, a few mockups, or a starting template. A template is
a short brief already half filled in, which the questions complete; a recipe is a starting point the agent may
extend with a feature folder, or replace with a recipe of its own in the person's project.

## Reasons

- The owner's word, quoted above.
- A template that cannot be changed would be the fixed wizard 0003 rules out.

## Alternatives considered

- **Templates as the only way in.** Leaves out the open prompt and mockups the owner named.

## Consequences

- The generator treats a recipe the agent wrote as it treats a shipped one.
- A combination no recipe lists is the person's project's, and said so in its `SPEC.md`.

## Where it lives

- README.md; the spec @-topics-1272, *The interview* and *Costs and risks*; `recipes/README.md`.
