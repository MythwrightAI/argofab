# 0014: Interview sessions are plain files, the transcript the one read back

## Status

superseded by [0030](0030-a-factory-from-the-first-message.md)

## Date

2026-12-11

## Context

The wizard's first half (0013) records a back and forth: the agent's questions, the person's answers, what the agent
understood, the steps, and the spec in its versions. The owner, 2026-12-11: "lets do a multistep workflow where you
record answers and ask questions and vice versa and by the end just provide a spec for me of what the desktop
application will entail." 0001 holds that ArgoFab works with no factory and no database.

## Decision

- Each interview is a folder, `data/sessions/<id>/` in the repository's own data folder (ignored by git; another
  with `--data` or `ARGOFAB_DATA`), and `data/open.json` names the one open now.
- `transcript.jsonl` is the session: every entry in order, one JSON object a line, appended and never rewritten, and
  the only file read back. What a session comes to (its step, its phase, the questions and answers, the notes, the
  spec) is a pure fold of it (`shared/session.ts`), which also holds every check a new entry must pass.
- Beside it, written again from the fold after each entry, for people and other programs to read: `session.json`
  (where it stands), `answers.json` (each question with its answer), `brief.md` (the notes under their steps: what we
  know so far) and `spec.md` (the spec as last written; every version is in the transcript). `cursor.json` keeps how
  far the agent has read.
- The spec is Markdown in a set shape (`SPEC_SECTIONS`: what it is, who it is for, screens and panels, must-haves for
  a first version, look and feel, platform, data and files, left for later, recommended stack, open questions);
  `spec write` says which sections it has no heading for, and takes it all the same.
- 0003's `carmack.toml`, the brief the generator reads, is not written yet: it is the second half's, made from an
  approved `spec.md` and `answers.json`.

## Reasons

- The owner's word, quoted above, and 0001: no factory and no database needed.
- An append-only transcript cannot be half-written into a different meaning, and replaying it is the test of every
  rule (the same entries always fold to the same state).
- Plain files are what an agent and a person can read, search and diff with nothing but their own tools, and what the
  second half will read to build from.

## Alternatives considered

- **SQLite.** Durable and queryable, but a dependency, and a file nobody reads without a tool.
- **One JSON file per session, rewritten whole.** Simpler to read, but every write risks the whole history, and
  versions of the spec would be overwritten.
- **Keeping it in Mythwright** (a project's table and pages). Ruled out for the wizard alone by 0001; the package in
  `mythwright/` may mirror sessions into a factory later.

## Consequences

- A session is copied, kept or deleted as a folder; nothing else must be kept in step.
- The server holds the open session in memory and is the only writer; two servers on one data folder would
  interleave. `serve --background` refuses to start a second from the same checkout.
- The transcript grows with every entry; an interview of tens of questions is a few tens of kilobytes, and the whole
  state is sent to the page on every change. A very long session would want the page told only what changed.

## Where it lives

- `server/store.ts` (the files), `shared/session.ts` (the fold, the checks, the brief), `shared/steps.ts` (the steps
  and the spec's sections); `test/session.test.ts` and `test/store.test.ts`.
