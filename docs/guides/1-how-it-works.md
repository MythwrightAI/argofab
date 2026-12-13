# How ArgoFab works

ArgoFab turns what you want an editor for into a project to build, with your own coding agent asking the questions.

1. **The interview.** You write what you need on the front screen. Your agent, connected to this panel, asks a short
   series of questions, one at a time, each on its own slide; the steps list on the left shows the objectives.
2. **The spec and the prototype.** When the idea is sharp, the agent writes a spec and a clickable prototype. You read
   one and try the other, pin comments on either, and ask for changes until they are right.
3. **The plan, with Mythwright.** The agent drafts the build plan as cards on a Mythwright board and proposes the team
   that builds it. You approve the spec, the prototype and the plan together, then start the build; the team takes
   the cards from there.

What you pick is in scope: the plan breaks large work into steps, so you are never asked to cut it down.

The panel's settings that Help and settings does not show are plain values in the data folder's `settings.toml`: among
them the front screen's line (`front_line`) and the examples its field types out (`front_examples`, one a line).
