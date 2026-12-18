# ArgoFab

ArgoFab turns an idea for an editor into a spec, a prototype you can use and a build plan. Your own coding agent
interviews you about it in a panel in your browser. ArgoFab is a working name.

It is not a coding agent, and it runs none of its own for the interview. It is also not an editor you extend: what you
get is a project of yours.

## Status

True on 2026-12-17. There is no release yet; it runs from a checkout on Linux, or on Windows through WSL.

**Works today:** the interview, the spec, the prototype, the plan on a board, and setting up the team that builds it.

**Not yet:**

- Build sets the team up, but no card is worked. Mythwright refuses the team what it needs to take one, and the mend is
  Mythwright's.
- ▶ Run opens a prototype as an application of its own, not the application that was built.
- The lockfile holds the build's tools for Linux x64 only.

## What it needs

- **Node, with npm.** It was checked with Node 24.15.
- **Git and Python 3.11 or newer**, for `./check`, which asks Git for the files to read and so needs a Git checkout.
- **moon glass**, the design system the panel is built on, checked out beside this repository as `../moonglass`.
- **Mythwright**, the engine that keeps the plan and runs the team, installed on your machine. Without it, everything up
  to the plan still works.

[checked-with.toml](checked-with.toml) says the versions of moon glass and Mythwright this was last checked with. No other
project depends on ArgoFab.

## Build, check and run

Run these in this folder. The first downloads the tools `package.json` names into `node_modules/`. It is untried: so far
that folder has only been filled by copying.

```sh
npm ci
./check
```

`./check` ends with a line that begins `check passed in`. It fails where the moon glass beside it is another version, and
says which.

Starting the panel prints a link that signs one browser in, once, within two minutes. Treat it as a password until you
have used it.

```sh
./argofab serve --background
```

It says `Serving the panel on http://127.0.0.1:7794`, with the link under it. Open the link, and the panel asks you to
**Describe your next workspace**. Write a sentence and press Enter, and it offers the lines to paste to your agent.

`./argofab open` prints another link. To stop what you started:

```sh
./argofab serve --stop
```

It says `Stopped the server`. Your interviews stay in `data/`.

## Where next

- [How ArgoFab works](docs/guides/1-how-it-works.md) is the first of five short guides, which the panel shows too.
- [AGENTS.md](AGENTS.md) is for changing the code: its layout, its rules and its other checks.
- [The decisions](docs/decisions/README.md) say why it is as it is.

## Licence

Dual-licensed under either of the MIT licence ([LICENSE-MIT](LICENSE-MIT)) or the Apache License, Version 2.0
([LICENSE-APACHE](LICENSE-APACHE)), at your option.
