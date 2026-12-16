# 0048: The engine a release carries, and the Mythwright version it was tested with

## Status

accepted

## Date

2026-12-16

## Context

0044 gave the panel a Mythwright of its own: this ArgoFab's copy beside it, else, from a checkout, the program an
installed Mythwright keeps. It left the release's side open ("the program is 285 MB as installed today, which is the
release's to settle"). The owner, 2026-12-16 (card argofab-65): "we definitely need that asap however I would say we
should allow both, our workflow is nice for developers but the other workflow is going to be needed for regular retail
users". The same day: people must never think "it's installing Mythwright, I don't know what Mythwright is, is it
malicious software?".

ArgoFab has no release tooling of its own yet: no package, no installer, no signing. Its 0.1.0 waits for the owner's
word. Mythwright has one: `cargo xtask package` makes a folder for a system, with the daemon, its client, the packages
that come with it, its licences, its third-party notices and a line saying which revision it is.

This amends 0044 and changes none of it but where its own copy is looked for.

## Decision

- **Both ways stay.** From a checkout the engine may be the installed Mythwright's program (for developers); a release
  carries its own copy (for everyone else). One named by `ARGOFAB_ENGINE` comes before either, for checks and
  developers.
- **The version it was tested with is written once**, as `mythwright` in `checked-with.toml`, beside moon glass's. It is
  set after `node test/engine.ts` and `node test/factory.ts` pass against a new Mythwright, as moon glass's is after its
  checks.
- **The program is asked its version before it is started**, with its own `version --json`. Every Mythwright since
  0.1.0 answers it, it starts nothing and takes no time, and it answers even for a program that then fails to start.
  What its API's meta says once it runs comes from the same function in the program, and is used where the file said
  none.
- **Where they differ, the panel says so and runs it all the same**: one sentence in About, and after the error where the
  board cannot be read. It names both versions and where the program comes from, and says what may mend it. Any
  difference counts, a nightly of the same version too. Nothing is refused.
- **What a release carries**, once there is one: Mythwright's own package for the system, at the version
  `checked-with.toml` says and built without its window, unpacked as `engine/` beside the panel, with its program
  renamed `argofab-engine` (`argofab-engine.exe` on Windows). Its licences and third-party notices stay in that folder
  and are listed in ArgoFab's own notices. `engine/` is ignored by git, so a checkout can try one there.
- **It is part of ArgoFab, never a second install.** For a person who downloads it:
  - one download, one app, one uninstall that takes the engine with it; nothing asks to install Mythwright;
  - no administrator's rights, no system service, no start at sign-in, nothing added to `PATH`;
  - it runs only while ArgoFab runs, and is ended with it;
  - it listens on the loopback address alone, so no system asks to let it through a firewall;
  - it is listed among processes as `argofab-engine`, never as an unknown name;
  - its data, settings and log are in ArgoFab's own data folder (`<data>/engine/`, 0044);
  - Mythwright is named once, plainly, never as a warning: "Powered by Mythwright: the open-source engine ArgoFab
    builds with" in About, and in the notices with its licence.

## Reasons

- A developer runs the Mythwright they work on, and a person who downloads an app should need nothing else. Neither
  way serves both.
- A version that differs is the likeliest cause of a build going wrong in a checkout, and it is said where the person
  looks when it does. Refusing would stop a developer for a difference that is usually harmless.
- The program's own answer is the surest: it is the very file about to run, asked before it runs. The API's answer
  needs it running, and says nothing of one that cannot start.
- A name the person does not know, a second installer, a firewall prompt or a process outliving the app are what make
  software look like something it is not. Each is avoided by how the engine is carried and started, not by a dialog
  explaining it.

## Alternatives considered

- **Only a release's own copy.** Developers would have to package Mythwright for every change they try.
- **Refusing another version.** Safe for a release, which carries the right one anyway; a needless stop for a developer.
- **Reading the version from the API alone.** It is the same function's answer, but only once the program runs: an
  engine that cannot start would not be said by its version, which is when it matters most.
- **Installing Mythwright beside ArgoFab, as a program of its own.** It would be in the person's programs and on their
  `PATH`, upgraded apart, and exactly the "what is this?" the owner does not want.
- **Keeping the program's name, `mw` or `factory`.** Nothing in it depends on its file's name; an unknown name in a list
  of processes is what raises the question.

## Consequences

- Built now: the version written once, the program asked before it starts, the sentence where they differ, the release's
  copy looked for as `engine/argofab-engine`, and its folder ignored by git. `node test/engine.ts` says the name the engine
  is listed under and checks that it listens on loopback alone.
- Not built, as ArgoFab has no release tooling: making the package, unpacking Mythwright's into it, the notices, an
  installer, and an upgrade that keeps the engine's data (played first, as Mythwright's own upgrades are). Mythwright's
  program carries its data's migrations, so an ArgoFab that carries a newer Mythwright upgrades that data as it starts.
- What it adds to the download, measured 2026-12-16 on Linux from the installed Mythwright 0.5.2: the program is 295 MB
  as built, 232 MB stripped, 93 MB stripped and gzipped, 48 MB stripped and in xz. Its client, which the engine may not
  need, is another 90 MB unpacked; its packages and window under 7 MB.
- Until `serve` ends with what started it (mythwright-1495), an ArgoFab that is killed leaves its engine running until it
  is opened again (0044). That breaks "never outlives it", and is the one item above that does not hold yet.
- Where processes are listed with their command line, the folders the engine is given show there too.
- Signing is the owner's decision. What it would need: one publisher identity for both programs, the panel's and
  `argofab-engine`; on Windows an Authenticode certificate for every `.exe`; on macOS a Developer ID, with the engine
  signed inside the app and the app notarised; on Linux, a signed checksum beside each download.

## Where it lives

`checked-with.toml` (`mythwright`), `checkedWith` and `MYTHWRIGHT` in `server/about.ts`, `programOf`, `OWN_PROGRAM`,
`programVersion` and `differsSaid` in `server/engine.ts`, About in `ui/help.tsx` and the notice in `ui/plan.tsx`.
Checked by `test/engine.test.ts` against the stand-in program, which says the version tested with unless told another,
by `test/browser-profile.mjs` in the browser, and by `node test/engine.ts` against the real program.
