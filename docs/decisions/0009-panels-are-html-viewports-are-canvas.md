# 0009: Panels are HTML; viewports are canvas

## Status

accepted

## Date

2026-12-11

## Context

An editor made with carmack-factory has two kinds of surface: structured content (forms, controls, lists, tables,
menus, trees, text, settings) and scenes (a 3D viewport, a 2D canvas, a timeline or graph of many things). The owner
asked (2026-12-11): "for the editor panels (forms/controls/lists/etc) we should just use html/css/js/ts for that, or
some framework? Point being not to make them canvas based. because its more structured content and getting raw canvas
elements correct in a design system is annoying and probably its own thing … please advise". Mythwright's own client
is HTML and TypeScript (Preact), and its survey (`docs/mythwright-client-survey.md`) found most of what moon glass
would take is a pure core with a thin DOM view.

## Decision

- **moon glass's panels, chrome and controls are HTML, CSS and TypeScript**, in a webview on the desktop (as
  Mythwright's window is) and in the page on the web.
- **Viewports are carmack-canvas surfaces** that moon glass hosts in a dock like any panel: the scene, and a panel's
  part that holds very many things (a timeline, a node graph, a minimap, a grid of 100,000 cells), behind one
  surface interface as Mythwright's graph view has (`graphdraw.ts`'s `Surface`).
- **moon glass's core has no framework**: registries (views, widgets, tools, commands, keymaps, contexts), the dock
  layout, tokens and tiers are plain TypeScript. Its first binding is **Preact**, which Mythwright's client is
  written in and which the parts it ports from there already use. Another binding (web components, React) is added
  when a recipe needs it.
- **Tiers apply to both.** In a viewport, carmack-canvas draws the tier. In panels, moon glass sets the tier on the
  root and the stylesheet follows it: the costly CSS (backdrop blur, large shadows, animated gradients) is drawn at
  *full* only.
- A recipe that wants a native-only editor with no webview (Dear ImGui) is a recipe of its own and does not use
  moon glass's panels.

## Reasons

- What the browser gives HTML for nothing is years of work on a canvas: text layout and shaping in every script,
  input methods, selection and copy, spell checking, screen readers and keyboard focus, zoom, right-to-left, devtools.
  A design system drawn on a canvas must rebuild each, and is wrong where it has not yet.
- The editors people know split this way: a document drawn on the GPU, with the panels around it in HTML (the best
  known design tools work so, and code editors built on web technology are HTML throughout). **(assumed from their
  public descriptions, not measured here.)**
- Mythwright's measured lessons (held edges, tabs drawn in one frame, windowed lists) are lessons about HTML, and
  carry over only if the panels are HTML.
- Agents write HTML, CSS and TypeScript well; a canvas widget toolkit of our own would be new to every one of them.

## Alternatives considered

- **Everything on the canvas** (as Unreal's own UI framework or an immediate-mode GUI draws its panels). One drawing
  path and full control of every pixel, but text, input methods and accessibility to build again, and a design
  system twice as hard to get right. Worth it for a native game engine's in-game UI, not for an editor's panels.
- **Everything HTML, the viewport too** (DOM and SVG). Simple, but cannot draw a factory in 3D or ten thousand moving
  units at 120 Hz.
- **A framework in the core** (moon glass written in Preact or React throughout). Faster to start, but every recipe
  then takes that framework, and changing it later means rewriting the core.

## Consequences

- moon glass ships a DOM renderer for panels and a viewport host for carmack-canvas surfaces; the dock does not care
  which a panel is.
- Panels are held to Mythwright's frame rules (one write a frame while dragging, nothing laid out off screen while an
  edge is held) and checked as its client is.
- Accessibility and text come from the browser; a check walks each component with the keyboard alone.
- The stylesheet has a rule per tier, and the checks force each.

## Where it lives

- The spec @-topics-1272. Proposed by claude-code on the owner's question; accepted by the owner, 2026-12-11: "for now lets just do html i agree with your assessment", with a canvas-drawn design system of our own possible later ("maybe in the future we tack on our own design system thats canvas based"), which the framework-free core leaves room for.
