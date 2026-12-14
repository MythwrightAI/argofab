# 0018: Objectives, proposed by the agent after the first answer, in place of fixed steps

## Status

accepted

## Date

2026-12-11

## Context

Accepted 2026-12-13 on the owner's word: "ok yeah accept".

0017 made the interview's seven steps a table the person edits, starting from defaults in the data folder. The owner,
2026-12-11: "in the first step, remove these steps / keep them out of view. when the user asks for what they want,
then we come up with an initial list of objectives. it could just be gather more information." This entry replaces
0017: the table stays, but nothing fills it before the person has said what they want, and it is the agent that
fills it.

## Decision

- A session begins with **no objectives**, and the panel shows no bar until there are some: the front screen and the
  first question stand alone.
- **Right after the person's first answer, the agent proposes an initial list of objectives** fitted to it, as few as
  it can, as small as "Gather more information": `argofab objectives set` (one a line, "name | what to learn or
  do"); `argofab objectives` lists them. It may revise them as it learns; each revision is shown to the person with
  what changed.
- The **Objectives table** is 0017's table: the person adds, renames, reorders and removes, and `wait` tells the agent.
  Each session's own list is in its transcript (`steps` entries) and mirrored in its folder's `steps.toml`.
- **The seven steps** are no longer defaults: they are kinds of objective the instructions suggest the agent may draw
  on. The defaults file and "Make these the defaults" are gone. A session from before objectives keeps its seven.
- The spec keeps its shape; an objective asks for no section of its own.

## Reasons

- The owner's word, quoted above.
- What an interview has to find out depends on what was asked for: a photo editor and a Bloomberg terminal share few
  questions. The agent, having read the first answer, is the one to say.
- Nothing shown before the first answer keeps the opening to one question.

## Alternatives considered

- **0017's defaults, edited by the person.** Seven steps before anything is known about the editor; ruled out by the
  owner.
- **Objectives the person writes before the interview.** Asks them to plan what the agent is better placed to plan.

## Consequences

- The internal entries keep the name `steps`, and `step <name>` still moves the current objective; what people and
  agents read says "objectives".
- An agent that never proposes objectives runs an interview with no bar; the instructions and `session` tell it to.
- The crew (setting up the editor's development infrastructure in Mythwright) waits on the owner's word on where
  Mythwright attaches; its decision, when written, takes the next number.

## Where it lives

- `shared/session.ts` (the `steps` entry, from the agent too), `server/store.ts` (sessions begin with none),
  `server/serve.ts` (`/api/agent/objectives`), `cli/` (`objectives`, `objectives set`), `ui/steprail.tsx`,
  `ui/stepstable.tsx`, `ui/interview.tsx` (revisions shown), `AGENT-INSTRUCTIONS.md`; `test/store.test.ts`,
  `test/session.test.ts`, `test/parse.test.ts`, `test/loop.test.ts`, `test/browser.mjs`.
