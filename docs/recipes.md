# Recipes, as first proposed

The proposal from the project's start, in December 2026. It is not decided, and none of it exists.

A recipe would be one way to make an editor, such as a web client, a native tool, or an extension of an editor that
exists already, or one somebody writes for their own project. It would be a folder of plain files and one manifest,
`recipe.toml`:

- The manifest says **what the recipe is**: its language, licence, rendering, windows and how it is built. It also lists
  the choices it can take, a folder per feature, the order those features are built in, and the design tokens and layout
  it reads. It never says **when** to use the recipe: recommending a stack is the interviewing agent's judgment
  ([decision 0003](decisions/0003-the-interview-is-led-by-the-persons-own-agent.md)).
- Each feature folder holds that feature's files and the one card that builds the rest of it.
- Files are copied with names filled in (`{{name}}`). There is no logic in them, so a person or an agent changes a recipe
  by editing files.

A generator would read a brief and these folders and write the project, the same brief giving the same files. A recipe is
a starting point ([decision 0004](decisions/0004-templates-are-starting-points.md)): an agent may add a feature folder,
or a recipe of its own.
