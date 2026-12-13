# 0032: The spec, the prototype, the objectives and the pins are the project's

## Status

accepted

## Date

2026-12-13

## Context

0030 said the spec, the prototype, the objectives and the pins of an interview held in a channel are the project's
(its step A4), and 0031 kept them on ArgoFab's own door until then. The coordinator, 2026-12-13, for the owner, set
how: the spec a page "Spec" revised through Mythwright's pages, Approve a `decide` block at its top for people; the
prototype the project's file `prototype/index.html`, a template's prototype written there too; the objectives and the
pins tables of the project, a pin's thread its record's comments; all read back as the channel is; ArgoFab's old
verbs for them gone in a channel's interview only; and a second agent per project allowed, invited beside started.

This supersedes 0031, whose template held no scope to write a project's file. All 0031 decided holds as it was, but
for what is said below.

## Decision

- **Files** (the default): as 0023 and 0031 said; nothing here changes an interview of files.
- **Channel**: each part is the project's, written by the agent with `mw` as itself, and by the person's presses in
  the panel as them; the panel follows the factory's events for each (`topic.revised`, `topic.decided`,
  `record.*` of the two tables, `project.file.changed`) and reads it back into the session's entries, as it reads
  the channel. It never polls.
  - **The spec** is the project's page "Spec". Each revision whose text (its body without the Approve block) changed
    is a version; its pictures are its figures. **Approve** is its `decide` block named `approve`, `who: people`; the panel's Approve presses it as
    the person, and the approval is read back from its history, of the spec and the prototype as they stood then.
    The plan is still drafted with the spec and approved with it (0020 as carried into 0030).
  - **The prototype** is the project's file `prototype/index.html`; each content it has held is a version, kept by
    the panel, which serves it under 0015's policy as before. `prototype from` writes the template's prototype there
    as the agent, with its own credential, and the template's name beside it (`prototype/template.txt`).
  - **The objectives** are the table `objectives` (`title`, `step`, `learn`, `order`, `fixed`, `notes`); an
    objective's notes are its `notes`. The person's changes are written to the rows as them.
  - **The pins** are the table `pins` (`title` the comment, `pin`, `target`, `figure`, `version`, `x`, `y`, `view`,
    `spot`, `resolved`); a pin's thread is its row's comments.
  - The panel makes both tables with the project, as the person (the shipped blueprint `std/table`, then a column at
    a time), since an agent holds no `blueprints:run` or `columns`.
  - ArgoFab's own door refuses the agent its old verbs for them (note, objectives, spec, prototype, pin replies), each
    with the `mw` command that does it now. The plan, the team, the setup and the name stay on it.
- **The template** `argofab-interviewer` also holds `projects:write`, the scope Mythwright asks for writing a
  project's file; Mythwright has none narrower. One an earlier panel wrote, unchanged, is written again so; one the
  person changed is left as they left it.
- **Names**: the person's own agent is `<project>-interviewer`, one the factory starts `<project>-<program>-interviewer`
  (a number after it where that one is taken), so both may be in one project.

## Reasons

- 0030's: one history, in one place, nothing kept twice; the person sees and changes each part in Mythwright's own
  client as in the panel (philosophy 0001).
- The agent writes what it writes as itself; the person's presses are theirs (0030's rule of who says what).

## Alternatives considered

- **ArgoFab writes the agent's parts for it, as the person.** It would put the person's name on what the agent wrote.
- **The prototype as a record's attachment**, which `records:write` already allows. Not a file of the project the
  build can take up, and not what 0030 and the spec say.
- **Keep `projects:write` out until Mythwright has a scope for a project's files alone.** The prototype would then
  have no way in. Chosen against for now, and said here: within its one project, `projects:write` also lets the
  agent change that project's settings, which 0031 kept from it. A narrower scope is Mythwright's card 1379; when it
  lands, the template holds it in place of `projects:write` (the plan, on the coordinator's word the same day). Until
  then a channel's interview runs only on the trial panel, and whether to hold it until then is the owner's.

## Consequences

- A factory's interviewing agents may write their project's files and settings; never another project's (an agent
  opens only its own).
- Approve waits on the agent having written the Approve block at the spec's top; the panel says so where it has not.
- The spec's figures are the page's own pictures (`mw record attach <page>`, named in its body as
  `![…](attachment:<id>)`); the panel keeps each with the version that names it and shows it as it shows a figure.
- The instructions page names every agent brought in: the panel changes that one line as another comes, the rest of
  the page left as the person has it.

## Where it lives

`server/projected.ts` (the parts: reading back, the person's presses, the tables), `server/channelled.ts` (following,
the template, the names, `prototype from`), `server/serve.ts` (the routes), `INTERVIEWER.md` (what the agent is told).
Checked by `test/channel-parts.test.ts` against the stand-in (`test/standin-parts.mjs`) and by `test/factory.ts`
against a real factory of its own.
