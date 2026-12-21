# 0053: An agent of the person's own waits in its own turn, again and again; in the background only where that wakes it

## Status

proposed

## Date

2026-12-21

## Context

0023 gave the person's agent one rule, kept by 0031 for an agent invited into a channel: between messages, keep a wait
running in the background, so that a message wakes it. Its reason was that "a command left running in the background,
which wakes the agent when it ends, is the one way it can be woken by a message after a pause".

That is true of some programs only. Others are not woken once their turn has ended: the command ends in the
background, and nothing reads what it printed. Given the same words in Moonforge on 2026-12-19, Codex answered once
and went quiet (argofab-175). To the person it looks as 0023 began: they write, and nothing answers.

## Decision

- **The rule is to wait in the agent's own turn.** Between messages it runs the wait that gives up by itself
  (`argofab wait`; in a channel `mw agent connect --wait 110`), and runs it again each time it ends, without ending its
  turn. This is the first thing the pasted line, the top of each instruction page, `connect` and an empty `wait` say.
- **In the background only where that wakes it.** The wait that never gives up (`wait --forever`), left running in the
  background, is named second and with its condition: only if the agent's program wakes it when a background command
  ends. An agent that is not sure waits in the foreground.
- **The nudge says both halves**: run the wait and answer what is waiting, then run it again each time, in the same
  turn.
- All else 0023 and 0031 decided stands: the rule is said three times, listening is a wait held open with its grace,
  and the panel says when nobody listens.

## Reasons

- An agent that waits in its turn is heard whatever its program does with background commands. One that waits in the
  background is heard only where its program wakes it, and neither ArgoFab nor the agent can always tell which it is.
- The cost is one short command every 110 seconds while the person is away. A person who is not answered loses the
  interview.
- The background wait stays for the programs it suits, where it costs nothing while the person is away.

## Alternatives considered

- **Keep the background rule and name the programs it works for.** The list would be ours to keep right for programs
  we do not make, and wrong the day one changes.
- **Ask the agent which program it is and print the rule that fits.** `connect` hears a name the agent chose, not what
  its program does with a command that ends in the background.
- **Have the panel start the agent for each message** (mythwright-1725). It is the way that costs nothing while
  waiting, and it is Mythwright's to offer; until then a person's own agent is one the panel cannot start.

## Consequences

- An agent whose program is woken from the background, and which follows the first half of the rule, spends a short
  command every 110 seconds where it spent none. The second half says how it may avoid that.
- The pasted lines stay five; the last is longer.
- When the person's own agent has stopped listening the panel still only says so and offers the nudge to copy.
  Starting the same program from the panel is not decided here: it waits on mythwright-1725.

## Where it lives

`keepWaiting` and `waitAgain` in `shared/brand.ts`; `pastedLines` in `server/channelled.ts`; rule one of
`AGENT-INSTRUCTIONS.md` and Listening in `INTERVIEWER.md`; `wait` in `cli/parse.ts` and `cli/main.ts`; the nudge in
`ui/unheard.tsx`; `docs/guides/2-connecting-your-agent.md`; held by `test/keepwaiting.test.ts`, `test/pasted.test.ts`,
`test/loop.test.ts` and the browser check's lines and nudge.
