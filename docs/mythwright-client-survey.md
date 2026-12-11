# What moon glass could take from Mythwright's client (survey, 2026-12-11)

Read-only survey of Mythwright's web client (`ui/src` of the application's repository) for the parts that make it
an editor framework rather than Mythwright's own features. Line counts are `wc -l`. Nothing there was changed, and
Mythwright's core does not depend on moon glass: what is taken is ported as a contract, not shared code.

## How the client is built

Most parts are a pure `*.ts` module with its own tests (often a `*cases.json` table the Rust daemon reads too) and
a thin Preact view. That is why so much can be lifted. There is almost no general registry: mostly closed `as const`
lists and `switch` statements. The real extension points today are the command list and a layered keymap (with a
`package` layer nothing fills yet), `RENDERERS` (a code block's language → its renderer), `BLOCKS` for the `/` menu,
the named `signs` icon set, `THEMES`/`LOOKS`, and the graph's `Surface` interface.

## The best candidates, ranked

| # | Part | Files (lines) | Tie to Mythwright | Measured | What it needs to become moon glass's |
|---|---|---|---|---|---|
| 1 | Commands, palette, layered keymap, key contexts | `commands.ts` 403, `keyed.ts` 241, `keymapkept.ts` 150, `views/commands.tsx` 116, `views/keys.tsx` 202 | core none | palette and hotkeys checks (behaviour) | an open context registry in place of the closed `CONTEXTS`; contexts given by providers, not Mythwright's class names |
| 2 | Docking split tree, tab strip, tab drag, tabs kept drawn while away | `panes.ts` 266, `tabdrag.ts` 61, `tabheld.ts` 85, `awake.ts` 46, `away.ts` 37, `returned.ts` 159 | none to light | `tabswitch.mjs` (a tab drawn in the frame it is pressed in), kept-awake budgets (4 tabs, 40,000 nodes) | a view registry (kind → view, title, glyph) for the three `switch`es; a generic tab key for Mythwright's union; the workbench rewritten, not lifted |
| 3 | Held edges and resizers | `held.ts` 114, `side.ts` 72, `views/edge.tsx` 89, `views/sideedge.tsx` 104, `inview.ts` 79 | none | the most measured part: `sideslow.mjs` at 8× slower CPU, zero redraws during a drag | its rules as a spec: one write a frame, the owner told only on release, registered CSS properties (~10× less style work), layout only the panel |
| 4 | Vim mode | `vim.ts` 682, `vimtext.ts` 377, `vimbuffer.ts` 187, `vimkeys.ts` 100 | none | behaviour check | nearly as is: already behind `Buffer`/`TextStore` |
| 5 | Windowed list and table core | `window.ts` 392, half of `views/windowed.tsx` 956, `gridkeys.ts` 160 | light | `bigtable.mjs` (10k rows, ≤200 drawn), `hovering.mjs` | the view separated from Mythwright's field types; `window.ts` would feed a canvas grid too |
| 6 | Tree primitives | `treedrag.ts` 169, `keymoves.ts` 228, `treekeys.ts` 208, `panelsought.ts` 450, `folds.ts` 330 | none | `sidescroll.mjs` | as is; the outline itself stays Mythwright's |
| 7 | Themes, looks, tokens, icons, tooltips | `themes.ts` 365, `looks.ts` 201, `themefile.ts` 95, `views/signs.tsx` 367, `tips.ts` 221 | none | theme checks | a token schema (colours, size, density, corners) and an icon-by-name set |
| 8 | Following events, motion | `events.ts` 222 (topic patterns), `still.ts` 130, `panefade.ts` 106, `slid.ts` 154 | light | `streamback.mjs`, `panefade.mjs` | one reduced-motion signal (the client checks it in four places today) |

## Renderer-agnostic or not

- **A pure core with a DOM renderer** (the logic is already pure; the view is DOM): commands and keymap, docking and
  tabs, held edges, the windowed table, tree primitives, tooltips' placing, tokens, motion geometry.
- **Already behind an interface, a template for moon glass's GPU renderer:** the graph's `Surface` (`graphdraw.ts`:
  Canvas 2D and three.js/WebGL behind one interface, its layout in a worker); `prosedrawn.ts`'s `Maker` (Preact or
  HTML text); `designrender.ts` (text in, text out).
- **Needs no renderer:** Vim's core, which works on a buffer of lines.
- **Stays Mythwright's:** the block editor (tied to ProseMirror; only its block list and renderer registry come out
  cleanly) and the design canvas (DOM and frames at device size, on Mythwright's design format).

## What it means for moon glass

Registries come first: views, widgets, tools, commands, keymaps and contexts registered by name, which is what
Mythwright's client mostly lacks. Its measured lessons (held edges, tabs drawn in a frame, kept-awake budgets,
windowed lists) become moon glass's frame budgets from the first component. Argo's editor side is assessed beside
this in `argo-editor-assessment.md`.
