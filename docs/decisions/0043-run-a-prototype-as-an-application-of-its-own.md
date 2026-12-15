# 0043: Run a prototype as an application of its own, shown from the panel at an address of its own

## Status

accepted

## Date

2026-12-15

## Context

The owner, 2026-12-14 (card argofab-44): "instead of open alone, use a play icon with "run" which essentially tries
downloading the application and ran on its own". Open alone showed the prototype in a browser's tab, or over the
panel's own window. A run is to be a program of its own on the taskbar, in moon glass's window (moon glass's
decision 0049).

That window either opens an address (`--url`) or serves a folder (`--dist`). A folder's pages are held to scripts that
are files of the folder (`script-src 'self'`) and to no frame (`frame-ancestors 'none'`). A prototype is one page with
its scripts in it, as the agent writes it and as moon glass's templates export it, so served as a folder it would not
run. The window keeps no sign-in of the panel's either, and the panel answers only a page signed in (0036).

## Decision

▶ Run (R) writes the version shown out as a folder of the session's, `run/<project>-v<N>/index.html`: the page with
the prototype's policy said first in its own head, so it fetches nothing even opened by hand. It then starts moon
glass's window as an app of its own (its id the project's and the version's, its title "<project>, prototype vN")
on an address of the panel's, `/run/<session>/<N>/<secret>`. The secret is made once a version, kept beside the folders
for the person alone, and opens that one version and nothing else, held to the prototype's policy as a page of no
origin. Where no window program is found, Run says so in a sentence, the folder is saved all the same, and the prototype
opens in a tab as Open alone did.

## Reasons

- The prototype runs as it ran in the panel, under the same policy, with nothing rewritten: a page whose scripts were
  moved into files would lose its inline handlers, and would keep storage of its own in the window.
- The secret opens one page the agent wrote, which reaches neither the panel nor its API; it lends nothing of the
  person's or the factory's. Every other address stays behind the sign-in of 0036.
- The folder is the download the owner asked for, kept with the session, and the same each time a version is run.

## Alternatives considered

- **The window serving the folder (`--dist`).** It is a program on its own after the panel stops, but its policy
  refuses the prototype's scripts; changing that policy is moon glass's, for every app.
- **Scripts moved into files of the folder.** Runs under `--dist`, but inline handlers and `javascript:` links break,
  and the page then has the window's storage, which a prototype must not keep.
- **A sign-in link for the window.** It would give the window a page key that opens every route of the panel.

## Consequences

- A run's window shows the prototype while the panel is served; with the panel stopped, the folder still opens in a
  browser.
- Run on an earlier version runs that version. Run again rewrites its folder and starts the window with the same
  address, and a window of that version still open is brought forward, as the window does for one app id.
- The panel's server starts a program at a press of the signed-in page: the window's, found as `serve --window` finds
  it, given only the address, the id, the title and the icon. Nothing the agent wrote is a part of that command but
  the project's name, as the title.

## Where it lives

`server/run.ts` (the folder, its page, the names and the secret), `server/serve.ts` (`POST /api/run`, `GET /run/…`),
`cli/window.ts` (`openWindow` with an app's own name), `ui/sides.tsx` (▶ Run). `test/run.test.ts`, `test/loop.test.ts`
(the folder, the address, the window stood in by `test/standin-window.mjs`), and `test/browser-versions.mjs`.
