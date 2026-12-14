# 0038: No prototype before the spec; the template is still chosen early

## Status

accepted

## Date

2026-12-14

## Context

The owner tried the interview on 2026-12-14: "I was immediately taken to the prototype after typing the initial
description ... hold off on that for now, I feel like I'd rather see a simulation of the editor getting built up"
(relayed by claude-code, card argofab-15). The agent had done as told: 0026 asked for "a rough prototype as soon as the
kind of application and who it is for are known", and 0027, carried whole by 0028, had it begin one from a template at
once. This entry supersedes 0026 and 0028 on that point; everything else both decided holds as they said it.

## Decision

- The agent still finds the template that fits early (`argofab templates --find`), notes it and fits its options to
  the answers as they come, but shows no prototype (`prototype from`, `prototype write`) until it writes the spec. The
  prototype is first shown with the spec, and approved with it.
- Before then a question about layout, behaviour or flow shows a small simulation made for it (`ask --show
  <file>`), and a choice its own (`"Ripple::ripple.html"`); once the prototype is there a question may point at it
  (`--show prototype#<panel>`).
- Carried from 0026 unchanged: visuals beside a question and each choice, served as the prototype is (0015); question
  text one or two short lines; the slides' ‹ and › and no dots; the bubbles fading behind what is read.
- Carried from 0028 unchanged: the prototype fitted to the first version (options first, then `--out` and stand-ins
  added by hand), *How you speak to me*, the remark drawn as two lines with "more", and the warnings on `say` and
  `note`; and from 0027 through it, `templates`, `prototype from`, the layout as an answer, `--show prototype#<panel>`.
- What the owner asked for instead, the editor drawn up as the interview goes, is a spec of its own (the project's
  page under @-topics-1272), for the owner to choose how; nothing of it is decided here.

## Reasons

- The owner's word, above: a finished-looking prototype before any question is answered jumps ahead of the person,
  who has not said yet what the editor is to do.
- Choosing the template early keeps what 0027 gained: the spec's prototype comes in under a second, already fitted.

## Alternatives considered

- **Keep the early prototype, but behind the Prototype view rather than brought forward.** It would still be there to
  find and look finished; the owner asked to hold off on it.
- **The panel refusing a prototype before the spec.** A rule in code for what is the agent's judgment, which the
  instructions carry (0003, 0022); and the agent may still need it where the person asks to see one.

## Consequences

- The instructions' version changes (it is the hash of their text), so an agent connected before reads them again.
- The panel is unchanged: a prototype that comes before any spec still comes forward in the Prototype view (0027), as
  a person asking to see one may still have it; the browser check's stand-in agent still begins one early to hold that.
- Until the spec of the editor drawn up is chosen and built, the person sees questions and simulations only, as
  before 0026.

## Where it lives

`AGENT-INSTRUCTIONS.md` (*Show, don't describe*, *The prototype*), `INTERVIEWER.md` (the prototype in a channel's
interview), `test/purpose.test.ts`.
