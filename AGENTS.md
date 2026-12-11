# carmack-factory: a guide for agents

How to work on this repository. It holds itself to the discipline Mythwright holds itself to; Mythwright's own
`AGENTS.md` (Part 2, in the application's repository) is the long form of every rule here. Read
[README.md](README.md) for what carmack-factory is, and the spec, the factory page @-topics-1272.

## The gate

```sh
./check          # every gate; it passes before work is called done
./check --fast   # the gates that build nothing
```

Python's standard library and git, nothing to install. It runs:

- **ledger**: every entry of `docs/decisions/` has the template's sections and a status of `accepted`, `proposed` or
  `superseded by` an entry that exists, and the README's index lists every entry with its status and date;
- **sizes**: a source file stays under 1,000 lines and a crate's source under 25,000 (Mythwright's ceilings). Split
  before you add. Markdown, lock files and what tools write are not held;
- **budget**: the last line of `docs/build-history.csv` within `build-budget.toml`, and Cargo.lock's packages within
  `packages`. Nothing is measured yet, and the gate says so;
- once there is a Cargo.toml, **fmt**, **clippy** (`-D warnings`, no `#[allow]`) and **test**, all `--offline`,
  with nothing to change in `./check`.

On a machine shared with others, hold it back: `CARGO_BUILD_JOBS=8 nice ./check`.

## The decisions ledger

[docs/decisions/](docs/decisions/README.md) records each architectural decision with its reasons, the alternatives
that lost, and the owner's word with its date. Read the entries that touch an area **before you propose new
structure** there. An accepted decision holds; a proposal against one names it and argues for a new entry. A
reversal is a **new entry that supersedes the old**, whose Status alone changes to `superseded by [NNNN](...)`: never
an edit of what it said, never a deletion. A question the spec still has open becomes an entry when it is answered.

## Build times

Nothing is built here yet. When there is, build times are recorded in the factory, never by a script writing rows,
as carmack-canvas records its own:

- `./build-times` (it says there is nothing to build until there is a Cargo.toml) measures the build, after a change
  at the bottom and top of the workspace (fill in `[measure]` of `build-budget.toml`) and every test; `--clean` adds
  a build from nothing. It adds a line to `docs/build-history.csv` (commit it) and says each build as an event,
  `carmack-factory.build.ran`, from `carmack-factory-build`.
- In the factory, the project's **Build times** pipeline (`insights/build-times.toml`, Mythwright's example with the
  topic made this project's own) hears it and fills the **Build-times** table. Set it with
  `mw pipeline set carmack-factory insights/build-times.toml`.
- Write the first figures into `build-budget.toml` with a line saying when and at what load they were measured.

**The key** that says the events may say that one topic and nothing else. It is a password: never in the repository,
a command line, a channel or a log. A person makes their own, into a file only they can read, outside the
repository:

```sh
umask 077; mkdir -p ~/.config/carmack-factory
mw key carmack-factory-build --scope emit:carmack-factory.build.ran > ~/.config/carmack-factory/build-times.key
```

`./build-times` reads it from there (or from the file `BUILD_TIMES_KEY_FILE` names) and hands it to `mw` as that
file (`MW_TOKEN_FILE`). It refuses a key file others may read.

## Use mw before writing a script

Before you write a script to time, record, schedule, check, publish or automate anything, see whether `mw` does it
(`mw measure`, `mw emit` with a key that may say one topic and a pipeline that fills a table, the project's
blueprints and triggers, `mw page`, `mw api`; `mw help`). A script only where `mw` has no way, and say so where your
work is reviewed: that gap is worth a card for Mythwright. `./build-times` is one: `mw measure` times a command but
says its own topic and fields, not the build-times contract's, and keeps no history for a gate.

## Rules of the repository

- It works with no factory (decision 0001); the package in `mythwright/` never ships with Mythwright (0002) and uses
  only what any package may use.
- Recipes say what a stack is, never when to use it: that judgment is the interviewing agent's (0003).
- Never download or install anything without the owner's word; cargo is run `--offline`.
- Written as if public: nothing personal in a commit or a file. Keys go in `~/.config`, never here (`*.key` is
  ignored all the same).
