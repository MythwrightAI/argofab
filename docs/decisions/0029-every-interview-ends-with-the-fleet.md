# 0029: Every interview ends with the agent fleet, the plan, the workspace's setup and the start

## Status

accepted

## Date

2026-12-13

## Context

The owner, looking at the steps list ending at "7 Approve the spec": "after approve spec we should set up the agent
fleet configuration." The team, the setup and Start building existed (0019, 0020) as views after approval, but the
interview stopped at approval: nothing asked about the fleet as the rest was asked. Asked how this sits with 0018 (no
objectives before the agent proposes them) and 0020 (the plan drafted with the spec, approved together), the owner
agreed ("ok keep moving") that 0018 and 0020 stand.

## Decision

- Four objectives every interview ends with, after the agent's own (`FIXED_STEPS`, `shared/steps.ts`): **Agent
  fleet**, **Plan** (the plan drafted with the spec, looked at again with the fleet in mind), **Workspace setup** and
  **Start building**. They appear once the agent proposes its own objectives (0018 stands), under a thin rule, dim
  until the spec is approved; approval lights the agent fleet.
- The agent may not remove them (`objectives set` keeps them after its own); the person may, in the Objectives table,
  and one taken away stays away.
- After approval the interview goes on over them: the agent may ask, note and move only there. The fleet is asked
  about one question at a time, the team drawn beside each (`team diagram`, an SVG shown with `--show`); answers
  are recorded as answers and change the team (`team propose`). The Plan, Setup and Team segments stay views of the
  same things.
- The plan is still drafted with the spec and approved with it (0020 stands).

## Reasons

- The owner's word, above: the fleet is configured as the rest of the interview is, by questions with visuals, rather
  than a table appearing after approval.
- Fixed objectives keep every interview's end the same, while the agent shapes the rest.

## Alternatives considered

- **Fixed objectives from the first message.** Against 0018; the owner chose to keep it.
- **The plan written after the fleet.** Against 0020's "approved together"; the owner chose to keep it.

## Consequences

- The Objectives table shows the four; the agent's revisions keep them at the end.
- `AGENT-INSTRUCTIONS.md` asks the agent to go straight to the fleet after approval.

## Where it lives

`shared/steps.ts` (`FIXED_STEPS`, `withFixed`), `shared/session.ts` (the fold, `asking`), `shared/teamsvg.ts`,
`cli/main.ts` (`team diagram`), `ui/steprail.tsx`, `ui/interview.tsx`, `AGENT-INSTRUCTIONS.md` (*The team*),
`test/session.test.ts`, `test/loop.test.ts`, `test/browser-plan.mjs`.
