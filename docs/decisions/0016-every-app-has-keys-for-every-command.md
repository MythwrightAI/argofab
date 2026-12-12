# 0016: Every application ArgoFab ships has a key for every command, and the standard navigation set

## Status

accepted

## Date

2026-12-11

## Context

The owner, 2026-12-11: "we need to make sure we have hotkeys for every app we ship via ArgoFab, one that's really
important here is zoom / pan / drag." Editors are worked for hours at a time; a command reached only by the mouse is
slow, and a canvas that zooms and pans differently in each application has to be learned again each time. moon glass
is adding this navigation set to its kit (its round 4).

## Decision

Every application ArgoFab ships, and ArgoFab's own panel:

- has a key for **every command**, and a **shortcuts sheet on `?`** listing them all, as well as the command palette;
- leaves a command without a key only where its spec marks it **palette-only**, with the reason;
- gives **any surface that zooms** (a canvas, a viewport, a timeline, a graph) the standard navigation set:
  - zoom: `Ctrl`/`Cmd` + `+` and `-`, `Ctrl`+wheel, a pinch;
  - fit `0`, 100% `1`, frame the selection `F`;
  - pan: Space-drag, middle-drag, the arrow keys, two fingers;
  - drag: drag to move, the arrow keys to nudge, `Esc` to cancel.

The spec carries it as a required section, **Keys and gestures**, and the prototype has those keys working, with its
own `?` sheet.

## Reasons

- The owner's word, quoted above.
- One navigation set across every editor ArgoFab makes means a person learns it once.
- Keys written into the spec and working in the prototype are agreed before anything is built, not added after.

## Alternatives considered

- **Keys left to each application's judgment.** Ruled out by the owner's word; and an agent under time pressure
  leaves them out.
- **A key for the common commands only.** Leaves the person guessing which; *palette-only* says it in the open.

## Consequences

- `AGENT-INSTRUCTIONS.md` requires the section and the working keys; `SPEC_SECTIONS` holds it, so `spec write` says
  when it is missing.
- The panel itself holds to it: every command in its palette has a key, and the browser check fails if one has none.
- moon glass's kit part (round 4) is what recipes will build the navigation set from.

## Where it lives

- `AGENT-INSTRUCTIONS.md` (*The spec*, *Keys for every command*, *The prototype*), `shared/steps.ts`
  (`SPEC_SECTIONS`), `ui/keys.tsx` (the panel's keys and its `?` sheet); `test/browser.mjs` (every command in the
  palette has a key; the sheet; the keys used to answer, ask for changes and approve); `test/session.test.ts`.
