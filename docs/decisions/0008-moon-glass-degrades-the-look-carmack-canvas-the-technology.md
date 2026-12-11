# 0008: moon glass degrades the look on purpose; carmack-canvas falls back between technologies

## Status

accepted

## Date

2026-12-11

## Context

Editors made with carmack-factory are to feel rich and smooth while costing little power (0007), and every
technology chosen comes with its fallback (0006). Two things degrade when a machine cannot give the best: the
graphics technology (WebGPU, then WebGL2, then Canvas 2D; a native window, then the browser) and the look drawn
with it (blur, glow, particles, depth). The owner asked whether a design system of our own should handle the
fallback, and on hearing the split below said (2026-12-11): "Yes lets just use moon glass then. that will be the
working name of the engine that handles the degraded performance and things of that nature."

## Decision

**moon glass** (a working name) is carmack-factory's design system and the engine of its graceful degradation:

- Its tokens (colour, type, spacing, motion curves), fed by Mythwright's design library where there is one.
- Its component kit, which recipes glue together (docking, panels, palette, timeline, viewport chrome).
- **Visual tiers** each component declares: *full* (blur, glow, particles, depth, where the GPU has headroom),
  *reduced* (the same layout with lighter effects, on WebGL2 or a low battery) and *flat* (no heavy effect, on
  Canvas 2D or where the system asks for reduced motion). moon glass picks the tier from what carmack-canvas
  reports: the path it got, the frame time's headroom, the power state, reduced motion.

**carmack-canvas**, not moon glass, falls back between graphics technologies: one renderer draws the same draw list
on every path. moon glass never talks to WebGPU or WebGL itself.

## Reasons

- One fallback stack, not two: carmack-canvas already holds the technology ladder; a second in the design system
  would have to be kept in step with it.
- The look degrades by design, not by accident: each tier is chosen and drawn on purpose.
- Each tier can be held to a frame budget and an idle cost, which is how 0007's figures are kept.

## Alternatives considered

- **The design system also falls back between technologies.** Two ladders to keep in step, and components that
  know which graphics API they are on.
- **No tiers: draw the full look and let slow machines drop frames.** Breaks 0007 on the machines that most need it.

## Consequences

- Each moon glass component lists its three tiers and has a check that forces each.
- carmack-canvas must report its path, its headroom and the power state; that is asked of it as a card on its board.
- It lives in this repository while carmack-factory's recipes are its only users, and moves to a repository of its
  own once something else uses it (Mythwright, the film studio).
- The public name is chosen later: "glass" is close to names already in use for a look of its own.

## Where it lives

- The spec @-topics-1272, *Settled*. A folder `moon-glass/` here once its first component is written.
