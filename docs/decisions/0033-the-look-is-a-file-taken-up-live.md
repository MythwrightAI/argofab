# 0033: The look and the profile are files of the data folder, taken up live

## Status

accepted

## Date

2026-12-13

## Context

The owner, 2026-12-13: "I expect Mythwright to make more convenient where updating a config toml etc file delivers
dynamic updates to the application" (Mythwright card 1381 makes that general). The panel's layout and feel (the slides'
first line, the gaps, the column, the chevrons' distance, the fit levels, the type, the motion, the backdrop) were
constants in the stylesheet and the code, and a change needed a rebuild. The same day the owner asked for a Profile
in Help and settings, which the agent reads at every new interview.

## Decision

- **look.toml** in the data folder holds the look and feel. Its defaults stay in code (`shared/look.ts`, one table of
  keys); the file is written once with every key commented out, each with what it is, its unit and its default, and a
  line set there overrides it.
- **profile.toml** holds the person's profile, written by Help and settings and by hand alike.
- The server follows each with `fs.watch` on its folder (no polling), checks it, and pushes what it says with the
  state over the server-sent events; the page puts the look on its root as CSS variables and props, with no reload.
- A file that cannot be read keeps the last good values, says one sentence of why in Help and settings, and logs it.
- In a channel's interview (0030) the project's own file `argofab/look.toml` is laid over the data folder's, followed
  through the factory's `project.file.changed`.
- The front screen's line and examples and the nudge's wait are in look.toml too, over settings.toml's where set.

## Reasons

A value someone tunes by eye is tuned fastest where it is changed and seen at once, without a build. One table of keys
keeps the defaults, the checks, the comments and the CSS variables from drifting apart. Following the file, rather
than offering every value in the dialog, keeps Help and settings small and every value reachable.

## Alternatives considered

- **Every value in Help and settings.** Lost: twenty controls for values most people never touch, and nothing an agent
  or a script could change as easily.
- **Reading the file when the page loads.** Lost: the owner asked for changes delivered live.
- **Polling the file.** Lost: the panel is told, never looks (the rule of the page and the server alike).

## Consequences

Each value of the look has one key, one default and one check in `shared/look.ts`; a new one is a row there and a
variable where it is used. The stylesheet reads each through its `--look-*` variable with the default as its fallback,
so the page is right before the first state arrives. A value set in look.toml wins over Help and settings' own for the
same thing (the nudge's wait), and Help and settings says so rather than writing what would not hold.

## Where it lives

`shared/look.ts`, `shared/profile.ts`, `server/watched.ts`, `server/serve.ts` (`look`, `profile` in the state),
`server/channelled.ts` (`LOOK_FILE`), `ui/look.ts`, `ui/help.tsx`; `test/look.test.ts`, `test/profile.test.ts`,
`test/channel-parts.test.ts`, `test/browser-look.mjs`, `test/browser-profile.mjs`.
