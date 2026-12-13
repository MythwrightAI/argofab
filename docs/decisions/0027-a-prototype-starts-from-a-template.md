# 0027: A prototype starts from an editor template, and the layout the person leaves is an answer

## Status

superseded by [0028](0028-the-prototype-fitted-to-the-first-version.md)

## Date

2026-12-12

## Context

moon glass 0.10 brought editor templates: a playable video editor, image editor and spreadsheet, each written as one
self-contained HTML file in about a tenth of a second (moon glass's decision 0017). In a frame, a template tells the
page round it each change of its layout (`moonglass:layout`). The owner asked that the prototype start from a
template at once, as the interview begins, be changed with options rather than by hand, and that the layout the person
drags into shape go to the agent as an answer, to be taken into the spec.

## Decision

- `argofab templates [--find "…"]` lists moon glass's templates, or those that fit a description, the best first;
  `argofab prototype from <template> [--options …] [--title …] [--accent …] [--layout …]` writes one with moon glass's
  own script (`scripts/template.mjs`, beside this repository) and shows it as the next version of the prototype. The
  prototype remembers which template it is.
- `AGENT-INSTRUCTIONS.md`: right after the first message and the title, if a template fits, the agent starts the
  prototype from it at once and fits it with `--options`; it writes HTML itself only for a kind no template covers.
- A prototype that comes before any spec comes forward in the Prototype view; one that comes after it waits as a
  marked segment, as before.
- The panel listens to the prototype's frame (only that frame) for its layout: the first, as the frame opens, is what
  it started from; each change after it, once the dragging has rested, is the person's entry `layout`, with what
  changed in words ("moved Inspector to the left, hid Effects"; `shared/layout.ts`, pure). `wait` prints the words and
  the layout as JSON; the panel says in a quiet line what the agent was told. `prototype from` keeps the person's
  layout of the same template unless `--layout` says another.
- A question shows a template's prototype at a panel (`--show prototype#inspector`): the panel opens, marked. Beside a
  question the prototype is drawn at a laptop's size and made small to fit, never squeezed into the box.

## Reasons

- The owner's word, above. A playable editor of the right kind in a second is a far better start than a sketch the
  agent writes over minutes, and the person shaping it by hand says more, and more surely, than a question about it.
- The words are made from the layout by a pure function, so the agent and the transcript read the same thing, and the
  JSON lets the agent keep the layout exactly.

## Alternatives considered

- **The agent edits the template's HTML.** It is minified and bundled; options are the template's own way to change it.
- **Each drag step sent.** A drag or a resize is many changes; one entry once it rests is what the person did.
- **The question's frame heard too.** A frame beside a question is a view of the prototype, not where the person
  shapes it; listening to one frame keeps one layout.

## Consequences

- `prototype from` needs moon glass beside this repository (or `ARGOFAB_MOONGLASS`), as `./build` already does; where
  it is missing it says so, and `prototype write` still works.
- 0026 holds: the prototype is still begun early; now usually from a template.

## Where it lives

`cli/templates.ts`, `cli/main.ts` (`prototype from`, `templates`), `shared/layout.ts`, `shared/session.ts` (the entry
`layout`), `ui/layout.tsx`, `ui/views.ts`, `ui/interview.tsx` (`Visuals`), `server/serve.ts` (the helper that opens a
panel), `test/template.test.ts`, `test/standin-template.mjs`, `test/browser-template.mjs`.
