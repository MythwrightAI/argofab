# The carmack-factory package for Mythwright

A Mythwright package that runs carmack-factory's interview and build inside
a factory. It is installed locally from this folder:

```sh
mw package check path/to/carmack-factory/mythwright
mw package add path/to/carmack-factory/mythwright
```

It never ships with Mythwright, and Mythwright's core does not depend on
it. Everything it does goes through features any package has: blueprints,
forms, channels, pages, projects and the Design library.

## How far it has come

A skeleton. `extension.yaml` names the package and brings nothing: no
program, no actions, no blueprints. A package that brings nothing is
refused, so `mw package check` refuses this one, and `mw package add`
would too, until its first blueprint is written. That is expected for now.

## What it will offer

Which of these come first is still to be decided.

- **The interview blueprint.** It opens a channel for the new editor
  (`editor-<name>`) with the person, their own agent and the factory's
  conductor, the way Mythwright's **Create extension › With an agent**
  does for packages. There the agent asks its sharpening questions,
  recommends a stack by its own judgment and pushes back where it sees a
  poor fit. When the person agrees to the brief, the blueprint writes
  `carmack.toml` and a spec page, runs the generator (the package's
  program, once there is one), makes the project and seeds its board in
  build order.
- **A form** for the open prompt and the choice of a starting template.
  Each send is one row, and the interview blueprint hears it.
- **Design hooks**, using the project's Design library:
  - the screens are the mockups the interview reads and the build follows;
  - the design tokens, light and dark, become the generated editor's theme
    (CSS variables, an ImGui style, or a VS Code or Theia theme);
  - later, a layout file (`layout.json`: panels, docks and windows) is
    written from a screen whose frames are named by a convention, and the
    generated editor reads it at start;
  - for web editors, live tweaking: a change in the designer reaches the
    running editor as it is made.
