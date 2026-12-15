# 0045: One composer under every slide, and what was said shown as words

## Status

accepted

## Date

2026-12-15

## Context

The interview's slides (0024) drew an earlier answer as its screen had looked: the person's words in a copy of the
glass field, high on the stage. Away from home the real field gave way to "Back to the current question" and Edit. The
owner, 2026-12-15, going back to the first step of a fresh run (card argofab-71): the composer ends up in a weird
position. What they saw was the copy, some 200 px over where the composer had been, and the chevrons, which had not
moved (argofab-63), looking as if they had.

## Decision

- The composer under the stage is the same one on every slide: never hidden, moved or drawn twice, with its button, the
  agent's line and what is half written in it.
- It has one place through the whole interview, whether a question shows a picture or not: a little lower than on the
  front screen, by the room a picture takes (look.toml's `preview_room`).
- What the person said is words on the stage, with a mark at their side and no field round them: under the question and
  its choices, or under "You asked for" on the first slide. Edit stands by them.
- Edit makes the choices live on the stage and puts the words in the composer's place, with a line over it naming what
  is being changed, and Cancel (Esc). What was half written is kept under it, and is there again after.
- On an earlier slide "Back to the question" is a small button over the composer's left end,
  across from the agent's name.
- A slide's content stands at the stage's foot, its last line 56 px over the agent's line, and grows upward, so a short
  one and the composer read as one group (argofab-91). A picture beside a question takes the whole stage.
- This supersedes 0024 in part: the answer's field no longer gives way on the other slides. Its slides, its Edit and
  what a change does are as they were.

## Reasons

- A field that is only a picture of one is taken for the real one. Words cannot be.
- What never moves is found without looking: the composer and the chevrons beside it are in one place on every slide.

## Alternatives considered

- **The copy drawn where the composer stands.** Still two fields that look alike, one of which takes no words.
- **The change written into the composer itself, over what is there.** The half-written words and their files would have
  to be taken out and put back, through a part that keeps them to itself.

## Consequences

- What is sent from the composer on an earlier slide goes where it goes from home: to the question open now, or to the
  agent. Only the words written while something is being changed are that change.
- The line over the composer is a third thing on the agent's row; a long name there is cut short.

## Where it lives

`ui/carousel.tsx` (`Editing`, `InField`), `ui/history.tsx`, `ui/slides.css`; held by `test/browser-slides.mjs` (every
slide, the first too, at five window sizes), `test/browser-golden.mjs` and `test/browser.mjs`.
