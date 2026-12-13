# 0022: The person pastes a few lines; everything else the agent is told comes through the command line

## Status

superseded by [0023](0023-the-agent-keeps-listening-between-messages.md)

## Date

2026-12-12

## Context

0013 had the person paste the whole of `AGENT-INSTRUCTIONS.md` to their agent, with the invitation inside it. The
owner, on the connect screen (2026-12-12): "I think sending a copyable message makes sense, I think on one hand I
don't like how long the instructions are, on the other I think users may appreciate the transparency of what you're
sending to the agent." Agreed with them the same day: a short paste, the full instructions reaching the agent through
ArgoFab, and the full text there for the person to read. This entry replaces 0013 for that; all else 0013 decided is
restated here.

## Decision

- ArgoFab runs no agent. The person pastes three lines to whatever coding agent they use: interview me through
  ArgoFab and build nothing; how to connect, naming the version of the instructions it will be told; and the connect
  command with its invitation.
- `connect` trades the invitation for a credential and prints everything the agent is told (`AGENT-INSTRUCTIONS.md`,
  its blanks filled, its version, the first eight of its SHA-256, at the top); `instructions` prints it again any
  time. On the connect screen, "See everything your agent will be told" shows the same text, read only, and says so
  where it changed since the lines were copied.
- As 0013 said: the invitation is single use, an hour, and stops working when a new one is made; the credential is
  kept in the person's settings, readable by them alone and never printed, the server keeping only hashes; one agent
  at a time; `wait` gives up after 110 seconds (at most 280); every command prints plain sentences ending with what to
  do next.

## Reasons

- The owner's word, above: short to paste, and nothing hidden from the person.
- The instructions are long and change; a paste carries one copy, frozen. Through the command line the agent is told
  the version the server holds, and can ask for it again when it loses its place.
- The reasons 0013 gave for a command line and an invitation hold.

## Alternatives considered

- **The whole instructions pasted (0013).** Long to paste and to read in a chat, and frozen at the moment of pasting.
- **Only the connect command, with no word of what it is for.** The person would not know what they hand their agent,
  and the agent would act before it read anything.

## Consequences

- An agent that connected before this change was told the older instructions; `instructions` prints the new ones.
- 0013 is superseded by this entry.

## Where it lives

- `AGENT-INSTRUCTIONS.md`; `server/serve.ts` (`instructions`, `message`, `/api/instructions`,
  `/api/agent/instructions`); `cli/main.ts` (`connect`, `instructions`); `ui/connect.tsx`.
