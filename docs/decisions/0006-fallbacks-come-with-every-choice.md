# 0006: Fallbacks come with every choice, set up and tested

## Status

accepted

## Date

2026-12-11

## Context

The owner, 2026-12-11 (@-topics-1272): "If somebody wants webgpu we should make it easy to setup a fallback to webgl
for the user (or their customers)."

## Decision

A brief that picks a technology gets the way down from it set up and tested too, for the person and for their own
customers: WebGPU falls back to WebGL2 and then Canvas 2D, as carmack-canvas already does; a desktop window falls back
to the browser. Each recipe says its chain, and its checks force each step down, so a fallback is known to work, not
hoped to.

## Reasons

- The owner's word, quoted above.
- A fallback that is never forced is not known to work; carmack-canvas's ladder showed `navigator.gpu` present with
  no adapter.

## Alternatives considered

- **Fallbacks left to the person.** Most people only find out on a customer's machine.

## Consequences

- Each recipe carries a check per rung it offers, so recipes cost more to keep alive.
- A page or window says which rung it took and why the others were passed over.

## Where it lives

- The spec @-topics-1272, *Settled*; `recipes/` (each recipe's chain and checks, once written).
