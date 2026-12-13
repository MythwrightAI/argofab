# 0030: A factory from the first message: the interview is the project's channel

## Status

accepted

## Date

2026-12-13

## Context

The owner, 2026-12-12: "If for instance we just assume that the ArgoFab setup initially is just an open channel that
you're setting up with an agent", and "people get their own named Mythwright instance anyway". The spec
(@-topics-1329, *ArgoFab: the interview as a channel*) recommended a factory from the first message, a `decide` block
in a message for a question's choices, and the person's agent as a Mythwright external agent; the owner decided it on
2026-12-12, and Mythwright's side landed in its release fae1aa58: a `decide` block in a channel message is pressable
(`mw decide`, `POST /api/messages/{id}/decide`, card 1372), and an external agent may be a channel's listening agent,
with a grace before away and `mw agent connect --wait` (card 1373).

Until now the interview, the spec and the prototype worked with no factory (0001, 0019, 0020), in session files of
ArgoFab's own (0014, proposed).

## Decision

- **A factory from the first message.** Enter on the front screen makes the session's Mythwright project, with no
  fleet (`--without fleet`: no architect listens or answers), and its channel; the first line is posted there. Where no
  factory answers, the front screen says so, with how to point ArgoFab at one, and nothing is begun.
- **The interview is the channel.** A question is the agent's message with a `decide` block (`many:` where several
  may be chosen); the person's choice is answered through the message's `decide`, their own words as a reply in its
  thread; what either says beside is a message. The panel draws the channel as the interview: the latest question set
  large, the slides, the steps bar, presence, history. It reads Mythwright, never a copy: ArgoFab's server follows the
  factory's events for the project and folds them into what the panel shows, as it already follows the board (0021).
- **The spec, the prototype, the objectives and the pins are the project's** (A4): the spec a page (its revisions the
  versions, Approve a `decide` block on it for people), the prototype a project file served sandboxed as 0015 says
  (ArgoFab serves it with the same policy for now), the objectives and the pins tables of records.
- **Posted as the person, and never by the agent.** ArgoFab posts as the person only what the person typed, chose or
  pressed in its panel: the panel is their client, as Mythwright's own client is, signed in as them. The agent never
  posts as the person and asks for no grant to: it works only as itself, an external agent of the project.
- **What stays ArgoFab's**: the data folder's settings, a small index of sessions (each its project and factory), the
  pure fold the panel draws from, the spec's shape and checks (`shared/steps.ts`), the plan, team and setup commands,
  and the editor templates. Sessions from before this stay readable in Load project, marked as from before the
  factory, read only; nothing is imported into a channel (it would post as the person what they did not type now).
- **Changed over by a setting.** `interview` in the data folder's `settings.toml`: `files` (the default, as before
  this) or `channel`. A panel stays on files until its owner switches it, so an interview under way is not cut off.
- Still as 0020 said: the plan is drafted with the spec on the real board and approved with them; the panel draws
  what Mythwright says; where Mythwright's board cannot say something the plan needs, that is a Mythwright card.
  Still as 0001 said: ArgoFab is a repository of its own, written as if public, and Mythwright's core never depends on
  it.

## Reasons

- The owner's word, above: one history from the first word to the last merge, in one place, and nothing kept twice.
- What the interview needs Mythwright now has: choices on a message, a listening external agent with a bounded wait,
  pages, files and records; the channel gives the interview threads, search, attachments and presence for free.

## Alternatives considered

- **A channel in a workspace first, the project made at the plan.** Two places for one interview, and a move between.
- **Keep the interview factory-free (0020 as it was).** Everything kept twice, the interview apart from the work.
- **Import the sessions from before into channels.** It would post as the person words they did not type there.

## Consequences

- 0020 is superseded; what still holds of it is carried here. 0014 (proposed) is superseded for new interviews.
- The agent's door moves to Mythwright's external agent (`mw agent connect --wait`) with A3, in an entry of its own
  that supersedes 0023.
- With `interview = "channel"`, a panel needs a factory before the first message.
- The checks use the stand-in factory, which learns channels, messages, `decide`, external agents, pages, files and
  records; `node test/factory.ts` runs the same against a real factory of its own, never the person's, and no check
  starts a real agent program.

## Where it lives

`docs/decisions/0030-…` (this). Built in steps: A2 the interview over the channel, A3 the agent's door through
Mythwright, A4 the spec, prototype, objectives and pins as the project's.
