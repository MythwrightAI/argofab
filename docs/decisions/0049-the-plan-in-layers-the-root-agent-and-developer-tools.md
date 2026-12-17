# 0049: The plan in layers, the root agent to talk to, and the rest behind Developer tools

## Status

accepted

## Date

2026-12-16

## Context

From approval on, the plan is the cards of a Mythwright board (0019, 0020), shown as a board, a graph or in levels
(argofab-89). Plan opened on the board, which is technical. Developer tools (argofab-36) is a switch in Profile that
adds a read-only view of what runs the interview.

The owner, 2026-12-16 (card argofab-116): "some sort of devtools option in the settings that if checked shows things like
channels/pages/etc. the board is available by default", and not mythwright-client's views. Then: "the top layer is just
the big building blocks that most users will probably understand in some way, but you can drill into it if you'd like and
get more technical with it if desired", channels "behind the dev tools switch", and "encourage most users to just
interface with the root agent".

A draft went to the owner with four questions. Their answer the same day, all as recommended: the board one press from
Levels, for everyone; how a card is built for everyone, folded, with ids, addresses and JSON in Developer tools; channels
in Developer tools, read and written as the person; three to nine building blocks at the top as a default setting, not a
hard rule.

## Decision

**Plan opens at its top layer, the building blocks.** Four layers, each opened from the one above, for everyone:

| Layer | What it shows | In Mythwright's terms |
|---|---|---|
| 1. Building blocks | Each big part of the editor: its name, its state in words (not begun, being built, in review, done), how many of its parts are done, and what it waits on | A card that is part of nothing |
| 2. Its parts | What one block is made of, in the order they can be done | The cards whose `part_of` is that card |
| 3. A part | What it must do, where it is, who has it, and what was said on it, in the one drawer | One card: its body, column, comments |
| 4. How it is built | Folded under the card's details: its branch and what changed, its review, its rounds with their turns and cost, and its history | `board/items/<id>/diff`, `/review`, `/cost`, `records/<id>/history` |

- Levels comes first in the plan's control; Board and Graph stay one press away, for everyone.
- How many blocks the top should have is the person's setting, `plan_blocks` in settings.toml: `"3-9"` the first time it
  is written, or `"off"`. The agent is told it in its instructions. Where the plan it writes has another number at its top,
  `plan write` keeps the plan and tells it so in a sentence, to group the cards or say why not.
- The map is moon glass's `FrameMap` (its decision 0191, taken whole from ArgoFab's own copy, which is dropped):
  `layLevel` at level 1 is the top, the levels below grow each block into its parts, `layAlone` opens one block, and Esc
  goes back out.
- A plan with no blocks at all and more cards than the most is shown one block for each workstream (its lane), and the
  top says so. Those blocks are not cards: nothing is written for them, and nothing can be dropped onto them.

**The person talks to the root agent.** It is the agent of the interview, which stays on the team as its lead
(`INTERVIEWER` in `shared/team.ts`). The drawer beside every view is that one conversation, before approval and after.
Workers are never addressed by the person outside Developer tools.

**Developer tools adds Mythwright as it is**, in its view, as a second part beside what runs the interview, drawn with
moon glass's parts in the panel's own look:

- Channels: every channel of the project, read, and posted to as the person.
- Pages and tables: read.
- What runs: the project's processes and its agents, each with its turns.
- On the plan: each card's id beside where it stands, and under its build its address and every answer whole.

Every route of Developer tools refuses while the switch is off, today's `/api/devtools` too. How a card is built is
everyone's. Every request goes with the panel's own key: what the four layers read takes `board:read` and
`projects:read`, which it holds; a project's runs and their logs take `blueprints:read`, which it holds too.

## Reasons

- Blocks are what a person who asked for an editor can judge. The board's columns, kinds and rounds are how Mythwright
  works, which they did not ask to learn.
- The layers are Mythwright's own hierarchy, so nothing new is kept and the board stays the one truth (0020).
- One conversation is one place to ask, and one agent that knows the whole plan answers.
- The fourth layer is for everyone and folded: the owner asked for drilling down to the technical, not for a switch.
- A number of blocks that is a setting is changeable without a release, and the agent keeps its judgment.

## Alternatives considered

- **Developer tools for layer 4 too.** It would hide from a curious person what the owner said they may drill into.
- **A view of its own for the blocks.** A fourth way to show the same cards; Levels already opens a block into its parts.
- **Channels for everyone, folded.** Talking to workers directly splits what the root agent knows from what was said.
- **mythwright-client's views behind the switch.** The owner said no: drawn here, in the panel's look.
- **Refusing a plan outside the range.** A hard rule, which the owner did not want.

## Consequences

- Plan's default is Levels; the browser checks press Board where they mean the board.
- Runs and logs are not drawn per card yet: Mythwright does not list a card's runs by the card. A project's processes
  are listed in Developer tools.
- Posting in a channel from Developer tools speaks as the person, as a channel's interview already does.

## Where it lives

`shared/blocks.ts` (the range, the state in words, the workstreams), `plan_blocks` in `server/uploads.ts`, the note in
`/api/agent/plan` and `cli/main.ts`, `ui/levels.tsx`, `ui/plan.tsx`; how a card is built in `server/hood.ts` and
`ui/built.tsx`; Developer tools' routes in `server/hood.ts` and its project part in `ui/hood.tsx`. Checked by
`test/blocks.test.ts`, `test/hood.test.ts` and the browser check's `-plan` and `-devtools`.
