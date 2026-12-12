# 0017: The interview's steps are a table the person edits, kept as a file shaped like a Mythwright table

## Status

superseded by [0018](0018-objectives-proposed-by-the-agent-after-the-first-answer.md)

## Date

2026-12-11

## Context

The interview went over seven fixed steps (Purpose, Users, Must-haves, Look and feel, Platform, Data and files,
Confirm). The owner, 2026-12-11: "this should just be a table of steps and should be formatted in a way where a user
can easily add more steps they want to include for the context. built off of mythwright's tables." Decision 0001
holds that ArgoFab runs with no factory.

## Decision

- **A Steps table**: a row per step with its order, its name, what to learn there (a sentence the agent reads) and its
  state (to do, current, done; kept by the session). The person adds, renames, reorders (Alt+↑/↓ or dragging) and
  removes rows; the seven steps are its defaults. The panel draws it with moon glass's windowed table (modelled on
  Mythwright's), Enter editing the row chosen, Tab across its cells, a "New step" row at its foot. The steps bar
  beside the Interview and the Spec is a compact view of it, and opens it ("Edit steps", `T`).
- **The defaults are a file**, `<data>/steps.toml`, written from the built-in steps the first time it is read, and
  rewritten by "Make these the defaults". **TOML**, because it is how Mythwright mirrors a table's rows as files (a
  `[table]` naming its fields and their kinds, then a `[[step]]` per row, a typed value per field), and because it
  keeps the sentence of guidance readable and editable by hand, where CSV would quote it.
- **Each session keeps its own copy**: a `steps` entry in its transcript as it begins, and one for each change; its
  folder has its own `steps.toml`. Changing the defaults never rewrites a session.
- **The agent** reads them with `argofab steps`, moves to any of them with `argofab step <name>`, and is told by
  `wait` when the person changes them; AGENT-INSTRUCTIONS.md asks it to go over the person's steps in their order and
  to give each step they added a section in the spec.
- **Later, with a Mythwright seed connected**, the Steps table can be a real Mythwright table, its rows this file's
  rows and the file its mirror. Nothing connects to Mythwright now.

## Reasons

- The owner's word, quoted above.
- What the interview covers is the person's to shape: a film studio's editor needs a step a game editor does not.
- A file shaped like a Mythwright table's mirror lets the later connection be a change of where the rows live, not of
  their shape; and keeps 0001: no factory needed.

## Alternatives considered

- **CSV.** Plain and table-like, but no kinds, and the guidance sentences need quoting.
- **JSON.** Typed, but not how Mythwright mirrors tables, and unkind to edit by hand.
- **Steps only in code**, as before. Ruled out by the owner.

## Consequences

- The steps are no longer fixed: everything that showed them (the bar, the CLI, the brief, the spec's sections and
  the step a heading belongs to) reads the session's own.
- moon glass's table chooses rows and does not edit cells yet; a row is edited in a strip beneath it until the kit's
  table edits in place.

## Where it lives

- `shared/steps.ts` (`Step`, `DEFAULT_STEPS`, `stepsChange`), `shared/session.ts` (the `steps` entry and its checks),
  `server/stepsfile.ts` (the file), `server/store.ts` (each session's copy), `cli/print.ts` (`steps`),
  `ui/stepstable.tsx`, `ui/steprail.tsx`; `test/store.test.ts`, `test/session.test.ts`, `test/parse.test.ts`,
  `test/loop.test.ts`, `test/browser.mjs`.
