<!-- public -->
# How ArgoFab works

ArgoFab turns what you want an editor for into a project to build, with your own coding agent asking the questions.

1. **The interview.** You write what you need on the front screen. Your agent, connected to this panel, asks a short
   series of questions on **Chat**, one at a time, each on its own slide. The column on the left shows the objectives
   it proposed after your first answer; Edit objectives (T) changes them.
2. **The spec and the prototype.** When the idea is sharp, the agent writes a spec, read on **Design**, and a
   prototype you can use, tried on **Prototype**. When a short simulation of the prototype in use is ready, a small card asks
   whether you want to see it; ▶ Play simulation beside the spec plays it whenever. Comment (M) pins a comment to a spot or an area of either, and Ask for
   changes asks for a new version; ▶ Run (R) opens a version as an application of its own.
3. **The plan, with Mythwright.** The agent drafts the build plan as cards on a Mythwright board and proposes the team
   that builds it. You approve the spec, the prototype and the plan together, then start the build; the team takes
   the cards from there. Build is then **Stop**, which cuts short what is in hand and keeps it, and **Start**, which goes on
   from there (Alt+B). The plan can be changed while it is stopped. Build sets the whole plan going and waits for you at
   each checkpoint, and at the end of each milestone unless you approve each card: look at what was made, then **Go on**
   (Alt+G).

What you pick is in scope: the plan breaks large work into steps, so you are never asked to cut it down.

Every action has a key, and ? shows them all. The panel's settings that Help and settings does not show are plain
values in the data folder's `settings.toml`: among them the front screen's line (`front_line`), the examples its
field types out (`front_examples`, one a line) and the most choices your agent may offer in one question (`most_choices`).
