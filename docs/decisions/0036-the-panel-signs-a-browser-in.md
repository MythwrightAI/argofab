# 0036: The panel signs a browser in, as `mw open` does

## Status

accepted

## Date

2026-12-13

## Context

Since 0035 the panel holds a key of the factory's. Its server listens on 127.0.0.1 and refused only a wrong `Host`
(421) and another page's `Origin` (403). Any process of this machine could send the right `Host` and no `Origin`, and
so act in the factory with the panel's key. The analyst's review named it, and the coordinator, for the owner
(2026-12-13), asked that the panel sign a browser in as Mythwright's `mw open` does: a one-time link, an HttpOnly
cookie and a page key on every request, with the desktop window still opening signed in.

## Decision

- **A link** signs a browser in once, within two minutes. `argofab serve` prints one as it starts (the command that
  started it apart prints it, never `.serve.log`), `argofab open` makes another, and `--window` opens the window with
  one. Its code rides in the address's fragment, which the browser never sends; the page trades it once at `/api/open`.
- **Whoever can write the panel's data folder may make a link**: its hash is a file under `<data>/panel/links/`, taken
  away as it is used. No other credential is needed to ask for one.
- **The cookie** is HttpOnly and SameSite=Strict, named after the port so two panels never replace each other's. It
  lasts thirty days, kept as a hash in `<data>/panel/signed.json`, so a restart keeps the page signed in.
- **The page key** is kept in the page's own storage, its own by its port, and sent as `x-page-key` with everything the
  page asks. A request is answered only with the cookie and the key together, since a browser sends a cookie of
  127.0.0.1 to every port of it.
- **What the browser fetches by itself** cannot carry a header, so its address says `by`, a value given with the key:
  `shows` opens the stream of events, an attached file and a figure; `frames` opens a prototype and a question's
  visual, which run what the agent wrote and can read their own address, and so are given a value that opens nothing
  else.
- **Refused without them**: every route of the person's, with a 401 whose sentence names the command that prints a
  link. The page itself and its files are served to anybody; a page not signed in shows that sentence and asks for
  nothing else. The agent's routes keep their own credential (0013). `/api/signout` lets a page's key go.

## Reasons

- The key the panel holds is the person's grant to the panel, not to every program of the machine.
- A link made in the data folder needs no second secret to hand out: who may write there is the person.
- The page key in the page's own storage is what a cookie cannot be: kept by the port.

## Alternatives considered

- **The cookie alone.** A browser sends it to every port of 127.0.0.1, so any local server the person's browser visits
  would be handed it.
- **A key in the address of every request.** It lands in the history and in what a frame can read.
- **A link that lasts as long as the server runs.** One printed into a terminal or a log could be used by whoever read
  it later; two minutes is long enough to paste.

## Consequences

- The owner opens the panel with a link from `argofab open` (or the one `serve` printed), once per browser; a reload
  or a restart keeps it signed in for thirty days.
- Checks sign in as a browser does (`test/signed.ts`, the rig's pages), and `test/signin.test.ts` holds the refusals.
- A prototype's frame knows its `frames` value; it opens other prototypes and visuals to a process that also holds
  the cookie, and nothing else.

## Where it lives

`server/signin.ts` (links, the signed pages, `cookieOf`), `server/serve.ts` (who asks, `/api/open`, `/api/signout`),
`cli/main.ts` (`open`, `serve`'s link), `ui/live.ts` (`signIn`, `pageKey`, `shown`, `get`), `ui/signin.tsx`, and the
checks `test/signin.test.ts`, `test/signed.ts` and `test/browser-signin.mjs`.
