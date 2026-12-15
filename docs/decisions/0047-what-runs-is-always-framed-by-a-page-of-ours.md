# 0047: What runs is always framed by a page of ours

## Status

accepted

## Date

2026-12-15

## Context

A prototype and a question's visual are pages an agent wrote, held as pages of no origin that may fetch nothing
(0015, 0026), and Run shows one in a window of its own (0043). The analyst's review of what a prototype may do next
(card argofab-97) found that this did not hold: a page may send its *own* frame to another address, with what it knows in
the address, and no policy of its own refuses that. The panel's page had no policy at all. Played in a browser, a
prototype alone in a tab reached a listener by five ways: its address, a refresh, a link, the top's address and a page
asked for ahead.

## Decision

- What runs is never the page itself. In the panel it is in a frame, and by itself, in a tab or in Run's window, the
  server answers with a page of ours that holds it in one. A browser says whether it asks for a page or a frame
  (`Sec-Fetch-Dest`), and the same address answers both.
- The page around says `frame-src 'self'`: its frame goes to this server and nowhere else. The panel says it too, with a
  strict policy of its own: its own files, no frame around it, no form sent away.
- The panel answers at `127.0.0.1` alone, and Run at `localhost` alone, each refusing what is the other's. A browser
  takes them for two sites, so the panel's cookie is never sent to Run.
- The page inside Run's window is given an address made from the window's secret, which says nothing of it.
- A framed page has a few lines of ours before anything of its own, which take out the peer connections, since they call
  an address whatever the policy says, and any frame it makes inside itself, which would have them again.
- An SVG drawn as a picture runs no script of its own.

## Reasons

- Only the page around a frame can refuse where that frame goes. So there must always be one, and it must be ours.
- The ways out are played in a browser against a listener, with one that nothing holds to show that it hears. A policy
  read and not tried is how this was missed.

## Alternatives considered

- **Another port, or `127.0.0.2`.** Cookies are not told apart by port, and the second does not reach this machine
  everywhere a person runs the panel.
- **`run.localhost`.** Told apart further from other programs' pages at `localhost`, but a Linux web view may not know
  the name. Nothing is kept at Run's address, so the plain one does.
- **The way out closed in the prototype's own page.** A page cannot be trusted to hold itself.

## Consequences

- The panel no longer opens at `localhost`: it says where it is.
- A prototype can have no frame inside it, and no shadow tree written in its words.
- No browser here knows a policy that refuses peer connections (Chromium 149 says it does not know `webrtc`), so that one
  way is closed by lines in the page, which a page could one day find a way round, and not by the browser.
- The folder Run writes, opened by hand from the disk, has no page of ours around it: it fetches nothing, but may send
  itself elsewhere. It says nothing that was kept, having nothing.
- Moon glass's own window is asked separately to open nothing outside for a frame in it (moonglass-152). It is not
  played here.

## Where it lives

`server/policies.ts`, `server/serve.ts` (the two addresses, `within`), `server/run.ts`; held by `test/policies.test.ts` and
`test/browser-leaks.mjs`.
