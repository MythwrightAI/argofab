# 0024: Any answer may be changed, the agent reconsiders what follows, and the interview is slides

## Status

accepted

## Date

2026-12-12

## Context

The owner, on a question asked after their first message: "We should also be able to go back and change our original
answer for cases like these", and "when you do change an answer (such as the initial answer), the agent is notified
and can determine if the other answers are still relevant". On the interview so far, drawn above the open question:
"Don't make the other questions scrollable; make it more slide-carousel style, horizontally."

## Decision

- Every answer has Edit, what the person began with too; the key is E. A change is an entry of its own (`revise`,
  `rebrief`) with what it said before: nothing is rewritten, and the panel shows the old answer struck through.
- `wait` tells the agent of the change, with the old and new answer and what to reconsider. The agent asks again an
  answer given after it that no longer fits (`reask`, with its reason, reworded where it helps), or takes back the open
  question (`drop`). A question asked again waits behind the open one and comes up in the order questions were first
  asked; its objective shows as reopened. An answer that still fits needs nothing.
- The interview is slides, one in view, side by side: What you asked for, then one an objective. The current
  objective's is home, with the question open now; the answer's field stays fixed below the slides, and away from home
  gives way to "Back to the current question". The steps bar, ← and →, ‹ › and the dots slide; Esc and a new question
  come home.

## Reasons

- The owner's word, above.
- An entry of its own keeps the transcript whole: the agent, the spec and the person see what changed and from what.
- The agent decides what a change makes moot, as it decides what to ask (0003); the panel only shows what it decided.
- Slides keep one thing in view and nothing scrolling, as the front screen does.

## Alternatives considered

- **Changing an answer in place.** The history would be lost, and the agent could not tell what changed.
- **The panel re-asking every later answer.** Most still fit; that judgment is the agent's.
- **The interview so far above the question, scrolled to (as first built).** The owner asked for slides instead.

## Consequences

- The agent has two new commands, `reask` and `drop`, and is told when to use them.
- A slide taller than the view scrolls within itself; the questions never scroll the page.

## Where it lives

- `shared/session.ts` (`rebrief`, `reask`, `drop`, the queue, `reopened`); `cli/print.ts`, `cli/main.ts`,
  `cli/parse.ts`; `AGENT-INSTRUCTIONS.md`; `ui/interview.tsx` (the slides), `ui/history.tsx` (each slide, Edit),
  `ui/slides.css`, `ui/keys.tsx` (E, the ? sheet).
