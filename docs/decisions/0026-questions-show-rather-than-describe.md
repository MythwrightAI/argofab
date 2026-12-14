# 0026: Questions show rather than describe, with a rough prototype from early on

## Status

superseded by [0038](0038-no-prototype-before-the-spec.md)

## Date

2026-12-12

## Context

On a question where the agent described an editor's layout in a long paragraph, the owner: "this is a situation where
I'd prefer we could see a simulation of what the agent is trying to convey. Or even at this point having a starting
prototype would be ideal, and we could see in the prototype what is already possible." The same day, on the slides
(0024): the chevrons beside the slide and no dots, "it should follow the table of contents on the left".

## Decision

- A question may show something beside its choices: a visual the agent sends (`ask --show <file>`: an HTML page, an
  SVG or a picture) or its prototype at an anchor (`--show prototype#timeline`). Each choice may show its own
  (`"Ripple::ripple.html"`), drawn while it is pointed at, focused or chosen.
- A visual is served as the prototype is (0015): a page of no origin, sandboxed to run its scripts, fetching nothing. It
  is drawn on the question's slide, beside the choices where the slide is wide enough and above them where not, sized so
  the field keeps the front screen's place.
- `AGENT-INSTRUCTIONS.md` has a short *Show, don't describe* section beside *Scope*: a rough prototype as soon as the
  kind of application and who it is for are known, kept current; questions about layout, behaviour or flow point at it
  or at a small simulation; question text one or two short lines.
- The slides have ‹ and › beside the content, centred on it, and no dots: the steps bar says which slide is in view,
  with "What you asked for" above the objectives and "answered so far" beside the current one.
- The bubbles fade behind what is read: the field, the question, its choices and what it shows, and the steps bar.

## Reasons

- The owner's word, above. A behaviour seen is understood faster, and more surely, than one described.
- The prototype grows through the interview instead of appearing at the end, so the person sees what is possible as
  they decide.

## Alternatives considered

- **Long questions in prose (as before).** Hard to read, and easy to misread.
- **Dots under the slides (0024 as built).** A second position indicator beside the steps bar; the owner asked for one.

## Consequences

- The agent sends files before the question that names them; a visual or the prototype not there is refused.
- 0024 holds for the rest of the slides.

## Where it lives

- `shared/session.ts` (`show`, `shows`, `VISUAL_NAME`); `server/serve.ts` (`/api/agent/visual`, `/visual/…`);
  `cli/main.ts` (`ask --show`, `::`); `ui/interview.tsx` (`Visuals`, `Choices`, the chevrons), `ui/steprail.tsx`,
  `ui/slides.css`, `ui/bubbles.tsx`; `AGENT-INSTRUCTIONS.md`; `test/visuals.test.ts`, `test/purpose.test.ts`.
