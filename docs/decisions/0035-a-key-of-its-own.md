# 0035: A key of its own, granted once, never the person's sign-in

## Status

accepted

## Date

2026-12-13

## Context

Mythwright is the only authority (its decision 0043; the owner, 2026-12-13): it alone decides who may do what, and an
app on it holds one key with only the scopes it needs, granted once, revocable, and named in its record. ArgoFab read
the person's saved Mythwright session and acted as them with everything they may do. The coordinator, for the owner:
never read that file; choose the narrowest scopes from Mythwright's own documents, and say where Mythwright lacks
something to do it cleanly.

## Decision

- The panel acts in a factory with `MW_TOKEN_FILE` or `MW_TOKEN` where the person sets one, else with its own key for
  that address, kept in its settings (`<config>/mythwright/<address>.key`), refused where others may read it. The
  person's session file is never read.
- The person grants it once, in a terminal: `argofab grant` runs their own `mw key argofab` with the scopes of
  `KEY_SCOPES` and keeps what it prints. `mw keys` lists it and `mw key revoke` takes it away; the panel then says
  the factory no longer takes its key, and how to grant another.
- The scopes were found by asking a real factory until nothing the panel does was refused: the areas `projects`,
  `channels`, `board`, `records`, `search` and `inbox` whole, `agents:read|write`, `blueprints:read`, `fleet:read`,
  `emit:fleet.arranged`, and `run:` each of the fourteen blueprints a project's board, docs and fleet apply. No
  `admin`, `shell`, secrets, devices, `http:send` or `blueprints:run`.
- What takes more is the person's, as themselves, the command handed to them in the sentence: an environment (it takes
  `shell` and `secrets:use`), another id for a project (`admin`; the panel follows the new id after), and forgetting a
  project that runs things (`blueprints:run`, `admin`).

## Reasons

- One authority: what the panel may do is the key's, which the person sees, narrows and takes back in Mythwright, and
  what it did is named as the key in Mythwright's record.
- The key granted by the person's own `mw` keeps every credential of theirs inside Mythwright's own tools.

## Alternatives considered

- **A key with no scopes said.** It holds what its maker holds but `shell`, `admin` included for the owner: the person's
  whole reach again.
- **`blueprints:run` in place of the fourteen `run:` scopes.** Shorter, but it applies, loads and stops every
  blueprint.
- **Granting `shell` and `admin` for environments, ids and forgetting.** The three are rare and the person's; a key
  that holds them is no narrower than the session it replaced.

## Consequences

- Where Mythwright is short of doing this cleanly (said to the owner, 2026-12-13): a fleet's agents hold `projects`,
  `channels`, `board`, `records` and `search`, and nobody gives what they do not hold, so a key that makes a project
  with its fleet holds those areas whole; a project's setup applies fourteen blueprints each named by `run:`, and a
  fifteenth added to Mythwright refuses the panel until the key is granted again; there is no flow for an app to ask
  for a key that the person approves in the client, so it is a command in a terminal; a factory's first page takes
  whoever manages it; and stopping what runs for a project the key made takes `blueprints:run`.
- The panel's server lends the key to any local process that can reach it, until the panel has a credential of its own
  (the queue's next item).

## Where it lives

`server/mythwright.ts` (`reach`, `keyFile`, `KEY_SCOPES`, `noKey`), `cli/grant.ts`, `server/factory.ts` (the setup's
`mw` lines run with the key), `server/building.ts` (what is handed to the person); checked by `test/key.test.ts`
and against a real factory by `test/factory.ts`.
