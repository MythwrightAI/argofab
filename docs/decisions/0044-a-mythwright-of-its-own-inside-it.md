# 0044: A Mythwright of its own inside it, which needs no key of the person's

## Status

accepted

## Date

2026-12-15

## Context

From the plan on the build is made with Mythwright (0019, 0020). The panel looked for one on the machine (`MW_URL`,
else its usual address) and asked the person to grant it a key in a terminal (0035). The owner, 2026-12-15 (card
argofab-64), on that notice: "ideally we don't get messages like this"; ArgoFab "shouldn't, by default, know about our
local instance of Mythwright; it should just know that ArgoFab itself has Mythwright embedded into it". And the same
day: nobody is installing these repositories yet, so breaking changes are fine.

## Decision

- `serve` runs a Mythwright of its own (`server/engine.ts`): started with the panel without holding its first page up,
  started again where it ends unasked, and ended with the panel. Everything of it is in `<data>/engine/`, open to the
  person alone: its data, its settings, the loopback port picked once and kept, the panel's key and its log.
- Its program is this ArgoFab's own copy (`engine/`), else, from a checkout, the file an installed Mythwright keeps:
  the program, never its running instance. It and its command line are started with no `MW_*` variable.
- No address of another Mythwright is in the code, and none is read from the environment. One the person runs is
  connected by `factory_url` in the settings and `grant --factory`, as 0035 says; then the one inside is not started.
- The panel keeps one key there, of the named scopes of `KEY_SCOPES`. It is made by the engine's owner, whom whoever
  can read the data folder may sign in as (`mw login --here`); that sign-in is ended as soon as it has made one.
- What takes more than that key (an environment, another id, forgetting a project, a package, the interviewer's
  template, the first page) is tried with it, and done with a key of just that act's scopes, made at the person's
  press, held in memory for that act and revoked as it ends, failed or not. No route of an agent's causes one.
- A program's package is added as the person picks it, never at the start.
- An engine left by a panel that was killed is found by the program's own refusal to serve a folder twice, which says
  where it is served. It is stopped as its owner, and a new one is started: the engine in use is always a child of the
  panel, so the key goes only to a port that child holds.
- This supersedes 0035 in part: the key granted in a terminal is for a Mythwright the person connects, and
  `MW_TOKEN_FILE`, `MW_TOKEN` and `MW_URL` are no longer read.

## Reasons

- The person asked for an application, not for a service to run and grant. Nothing of it needs them now.
- Another Mythwright on the machine, the person's or a colleague's, can no longer be reached by mistake.
- The scopes stay narrow at rest, though the engine is ArgoFab's own: a key that is kept is a key that can be taken.

## Alternatives considered

- **One key that holds all its owner holds.** Simpler, and the engine is ArgoFab's own; but it would lie in a file,
  holding `shell` and `admin` for good, for a few presses a project.
- **Going on with an engine left running.** Its agents' turns would not be cut. Its end could be learnt only by
  asking, and meanwhile the key would go to whatever had taken its port.
- **A profile of the person's Mythwright (`mw up --profile`).** It would be in their settings and in `mw profiles`.
- **Keeping sessions begun on another Mythwright working.** Nobody has any to keep (the owner's word); such a session
  stays on disk, and the panel says in a sentence that it was building elsewhere.

## Consequences

- Until Mythwright has a flag for its settings folder (mythwright-1494), the engine's is moved by `XDG_CONFIG_HOME`.
  An agent it starts with no wall, and a command a blueprint runs, inherit that and look there for their own settings.
  The panel starts no agent with no wall: a team's members are written with `wall = "on"`, and an agent behind a wall is
  not handed the variable.
- Until `serve` ends with what started it (mythwright-1495), a panel that is killed leaves its engine running until
  the next start. Until a stop can end what a project hosts (mythwright-1496), a service started there outlives it.
- Agents are asked again for work that was cut by a stop, as after any stop of Mythwright's.
- The program is 285 MB as installed today, which is the release's to settle.
- Measured once on the owner's machine, 2026-12-15, Mythwright 0.5.2: a first start answers, its key made, 0.2 to
  0.35 s after the panel is asked for; with one project it takes about 140 MB at rest, 42 MB of it its own.

## Where it lives

`server/engine.ts`, the ways in `server/mythwright.ts` (`Way`, `connected`, `either`), `allowed` and `TAKES` in
`server/factory.ts`; checked by `test/engine.test.ts` against a stand-in program (`test/standin-engine.mjs`), which the
browser checks run on too, and by `node test/engine.ts` against the real one.
