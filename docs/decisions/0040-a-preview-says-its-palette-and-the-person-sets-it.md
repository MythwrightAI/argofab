# 0040: A preview says its palette, and the colours the person sets are an answer

## Status

accepted

## Date

2026-12-14

## Context

On a question showing the prototype, the owner, 2026-12-14: "we should offer some sort of way to change the colors,
like maybe we can offer a bar above the preview that the colors used and if clicked on open an rgba editor and allow
color selection and active reflection of selecting that color. there will probably be other things we want to add
there" (card argofab-20). A prototype and a question's visual are pages of no origin in a sandboxed frame (0015,
0026): the panel cannot read or change what is inside them, and must not. Before the spec there is no prototype (0038),
so the previews a question shows are mostly the agent's pages and editors drawn from a template for each choice.

## Decision

- **The protocol and the bar are moon glass's** (its decision 0157, moonglass-102, the owner's word the same day): a
  page says its palette in its head, `<meta name="palette" content="background: --bg; accent: --accent">`, each colour
  a name and the CSS variables on `:root` that hold it; the host's hello is answered with the palette, and the colours
  set go to the page by `postMessage` in the host's word, here the brand's id. A six-digit hex keeps each variable's
  own transparency, so alpha (moonglass-100) fits in later. A page that says none shows no colours to set.
- **The server writes moon glass's page's side into what it serves** (`withPaletteScript`): a prototype, and a visual
  page that says a palette. A template's prototype says moon glass's tokens (`KIT_PALETTE`), written by its template
  script, and given here to one made before.
- **The bar above a question's preview is moon glass's `PaletteBar`**, a row the panel adds its tools to; the panel
  keeps what is set per preview (the prototype at its version, a visual by its name) and gives it to every frame of
  that preview, the Prototype view's too.
- **What the person sets is an answer**: once the moving has rested, an entry `palette` (the preview, its version, the
  colours set whole with each one's variables and the page's own), which `wait` prints in words and as JSON. Reset
  sends none. `prototype from` writes the colours set on the prototype into the new file, as it keeps the layout.
- **New theme**, a tool beside the colours (the owner, the same day: "let them add a new theme if they want"): the
  colours as they now stand, saved under a name the person gives, are an entry `theme`, at once a choice of the
  question open then (kept through a rewording) and an answer the agent hears; the spec takes it as the editor's own
  theme beside dark and light. The saving and naming are the panel's; the bar only holds the tool.

## Reasons

- The owner's word, above. A colour seen on the real screen is chosen faster than one described.
- The sandbox stays whole: the panel asks and tells, and the page applies its own colours.
- CSS variables are what the templates and most hand-written pages already use, so saying a palette is one line.

## Alternatives considered

- **Reading every colour variable on `:root` without a declaration.** A template has dozens (tints, chart colours),
  and their names say nothing to the person; a page could not choose which to offer.
- **The panel injecting a stylesheet into the frame.** It cannot reach a page of no origin, and must not.
- **The protocol and the bar in ArgoFab alone**, as first built: the owner asked for them in moon glass, where
  Mythwright's design pages and site previews can have them too.
- **A colour bar alone.** The owner expects more tools there; a row of tools costs nothing more.

## Consequences

- An agent writing a page keeps its colours as variables and says them (`AGENT-INSTRUCTIONS.md`, `INTERVIEWER.md`).
- A colour a template writes in its content (a clip's kind, a gradient in a preview) is not in its palette.
- Alpha waits on moon glass's colour field (moonglass-100); the protocol takes it already.

## Where it lives

- moon glass: `src/core/framepalette.ts`, `src/preact/framepalette.tsx` (its decision 0157).
- `shared/palette.ts` (the answer's checks and words, the colours kept); `shared/session.ts` (`palette`);
  `server/serve.ts` (`withHelper`, the visual route); `cli/main.ts`, `cli/print.ts`; `ui/previewbar.tsx`,
  `ui/palette.tsx`, `ui/preview.css`, `ui/interview.tsx` (`Visuals`), `ui/sides.tsx`; `test/palette.test.ts`,
  `test/browser-palette.mjs`.
