# 0050: The package: one folder that carries what it runs, its engine from a Mythwright release

## Status

accepted

## Date

2026-12-16

## Context

0048 said what a release carries: Mythwright's own package for the system, at the version `checked-with.toml` says,
built without its window, unpacked as `engine/` with its program named `argofab-engine`, and nothing installed outside
ArgoFab's folder. It left the making of it unbuilt, as ArgoFab had no release tooling (card argofab-65). Making it showed
three things 0048 did not say. The server runs moon glass's sources as it goes, and a template is made into a prototype
with esbuild, so both have to be carried. Mythwright's package has pages that tell a person to run `mw up`. And About
said "commit unknown" in a folder that is no git checkout.

Mythwright 0.5.3 is released: merged to its main from its release branch (7d7b30d26), and untagged until the owner
tags it. It is the version the owner's own factory runs.

This amends 0048 and changes none of what it decided.

## Decision

- **`./package --engine <Mythwright's package>`** makes the package of the system it is run on, under `target/package`:
  one folder named `argofab-<version>-<system>-<processor>`, the same folder as one file (`.tar.gz`, or `.zip` on
  Windows), and that file's SHA-256 beside it. Until there is a release its version is `dev-<commit>`.
- **The folder holds:**
  - `start` (`start.cmd` on Windows) to run, and `README.md` and `NOTICES.md` to read;
  - `argofab/`: the files that run, as git keeps them; the panel built, with no source maps; `release.toml`, which
    says the commit it was made from (and its version, once one is given), read by About where there is no git; and
    `engine/`;
  - `moonglass/`: its `src/`, `scripts/` and licences, at the version `checked-with.toml` says;
  - `modules/`: esbuild, its program for the system, and preact, which a template is made with.
- **The engine is Mythwright's own package**, made by `cargo xtask package --no-window` from a Mythwright release's
  commit, and from its tag once there is one. It is unpacked whole but for `README.md` and `FIRST-RUN.md`, and its
  program is renamed. Its licences, its third-party notices and its line of which revision it is stay beside it.
- **`./package` refuses**, in a sentence saying what to do: an engine of another version than `checked-with.toml`'s
  (asked of its program, `version --json`), one with the window in it, one for another system, and a moon glass beside
  it of another version than `checked-with.toml`'s.
- **`NOTICES.md` lists everything it carries**, each part with its version and licence. That is ArgoFab, moon glass,
  Mythwright and what it bundles, and every package of `node_modules` the panel's bundle holds, read from the bundle's
  own metafile (`./build`'s, where `ARGOFAB_METAFILE` names one), with the licence texts in `notices/`. It ends with
  "Powered by Mythwright: the open-source engine ArgoFab builds with."
- **Made and tried on Linux alone.** macOS has the same shape, a `.tar.gz` and `start`. Windows has the same shape, a
  `.zip` and `start.cmd`, with `argofab-engine.exe` and esbuild's program for Windows. Neither has been made or run.

## Reasons

- The server imports moon glass's sources as it runs, from beside its own folder, and a template is bundled when it is
  asked for. Without them the package would start and then fail at the first template.
- Mythwright's pages of how to install and start it are true of Mythwright alone. In ArgoFab's folder they are the "what
  is this, and should I install it?" that 0048 rules out. Its licences and notices are what must stay, and do.
- A release's engine is a release's: the one the owner's factory runs and other people may download, not whatever a
  checkout is at.
- The version is asked of the engine's program, as the panel asks it, because the package's name could be renamed.

## Alternatives considered

- **Building the engine from the installed copy's checkout as it stands.** It is whatever was last installed, often
  between releases.
- **A package from a tag only.** 0.5.3 is released and untagged until the owner tags it; the commit is the release's
  all the same.
- **Bundling the server and moon glass into one file.** It would carry less, but it would be a second way of running
  the server, apart from the one every check runs.
- **Keeping Mythwright's package byte for byte.** Its README tells a person to run another program and install it in
  their menu.

## Consequences

- Measured on Linux, 2026-12-16, with Mythwright 0.5.3 (7d7b30d26), at a load of about 20: the folder is 240 MB
  unpacked, 210 MB of it the engine (its program 191 MB, its client 19 MB), and 87 MB as its `.tar.gz`. Mythwright's
  own package is 72.5 MB of that; its release build took 13 minutes on six processors.
- Tried from an unpacked copy with a home of its own. `start` serves the panel and starts the engine, which is listed as
  `argofab-engine`, listens on loopback alone and ends with the panel. About says "Powered by Mythwright: The
  open-source engine ArgoFab builds with, version 0.5.3, inside this app". Nothing was written in the home, and nothing
  in the folder but its data.
- **Node 22.18 or newer is needed beside it, and is not carried.** It is the one thing a person must have, and `start`
  says so in a sentence where it is missing. Carrying a runtime, or making the server one program, is the next
  decision before 0.1.0, and is the owner's.
- **Its data is inside the folder** (`argofab/data`, as from a checkout). A new version unpacked elsewhere does not see
  it until an upgrade is made that keeps it (0048, not built). Until then a person moves `argofab/data` across, or
  names a folder with `ARGOFAB_DATA`.
- Once an agent connects, its credential is kept in the person's settings folder (`~/.config/argofab`), as the command
  line keeps it. It is the one file outside the folder, and the README says so.
- Signing stays argofab-117's and the owner's. An engine outliving a killed panel stays mythwright-1495's (0048).

## Where it lives

`package`, the metafile in `build`, `releaseOf`, `VERSION` and `COMMIT` in `server/about.ts`, About in `ui/help.tsx`;
`release.toml` ignored by git and checked absent by `test/engine.test.ts`; the `sizes` gate holds `package`.
