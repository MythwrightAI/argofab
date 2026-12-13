# 0025: What the person picks is in scope; the plan breaks it down

## Status

accepted

## Date

2026-12-12

## Context

On the "first version" question the owner picked all twelve features, and their agent argued for splitting them into
three milestones. The owner, the same day: "I don't want users to feel like they're limited in what they're able to set
up. We're already handling the hard parts… that's why we have orchestration tools, so we can tackle those tough
problems by breaking them down into more manageable steps. Most people won't care about version milestones… they want
some media equipment to help them grease a groove in their current project." And: "how do we handle something like
this without muddying the user's agent's behavior?"

## Decision

- `AGENT-INSTRUCTIONS.md` holds the interview's stance on scope in one short, marked section (*Scope: what I pick is in
  scope*): the agent does not argue for less, does not ask the person to cut, phase or rank what they picked, and
  proposes no milestones or versions unless asked.
- Cost and risk are facts on the item in the spec ("Automatic captions: a speech-to-text model; its own cards in the
  plan"), not questions. The plan, after approval, sizes and orders the work: the board, the graph, the team and the
  orchestration.
- The one exception is what the person must provide or decide and cannot be planned around (an account, a key, a paid
  service, hardware, a legal or licensing choice): asked once, plainly.
- The agent asks about the work, not its size: who it is for, how it should feel and behave, what "done" looks like.

## Reasons

- The owner's word, above.
- Breaking large work down is what the plan and Mythwright's orchestration are for; asking the person to do it first
  moves the hard part back onto them.
- The stance lives in the instructions this session gives the agent, so it changes the agent here and nowhere else.

## Alternatives considered

- **Let the agent push back on a large first version (as before).** It read as being limited, and the owner said so.
- **A cap on the number of features.** The same limit, set in code instead of by the agent.

## Consequences

- A spec may list many must-haves; the plan carries their weight, with heavy ones as their own cards.
- 0003 holds: the agent still leads the interview by its own judgment, within this stance.

## Where it lives

- `AGENT-INSTRUCTIONS.md` (*Scope*, *Push back where a choice is poor*, the spec's Must-haves); `test/purpose.test.ts`
  and `test/loop.test.ts` (many must-haves picked, the next step not a question about scope).
