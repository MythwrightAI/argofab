# 0052: Build sets the whole plan going, and waits for the person at each checkpoint and milestone

## Status

accepted

## Date

2026-12-18

## Context

Since 0019 Build moved only the cards that wait on nothing to Ready, and 0020 said so again; 0030 replaced 0020 and said
nothing of it, and the panel went on doing it. Nothing moved the rest. Played on a real Mythwright with stand-in agents
(argofab-130), the first card of three was built in seconds and the other two stayed in Backlog, the team idle. Moved
to Ready all at once, Mythwright held each there until what it waited on was done and built them in order.

A checkpoint was only words the lead was told, and a team with no lead had nobody to hold it. The panel told the
person that, where they approve each milestone, they "see a prototype at the end of each, and say go on", and nothing
held that either.

Played the same way, an epic stayed in Backlog once its parts were done, and a card that waited on it never started.
That is Mythwright's to mend (mythwright-1661).

The owner, 2026-12-18, asked whether Build may start the whole plan and whether it waits at a checkpoint until the
person says go on: "yes to both".

## Decision

- **Build sets the whole plan going.** Every card but the epics goes to the column the team takes cards from, where
  Mythwright holds each until what it waits on is done. A card added after Build goes there too.
- **It waits for the person at a gate**: a checkpoint holds whatever comes after it, however far down the plan; the end
  of a milestone holds the milestones after it, where the person approves each milestone and not each card. What a gate
  holds stays in Backlog until the gate is done and the person presses **Go on** (Alt+G), in Chat, beside Build's button
  on Plan and Team, and on the checkpoint's card. Work that does not come after it goes on meanwhile.
- **Each card is moved once.** One the person puts back in Backlog stays there.
- **An epic whose parts are all done is moved to Done by the panel**, until Mythwright does it (mythwright-1661).
- **What is kept**: the cards the panel moved (`building`, `released`) and the gates the person went on from
  (`went-on`), as entries of the interview. What a gate holds is read from the board each time, never kept.

## Reasons

- The owner's word, above. Stop (argofab-101) halts it at any moment, so one press setting the whole plan going spends
  nothing the person cannot take back.
- Mythwright keeps the order: a card in Ready waits there for what it waits on. The panel orders nothing itself.
- A gate the panel keeps holds for every team, lead or none, and the end of a milestone now does what the panel promised.

## Alternatives considered

- **Move each card to Ready once what it waits on is done.** The panel would order the work that Mythwright already
  orders, and only while it is open.
- **Leave the checkpoint to the lead's words.** A team without a lead has nobody to hold it, and an agent may not.
- **Change the words about milestones rather than hold at them.** The person was told they would see each, and holding
  there spends less, not more.

## Consequences

- The cards after a gate, and new ones while it holds, stay in Backlog; the board marks them as able to start by what
  they wait on, which a gate does not change.
- The panel's moves (epics done, cards added after Build, what a gate lets go) happen while it is open, as it follows
  the board; Build itself and Go on happen at the person's press.
- Until mythwright-1642 no card is worked with the panel's own key (argofab-125), so a build still waits at its first
  cards; `test/engine-built.ts` plays a plan with an epic and a checkpoint against that day.

## Where it lives

`shared/gates.ts`; `Building.start`, `settle` and `goOn` in `server/building.ts`, `/api/goon` in `server/serve.ts`;
`GoOnButton` and `goingOn` in `ui/build.tsx`, `ui/after.tsx`, `ui/details.tsx`, `build.goon` in `ui/keys.tsx`; held by
`test/gates.test.ts`, `test/loop.test.ts` and `test/browser-gates.mjs`.
