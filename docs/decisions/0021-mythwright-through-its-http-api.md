# 0021: ArgoFab talks to Mythwright through its HTTP API and its event stream

## Status

accepted

## Date

2026-12-12

## Context

Since 0019 ArgoFab reached Mythwright by running its command line, `mw`, as the person, and reading what it printed
(`--json`), and followed the board by reading `mw events --follow`. The owner then said where this goes: "moonglass is
the client frame on top of mythwright ... we should essentially replace mythwrights client with moonglass. argofab
will have a few of its own native ui elements but should be capable of wiring moonglass components to mythwright"
(2026-12-12). Agreed with them the same day: ArgoFab talks to Mythwright through its HTTP API, not by parsing `mw`
output.

## Decision

- ArgoFab's server reaches Mythwright through its HTTP API (`server/mythwright.ts`), and follows its event stream
  (`/api/events`, going on from its cursor) for the board, the kinds and the releases; the panel is told from that.
- It is the person who asks, as Mythwright's own command line finds them: the address said for ArgoFab
  (`ARGOFAB_MW_URL`, `factory_url`), else `MW_URL`, else the person's saved session's, else 127.0.0.1:7700; the
  credential `MW_TOKEN_FILE`, else `MW_TOKEN`, else the saved session (`<config>/mythwright/session.json`) where it is
  with that address. A credential is read when a request is sent, never printed, copied, kept or made.
- What the API has no door for still goes through `mw`, each a gap named for Mythwright: `mw help` (what Mythwright
  offers). The commands a setup item says stay `mw` lines, which the person reads and keeps.

## Reasons

- The owner's direction: moon glass becomes the client over Mythwright, and its components are wired to what the
  API and its events say, as Mythwright's own client is.
- One contract: the HTTP API is what Mythwright writes down and checks (its routes page, its schema); what `mw`
  prints is for people, and a command's words may change.
- The event stream says when the factory is back after it stopped or started again (the stream opens again), which
  following a command's output did not.

## Alternatives considered

- **Keep running `mw` and reading its JSON.** Works, and every call starts a process; the shape is the command's,
  not the API's, and moon glass's components could not be wired to it in a page.
- **A key of ArgoFab's own.** Would be made unasked and kept somewhere; the person's sign-in is what `mw` already
  uses, and holds what the person holds.

## Consequences

- The checks use a stand-in factory over HTTP (`test/standin-factory.mjs`) and a stand-in `mw` for what is left;
  `test/factory.ts` runs the same against a real factory of its own.
- A route Mythwright lacks is a Mythwright card, not a workaround here.

## Where it lives

- `server/mythwright.ts`, `server/factory.ts`, `test/standin-factory.mjs`, `test/standin-mw.mjs`.
