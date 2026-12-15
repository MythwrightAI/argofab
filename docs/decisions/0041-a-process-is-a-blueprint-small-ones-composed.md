# 0041: A process is a Mythwright blueprint, small ones composed

## Status

accepted

## Date

2026-12-13

## Context

The owner, 2026-12-13: "we need to lean on mythwright as much as possible for these sorts of agentic workflows", and
"really anything that involves an agent interaction in argofab should use a blueprint. not all blueprints need to be
agent initiated, some are just automations, but under the hood they're like the base primitives for orchestrating
argofab". Mythwright's decision 0044, accepted the same day (its card mythwright-1418), says it for every process: "A
process is a blueprint, and small blueprints are composed", the generic pieces in Mythwright and the opinionated ones
in a package. ArgoFab has two processes of its own: the
interview, from the first message to Start building, and the build that follows, with its team. Today the panel's
server drives both (`server/building.ts`, `server/channelled.ts`), and the package in `mythwright/` is a skeleton
that brings nothing (0002). This entry is ArgoFab's side of 0044, before the first of them is written (card
argofab-5; the spec is the factory page *Guided processes as blueprints*, @-topics-1377).

## Decision

- **ArgoFab's processes are blueprints in its package**, `mythwright/`, never one large one. Each is small and starts
  Mythwright's `std/guided`, which holds what any guided process needs: its gates in order, a press or a pass at each,
  and the modes Guided (each gate waits on a person) and Autopilot (a gate passes when its checks pass).
- **`argofab/interview` holds only the phase gates**: the spec, the prototype, the plan, the fleet, the workspace and
  the start, each with its checks and its words. The questions and answers stay plain messages in the interview's
  channel (0030); no turn of the conversation is a step of a blueprint.
- **`argofab/fleet` is a blueprint of its own**: it proposes and applies the team, through `fleet.propose` and
  `fleet.apply`.
- **What is ArgoFab's stays in its package**: the spec gate's list of sections, its checks and its words are given by
  the package, never kept in `std`. What any guided process would want is Mythwright's, asked for as a card there.

## Reasons

- The owner's word, above, and Mythwright's 0044, for every process: small blueprints are read, tested and changed one at a time, and each is
  reused where another process has the same part.
- The gates are the only part of the interview that is a process: each has an order, checks and someone who decides.
  The conversation between them is the agent's judgment (0003, 0023), which a step would only make stiff.
- A process Mythwright runs is seen there as any run is, with its history and its presses, rather than known only to
  the panel's server.

## Alternatives considered

- **One large blueprint for the whole interview and build.** Against 0044; nothing in it could be used, tested or
  changed on its own, and each question would become a step.
- **The panel's server driving the gates, as today.** It keeps a process of its own beside Mythwright's, which only
  it can run and only it can show.
- **ArgoFab's gates and section list in `std`.** What a spec of an editor must hold is ArgoFab's opinion; `std` is for
  what any process wants.

## Consequences

- argofab-5 writes the two blueprints. argofab-6 makes the panel presentation only: it draws the running blueprint
  from the factory's events (the gate, the rounds, what a check said, the press waiting), and no code here decides a
  gate. The interview then starts only on a factory, and the files mode of 0030 ends. argofab-7 tries it on one real
  interview, through every gate, and with the Black Friday trial says whether `std/guided` moves to Rust.
- Each gate's checks are testable in Mythwright with a stand-in, with no panel open.
- The package stays installed locally and never ships with Mythwright (0002); a generic piece it lacks is a card for
  Mythwright, never a door for ArgoFab alone.
- Until argofab-5 is done, the panel's server drives the interview as it does now.

## Where it lives

- `mythwright/` (the package, where `argofab/interview` and `argofab/fleet` will be); `server/building.ts` and
  `server/channelled.ts`, which drive the gates until then; the cards argofab-5, argofab-6 and argofab-7.
