# 0042: The views' pill is the window's, at its middle in every view

## Status

accepted

## Date

2026-12-14

## Context

The owner, 2026-12-14, with a shot of the panel in its window at 1919 px (card argofab-52): on Prototype the pill (Chat,
Design, Prototype, Plan) stood about 110 px right of the window's middle. It was the golden layout's doing: entry
[0039](0039-an-experiment-the-interview-laid-out-by-the-golden-ratio.md) puts the pill over the middle of the stage,
right of the steps column, and only Chat and Design have that column. The other views kept the offset with nothing
beside them.

This replaces that one consequence of 0039, "the views' pill stands over the middle of the stage". The rest of 0039
stands as it was, an experiment.

## Decision

The pill's middle is the window's middle in every view and in both layouts, with a column beside the view or without.
It keeps its place to the pixel as views switch; a version's mark that makes it wider leaves its middle where it was.

## Reasons

- The pill is pressed to switch views. One that moves as it is pressed slides out from under the pointer, so the next
  press lands on another view or on nothing.
- It belongs to the window, above every view, not to what one view shows under it. The usual layout has it so already.

## Alternatives considered

- **Over the stage where a column stands beside it, at the window's middle elsewhere.** Every view's pill then looks
  centred by itself, but it jumps half the column's width between Design and Prototype.
- **Over the stage in every view.** It holds still, but stands off centre in the views with no column, which is what the
  owner saw.

## Consequences

- Under Golden ratio, on Chat and Design, the pill no longer stands over the question's or the page's middle: it is half
  the column's width left of it.
- On a window narrower than 1340 px the pill can reach over the golden layout's column, so its first item stands 47 px
  down there (34 + 13, the next step of 0039's spacing) rather than 34.
- The column's width need not be said outside its view any more (`--golden-column` is gone).

## Where it lives

`ui/column.css` (`.session-head`, for both layouts); `ui/golden.css` says nothing of the pill. `test/browser-pill.mjs`,
called by `test/browser.mjs`, holds it in every view, in both layouts, in a browser and under the window's own buttons;
`test/browser-golden.mjs` holds it at the three sizes of 0039.
