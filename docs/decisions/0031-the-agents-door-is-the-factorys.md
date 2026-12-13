# 0031: In a channel's interview the agent's door is the factory's

## Status

superseded by [0032](0032-the-spec-prototype-objectives-and-pins-are-the-projects.md)

## Date

2026-12-13

## Context

0023 had the person paste four lines: interview me and build nothing, how to connect, `argofab connect` with an
invitation of ArgoFab's own, and the rule to keep `argofab wait --forever` running. 0030 moved the interview into a
Mythwright project's channel when the panel's `interview` setting is `channel`. There the agent asks and answers in
the channel, so it needs a sign-in of the factory's, not ArgoFab's. The spec @-topics-1329 (question 3, "agent-door")
recommended the external agent's door, `argofab` keeping only what Mythwright has no word for. The coordinator,
2026-12-13, for the owner: the template `argofab-interviewer` with the narrowest scopes (channel, pages, board, records
of its own project; no settings, secrets, shell or `agents:write`); `mw agent connect --wait` in place of `argofab
wait`; and by default the factory starting the agent from a package whose program a path lookup finds, the checks
using stand-ins and never a real agent's program. This entry supersedes 0023; with `interview = "files"` everything
0023 decided holds as it was, restated below. Amended the same day, before anyone used it, on the coordinator's word
for the owner: where it first had pressing Start say a message in the person's name, the brief is now held until an
agent is in the channel.

## Decision

- **Files** (the default): as 0023. The person pastes four lines; the agent connects with `argofab connect` and its
  one-time invitation, keeps `argofab wait --forever` running, and is listening while a wait is held, with a grace
  of ten seconds; what sits unread past `nudge_after` gets a nudge to paste.
- **Channel**: the panel offers two ways, both the factory's.
  - **The factory starts it** (first): the agent programs Mythwright has a package for and finds on this machine's
    path (`/api/packages`, `available`) are offered; ArgoFab runs none and looks for none itself. Pressing one adds a
    slot of the project on that package, from the template, in the channel.
  - **Bring your own**: the panel invites an external agent into the project from the template and shows four lines
    to paste: interview me and build nothing; `mw agent join` with the invitation on standard input; `mw --as <name>
    page show <page>` for everything it is told; and keep `mw --as <name> agent connect --wait 110` running between
    messages. Presence is Mythwright's: connected or away, with its grace.
  - **The brief waits for the agent.** Enter makes the project and the channel but holds the person's first message;
    the panel shows it as the first message, "waiting for your agent", and nothing else may be said before it. It is
    said in the channel, as the person wrote it, the moment an agent is there to hear it: once a slot is started, or
    once an invited agent connects (or at once, where one is listening already). Their own words give the channel's
    listening agent its first turn; nothing is ever said in the person's name that they did not write (the owner's
    standing rule, 2026-12-13: a press is not words).
- **The template** `argofab-interviewer` is written in the factory once, through Mythwright's own route, where the
  factory has none; one the person changed is left as it is. Its agents hold `projects:read`, `channels:read|write`,
  `board:read|write`, `records:read|write` and `inbox:read|write`, permission `edit`, and nothing of settings,
  secrets, agents or the network.
- **What the agent is told** is a page of the project, "Interviewer instructions", written once from `INTERVIEWER.md`
  with its blanks filled; it is the person's to change after, and its revisions are its versions (0022's version
  line, for a channel's interview).
- **ArgoFab's own door** for what is not yet the project's (notes, objectives, spec, prototype, pins, plan, team,
  setup: A4) takes the agent's Mythwright credential (`Authorization: Mythwright <token>`), which the panel asks the
  factory about and accepts only for an agent of the open interview. `argofab` sends it as the factory gave it: the
  file of an agent it starts (`MW_TOKEN_FILE`), or the one `mw agent join` kept (`MW_AGENT`, `--as`).

## Reasons

- One sign-in for one agent: the factory's, which the person can see, change and take away in Mythwright like any
  other, rather than a second credential of ArgoFab's.
- The factory starting a program it already knows how to run behind its wall is the shortest way for a person who
  has one installed: nothing to paste.
- The instructions as a page follow philosophy 0001 (anything can be changed by the person who runs it).

## Alternatives considered

- **`argofab` kept whole as a wrapper over the API.** Two vocabularies for the same channel, and ArgoFab holding a
  credential that is the factory's to give.
- **`mw` only, no `argofab` command.** Notes, the spec and the plan have no home in the project until A4.
- **A template shipped in ArgoFab's Mythwright package.** The package is not installed with the factory; a template
  written through the route is vouched for by the person who owns the factory, as Mythwright asks.

## Consequences

- An interview held in a channel needs a factory to connect an agent at all; with no package found, only bringing
  one's own is offered.
- Until an agent is in the channel the interview has only its held first message; a factory that does not answer
  when the agent arrives leaves it held, to be said when next one connects.
- The panel caches which agent a credential is, by its hash, for the server's life; an agent taken away in Mythwright
  is refused by the factory's own routes all the same.

## Where it lives

`server/channelled.ts` (the template, the page, the invitation, the start, presence, and who a credential is),
`INTERVIEWER.md` (the page's words), `server/serve.ts` (`/api/invitation`, `/api/agent-start`, the agent's door),
`cli/asagent.ts` (the credential the command line sends), `ui/connect.tsx` (the two ways). Checked by
`test/channel.test.ts` against the stand-in factory and by `test/factory-channel.ts` against a real one of its own.
