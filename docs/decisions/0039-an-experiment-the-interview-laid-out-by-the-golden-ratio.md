# 0039: An experiment: the interview laid out by the golden ratio

## Status

proposed

## Date

2026-12-14

## Context

The owner, 2026-12-14, looking at the interview (the steps column on the left, the question above the preview beside
its choices, the composer under them): "experiment, can you make this so the general app layout is based on golden
ratios?" Card argofab-21 asks for it behind a setting, the usual layout unchanged, measured side by side with shots at
1920, 1440 and 1280 wide so the owner can choose. This entry is an experiment, `proposed` until they do; the layout it
describes is not the panel's default.

## Decision

Help and settings gains **Layout: Usual / Golden ratio**, kept in the browser as the background is; `?layout=golden`
(or `usual`) in the address chooses it too and is taken out of the address. Golden ratio sets `data-layout="golden"` on
the page's root, and one stylesheet lays the interview out by φ = 1.618034 with CSS variables alone, over the same
components. With φ:

- **The steps column is as wide as its words need, from 200 px to 200·φ ≈ 324 px, and never more than its 1 : φ²
  share of the window**, 1 / (1 + φ²) = 27.6%; the stage is the rest. The column stands beside the stage, not over its
  left edge as in the usual layout. 200 px is its usual width, which its names were fitted to; 200·φ is one step of the
  ratio past it. Past 324 px (a window from 1171 px wide) the 1 : φ² share gives way to that ceiling, and the words
  usually hold it narrower still: the stand-in interview's need 239 px. The stage's own proportions, below, hold in what
  is left. Below 970 px wide the column folds into its button, as the usual one does lower down the widths.
- **The preview and its choices are φ : 1** across the stage's content width (moon glass's content column), side by side
  from 480 px of it. The preview is a golden rectangle where the room between the first line and the field allows one.
- **The question block's centre stands at 1/φ² (38.2%) down the stage**, not centred and not from a fixed first line.
  The slides are the upper 1/φ of the stage, the field under them; each slide's content is centred between 1/φ⁴ and
  1/φ of the stage's height, whose middle is (1/φ⁴ + 1/φ) / 2 = 1/φ² exactly. The first line, at 1/φ⁴, is 14.6% down.
- **The composer is 1/φ of the content width**, centred under it.
- **Spacing on 8, 13, 21, 34 px** (Fibonacci numbers, each about φ times the one before): gaps 8 and 13, the page's
  margin 34, the column's first item 34 down. **The type one φ step apart** where the layout sets its own sizes: the
  question and the stage's headline 21 px, its choices and what is said round it 13 px.

## Reasons

- The owner asked for the experiment, behind a setting, so the two can be compared on the same interview.
- The column was first 1 : φ² of the window, within 200 and 610 px: 398 px at 1440 wide and 531 px at 1920, mostly empty
  beside short names. The owner, 2026-12-14, on those shots: "I'd mostly say yes but this one particular view looks a
  little weird, the sidenav extends a bit far out". So it is held to its words, at most 200·φ, and 1 : φ² only bounds it
  from above on a narrow window.
- 1 : φ² rather than 1 : φ for that bound: 1 : φ would give a list of names 38% of the window.
- 1/φ² down rather than 1/φ: the question leads, above the window's middle, where the eye starts; the field then falls
  near 1/φ, so both stand on the ratio's lines.
- CSS variables and a root attribute, not a second set of components: the experiment costs one stylesheet and a
  setting, and is taken out as easily.

## Alternatives considered

- **The golden layout as the default.** Not before the owner has compared the two; this is an experiment.
- **look.toml values for each proportion.** A file that sets any number cannot say "these numbers follow from one
  ratio"; the layout is a choice of two, and look.toml's values still apply under Usual.
- **The question's first line at 1/φ² instead of its centre.** A tall block then runs into the field; a centre keeps the
  block's weight on the line whatever its height.

## Consequences

- Under Golden ratio the column is a little wider than its usual 200 px where its names are long, and at 1280 and
  1440 wide it stands beside the stage, where the usual layout folds it. The stage and column are not 1 : φ² on a wide
  window (about 7 : 1 at 1920 with the stand-in's names): that rule gave way at the owner's word.
- The column's least never gives way while it stands inline (27.6% of 970 px is 268 px). The preview's golden
  rectangle gives way where the room above the field is short: at 1440×900 and 1280×800 its height is held to that
  room, so it is 1.88 and 1.85 times as wide as it is tall rather than 1.618; at 1920×1080 it is golden. The preview and choices' φ : 1 across, the question's centre and the field's width
  hold at any size.
- The preview's height is the stylesheet's under Golden ratio: the panel's own measure of the room under it
  (interview.tsx, argofab-23) is set aside, and the bound on the golden rectangle keeps it above the field instead.
- The front screen and the views other than the interview and the spec keep the usual layout; the views' pill stands
  over the middle of the stage.
- Usual is untouched: every rule is under `:root[data-layout='golden']`, and the carousel's upper part falls back to its
  usual height when `--golden-upper` is not set.

## Where it lives

`ui/golden.ts` (the setting and the numbers), `ui/golden.css` (the layout), `ui/help.tsx` (Layout in Settings),
`ui/fold.tsx` (where the column folds), `ui/carousel.tsx` (`--golden-upper`), `ui/steprail.tsx` (the column's width
said for the views' pill, `--golden-column`); the check `test/browser-golden.mjs`, called
by `test/browser.mjs`, holds each proportion to a pixel at 1920×1080, 1440×900 and 1280×800; `node test/golden.mjs`
shoots both layouts into `docs/shots/golden/`.
