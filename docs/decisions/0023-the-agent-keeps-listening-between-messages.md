# 0023: The agent keeps listening between messages, and the panel says when it does not

## Status

superseded by [0031](0031-the-agents-door-is-the-factorys.md)

## Date

2026-12-12

## Context

0022 had the person paste three lines, and said `wait` gives up after 110 seconds. In the owner's first runs their
agent ended its turn with no `wait` open; what they wrote next sat unread, and nothing said so. The owner, the same
day: "I stepped away, came back and started typing into the composer, but my agent won't respond", and later,
"people are just going to get annoyed with this". This entry replaces 0022 for how the agent stays listening; all
else 0022 decided is restated here.

## Decision

- The person pastes four lines: interview me through ArgoFab and build nothing; how to connect, naming the version of
  the instructions; the connect command with its invitation; and the one rule: between messages, keep
  `argofab wait --forever` running in the background, so my messages wake you.
- The rule is rule one of `AGENT-INSTRUCTIONS.md`, and `connect` prints it last, after the instructions. A `wait`
  that finds nothing says it again.
- `wait --forever` ends only when the person says something. `wait` alone gives up after 110 seconds (at most 280).
- Listening is Mythwright's "connected or away" for an external agent, by the connection's lifetime: the agent
  listens while a `wait` is held open under its credential, with one grace of ten seconds between one wait and the
  next. The panel's agent line lights its dot while it listens; otherwise it reads "(inactive)", with when it last
  listened. What the person sent that sits unread for `nudge_after` (45 seconds to start, in `<data>/settings.toml`)
  gets one line under the field, with a nudge to paste to the agent.
- As 0022 and 0013 said: `connect` prints everything the agent is told, with its version; `instructions` prints it
  again; the invitation is single use, an hour; the credential is kept readable by the person alone and never printed;
  one agent at a time; every command prints plain sentences ending with what to do next.

## Reasons

- The owner's word, above: a person should not have to notice that their agent stopped listening.
- A coding agent's turn ends when it stops calling tools; a command left running in the background, which wakes the
  agent when it ends, is the one way it can be woken by a message after a pause. `--forever` makes that one command.
- The rule reaches the agent three times (the paste, the top of the instructions, the last line `connect` prints),
  since an agent reads the start and the end of a long text most surely.
- The same meaning of presence as Mythwright's, so the two say the same thing of an agent.

## Alternatives considered

- **The rule only in the instructions (as first built).** It sat at line 45 of a long text, and agents missed it.
- **A timer that pings the agent.** ArgoFab cannot reach into the agent's program; only the agent's own command can.
- **The nudge at once when the agent is inactive.** The owner found it showed too quickly; the "Sent to …" line
  covers the first moments.

## Consequences

- The paste is four lines, not three.
- A tool that cannot leave a command running in the background still works, a `wait` at a time, and the nudge says
  when what was sent sits unread.
- 0022 is superseded by this entry.

## Where it lives

- `AGENT-INSTRUCTIONS.md`; `shared/brand.ts` (`keepWaiting`); `server/serve.ts` (`message`, listening, the grace);
  `server/auth.ts` (`lastListening`); `server/uploads.ts` (`nudge_after`); `cli/main.ts` (`connect`, `wait`);
  `ui/agentline.tsx`, `ui/unheard.tsx`.
