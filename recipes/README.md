# Recipes

Empty for now. No recipe is written yet.

A recipe will be one way to make an editor: a web client, a Dear ImGui
tool, a Theia application, a VS Code extension pack, a Code-OSS fork, or
one somebody writes for their own project.

What a recipe is made of is still to be decided. The proposal is a folder
of plain files and one manifest, `recipe.toml`:

- The manifest says **what the recipe is**: its language, licence,
  rendering, windows and how it is built. It also lists the choices it can
  take, a folder per feature, the order those features are built in, and
  the design tokens and layout it reads. It never says **when** to use the
  recipe. Recommending a stack is the interviewing agent's judgment.
- Each feature folder holds that feature's files and the one card that
  builds the rest of it.
- Files are copied with names filled in (`{{name}}`). There is no logic in
  them, so a person or an agent changes a recipe by editing files.

The generator reads a brief (`carmack.toml`) and these folders and writes
the project. The same brief gives the same files, and each recipe is held
to a golden tree of what it writes. A recipe is a starting point: an agent
may add a feature folder, or a recipe of its own in the person's project,
and the generator treats it like any other.
