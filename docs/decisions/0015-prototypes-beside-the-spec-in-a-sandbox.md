# 0015: A clickable prototype beside the spec, run with no origin and no network

## Status

accepted

## Date

2026-12-11

## Context

Accepted 2026-12-13 on the owner's word: "ok yeah accept".

The wizard's first half ended in a spec (0013, 0014). The owner, 2026-12-11, having seen it: "from the specs here I
would also like to see a prototype so it's more than just words on a page." The agent writes the prototype; the
person's page shows it. What an agent writes is not to be trusted with the panel: a script in it must not answer
questions as the person, approve the spec, or send anything anywhere.

## Decision

- After the spec, the agent writes a clickable prototype of the main screen: one self-contained HTML file, with
  `argofab prototype write <file.html>` (or on standard input). Each write is a new version, in the transcript as the
  spec's are, and `prototype.html` beside `spec.md` in the session's folder.
- The panel shows it in a **Prototype** view beside the spec, full size, in an iframe with `sandbox="allow-scripts"`
  and never `allow-same-origin`, with a link to open it alone.
- The server serves it at `/prototype/<session>/<version>` with a Content-Security-Policy of `default-src 'none'`
  (inline scripts, styles, and `data:`/`blob:` pictures, fonts and media alone), `sandbox allow-scripts` (so opened
  alone in a tab it is just as sandboxed) and `frame-ancestors 'self'`. It runs in no origin of its own, fetches
  nothing, and a request it makes anyway carries `Origin: null`, which the server refuses.
- The person approves the spec and the prototype together (an approval names both versions, and is refused if a newer
  prototype has arrived); changes may be asked of the spec, the prototype or both, and the agent is told which.
- The page is sent no prototype's HTML in its state; the frame fetches the one it shows.

## Reasons

- The owner's word, quoted above.
- Two locks, so that one mistake is not enough: the sandbox attribute keeps the frame out of the panel, and the
  policy keeps it off the network and off the API, in the frame and alone in a tab alike.
- Agreeing on a sketch the person has touched catches what words miss; approving both together keeps the spec and the
  sketch from drifting apart.

## Alternatives considered

- **`srcdoc` in the frame.** It inherits the panel's own policy and cannot be opened alone with the same protection.
- **A second port or origin for prototypes.** Separation by origin, but another listener, and still needs the policy.
- **Screenshots or a static mock-up.** Nothing to touch, which is what the owner asked for.

## Consequences

- A prototype must carry everything itself; one that loads a font or a library from the web shows without it.
  `prototype write` says which addresses it named.
- It is labelled a prototype, not the application, and the instructions ask it to show nothing the spec does not say.
- A sandboxed page may still run any script it carries and use the machine's processor; it is a page the person
  chose to open from their own agent, held as a page from the web would be.

## Where it lives

- `server/serve.ts` (`/prototype/...`, `PROTOTYPE_POLICY`), `shared/session.ts` (the entries, approval and changes),
  `server/store.ts` (`prototype.html`), `cli/main.ts` (`prototype write`), `ui/sides.tsx` (`Prototype`, `Verdict`),
  `AGENT-INSTRUCTIONS.md` (*The prototype*); `test/session.test.ts`, `test/loop.test.ts` (the policy, a page of no
  origin refused) and `test/browser.mjs` (the sandbox, clicking inside it, the panel unable to reach in).
