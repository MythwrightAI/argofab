# 0028: The prototype is fitted to the first version, and the person hears nothing of the tools behind it

## Status

superseded by [0038](0038-no-prototype-before-the-spec.md)

## Date

2026-12-13

## Context

At the approval screen an agent's remark ran several lines: "One honest caveat about the prototype: it's built from
moon glass's image-editor template, which can't yet show everything the spec describes … I've named Layerlight as a
working title". The owner: "don't show something like this." The prototype is to show the first version, fitted by the
agent, not a template's defaults with an apology; the person is to hear plain words about their work, never the tools
behind the panel. 0027 had the agent change a template's prototype by its options only, never its HTML.

## Decision

Everything 0027 decided holds (`templates`, `prototype from`, the layout as an answer, a first prototype brought
forward, `--show prototype#<panel>`), with these changes:

- **Fit the prototype, don't apologise for it.** Options first (from moon glass 0.10.6 they include an image editor's
  tools, adjustments and shapes, a video editor's effects and transitions, a spreadsheet's fills and charts, all
  printed by `templates`); where they cannot say what the spec does, `prototype
  from … --out prototype.html` keeps the file, and the agent edits it (the missing tools added as working or clickable
  stand-ins, in markup and script of its own beside the template's) and shows it with `prototype write`.
- `AGENT-INSTRUCTIONS.md` gains *How you speak to me*: one or two short sentences about the person's work; no caveats,
  disclaimers or "honest" notes (what matters goes in the spec as a fact); nothing said at approval unless there is a
  decision to make; never moon glass, templates, the commands, versions or files; no product name the person did not
  ask for (the title is what is being made; a product name is a question with choices).
- The panel draws a remark over 200 characters as two lines with "more". `say` and `note` warn (never refuse) when a
  remark is that long or names what is behind the panel.

## Reasons

- The owner's word, above. A remark that apologises for the tools spends the person's attention on what they never
  need to know, at the moment they decide.
- Options cover the common changes; a few stand-ins added by hand cover the rest, which options alone left the agent
  apologising for.

## Alternatives considered

- **Options only (0027).** The prototype then showed what the template had, not what the spec said.
- **Refusing a long remark, or one that names a tool.** A warning keeps the agent able to answer a question about them
  when the person asks one.

## Consequences

- 0027 is superseded; its other decisions are carried here unchanged.
- The instructions carry these rules (`test/remarks.test.ts`), and the browser check holds the clamp.

## Where it lives

`AGENT-INSTRUCTIONS.md` (*How you speak to me*, *The prototype*), `cli/main.ts` (`prototype from --out`, the warnings
on `say` and `note`), `cli/print.ts` (`remarkWarnings`), `ui/interview.tsx` (`Remark`), `ui/slides.css`,
`test/remarks.test.ts`.
