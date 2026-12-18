# 0051: Background work is read of Mythwright and pressed there, and the panel's key may do so

## Status

proposed

## Date

2026-12-18

## Context

The owner asked on 2026-12-15 for one small control in the panel and in every app made with it: On, Quiet while I work,
or Paused, drawn by moon glass, keeping no state of its own (argofab-69). Mythwright has had the switch since its card
1515: one route, `/api/work`. Asked of the real program, three things were found that the card did not foresee. Quiet is
a lease of ten minutes, which an app asks for again while it is in use. Stopping, starting and turning down are each a
scope held by its name alone, so a key with `projects` whole may do none of them. And the first release with the route
still said the version before it.

## Decision

- **Paused is Mythwright's alone.** It is shown where Mythwright says every project asked of is stopped, whoever stopped
  it, and is asked as a safe stop: what is at work is finished, and nothing new begins.
- **On or Quiet while I work is the person's choice, kept by the panel** (`background` in `<data>/settings.toml`, `quiet`
  to begin with). While it is Quiet, the panel asks for the lease again as the person uses it, so it ends by itself
  once they stop.
- **What it reaches.** In the panel's own engine, all of the work there. In a Mythwright the person connected, this
  interview's project and nothing else of theirs.
- **The panel's key gains `projects:stop`, `projects:start` and `projects:quiet`.** The engine's kept key is made anew
  where it lacks one, and the old one revoked; the person's is granted again by them.
- **Whether it can is asked of the route, never told by a version.** Where there is none, there is no mark, key or line,
  and About says why.

## Reasons

A control that remembered how the work stands would disagree with Mythwright as soon as anything else stopped it, as Stop
and Start in the plan will (argofab-101). The choice of Quiet cannot be read back from a lease that has run out, so that
much has to be kept. A safe stop loses nothing a person would miss, and takes no question to answer. The scopes are three
names more in a key that stays a list of names (0035, 0044).

## Alternatives considered

- **Keep nothing, and show On or Quiet as Mythwright says it stands.** The choice would turn itself to On ten minutes
  after the person went away, and Quiet could never be what an app begins with.
- **Stop at once, cutting what is at work.** Faster, and a turn cut short is taken up again, but it spends the work of
  that turn for a press that only asks for calm.
- **A key made for each press and revoked after, as for what takes more (0044).** Quiet is asked for with no press of
  the person's, every few minutes.
- **Stop all of a connected Mythwright.** Their other projects are none of the panel's.

## Consequences

The panel knows that it is in use, not that the computer is, and the line under Quiet says so. A connected Mythwright
granted before this reads how the work stands, but refuses a press until the key is granted anew, which the refusal
says how to do. In the panel's own engine the person is not signed in, so the control leads to the Plan there, and to
the project's page in a Mythwright they connected. The apps made with the panel get theirs next.

## Where it lives

`server/work.ts`, `shared/work.ts`, `ui/work.tsx`, `KEY_SCOPES` and `lacking` in `server/mythwright.ts`, `Engine.keyed`
in `server/engine.ts`, `cli/grant.ts`; held by `test/work.test.ts`, `test/browser-work.mjs` and `test/engine.ts`.
