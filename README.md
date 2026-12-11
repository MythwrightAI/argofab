# carmack-factory

*A working name, not the public one.*

carmack-factory makes editors. You say what you want an editor for, and get
an editor project to build on.

It works in two halves:

1. **The interview, led by your own coding agent.** You start from an open
   prompt ("a level editor for a 2D platformer"), a few mockups of the
   screens you have in mind, or a starting template. The agent asks
   questions until it is clear what the canvas is for (a game engine,
   debugging dashboards, a factory of agents, film tooling) and what the
   editor must do around it. It recommends a stack by its own judgment, and
   says so when a choice is a poor fit: Dear ImGui is very good for
   debugging dashboards and poor as the whole editor of a game, for
   example. Nothing in this repository says when to use a stack; that is
   the agent's call. The interview ends in a written brief, `carmack.toml`,
   with a spec saying what was chosen and why.
2. **The build, deterministic where it can be.** A generator reads the
   brief and the recipes and writes the project. The same brief always
   gives the same files. Recipes are starting points that an agent may
   extend. The rest is built from a list of cards in build order, by
   agents or by people.

The end goal is that something as large as a software factory with a web
client, a daemon and a canvas could be started this way, from a few
mockups.

It runs on its own. Mythwright is one door to it, through the package in
`mythwright/`.

## How far it has come

Nothing is built yet. This repository holds:

- `recipes/`: empty for now; its `README.md` says what a recipe will be.
- `mythwright/`: a skeleton of the Mythwright package. It brings nothing
  yet.

The first recipe, what a recipe is made of, which Mythwright features the
package uses and how far Mythwright's designer reaches into a generated
editor are still to be decided.

## The Mythwright package

`mythwright/` is a Mythwright package that will run the interview in a
Mythwright channel, take an open prompt or a template choice through a
form, read mockups from a project's Design library, and turn the brief into
a project with its board seeded in build order. See
[mythwright/README.md](mythwright/README.md).

It is installed locally, from this folder:

```sh
mw package add path/to/carmack-factory/mythwright
```

It does not ship with Mythwright, and Mythwright does not depend on it or on
anything here.

## Licence

Dual-licensed under either of

- the MIT licence ([LICENSE-MIT](LICENSE-MIT)), or
- the Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE)),

at your option.
