# ArgoFab

*A working name, not the public one.*

ArgoFab makes editors. You say what you want an editor for, and get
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

Its interview is becoming the project's own Mythwright channel, made at the first message (decision 0030), where
the panel's `interview` setting is `channel`; with `files`, the default until you switch, it is held in the panel's own
files as before. Mythwright is also a door to it, through the package in `mythwright/`.

It is powered by Mythwright, which is inside it (decision 0044): started and stopped with the panel, its data in
ArgoFab's own data folder, with nothing for you to run, sign in to or grant. It never looks for another Mythwright on
your machine. To build in one you run already, write its address as `factory_url` in the data folder's `settings.toml`
and run `./argofab grant` once: your own `mw` makes the panel a key there with only what it needs (decision 0035).

## How far it has come

**The wizard's first half works**: the interview with your own agent, ending in a spec you approve. Nothing is built
from the spec yet; that is the second half. Beside it:

- `recipes/`: empty for now; its `README.md` says what a recipe will be.
- `mythwright/`: a skeleton of the Mythwright package. It brings nothing yet.

The first recipe, what a recipe is made of, which Mythwright features the
package uses and how far Mythwright's designer reaches into a generated
editor are still to be decided.

## The wizard: the interview

ArgoFab runs no agent of its own. Your coding agent, whichever you use, connects to a panel in your browser through a
small command line (decision 0013), the way an external agent joins Mythwright.

1. Start the panel's server, and open it:

   ```sh
   ./argofab serve --background     # http://127.0.0.1:7794; ./argofab serve --stop stops it
   ./argofab serve --background --window   # the same, opened in a window of its own
   ./argofab open                   # another sign-in link, any time
   ```

   The panel answers only a browser it signed in (decision 0036). `serve` prints a link that does so, once, within two
   minutes; `./argofab open` prints another. Open it in the browser you use the panel in: it stays signed in for thirty
   days, across restarts. Treat a link as a password until it is used.

   From Windows with this checkout in WSL, open the link in a Windows browser: WSL forwards localhost.
   `--window` opens the panel in moon glass's `moonglass-window` (its Windows program, from WSL), with the panel's
   own top drawn as the window's, and says the command it ran.
2. The front screen asks you to **Describe your next workspace** Write it (Enter sends, Shift+Enter makes a new line).
   That answers the interview's first question, so your agent goes on from there.
3. If no agent is connected, the panel shows **Connect your agent** next. Copy the three lines it shows and paste
   them to your agent: interview me and build nothing, and the connect command with an invitation that lets one agent
   in, once, within an hour (the panel shows it once, and makes a new one each time it is opened). Connecting prints
   everything the agent is told, `AGENT-INSTRUCTIONS.md` with its version at the top, and `argofab instructions`
   prints it again; **See everything your agent will be told** shows you the same text (decision 0022).
4. The interview: your agent's questions come one at a time, set large, with choices and room for your own words. A
   segmented control at the top chooses the **Interview**, the **Spec** and the **Prototype**; a steps bar down the
   left of the interview and the spec shows where things stand, and in the spec jumps to the section each step fed.
   You answer in moon glass's composer: `+` attaches mockups, references or documents (or drop or paste them in),
   and they are kept in the session's `files/` folder for your agent to read. `/` opens a small composer to say
   something to your agent. After your first answer your agent proposes a few
   **objectives** fitted to it (decision 0018), shown in a bar down the left; **Edit objectives** (or `T`) opens them
   as a table to add, rename, reorder or remove.
5. At the end it writes a spec, drawn as a document, and a **prototype** you can use beside it, run
   in a sandbox that reaches nothing outside itself (decision 0015). **Approve** approves both together; **Ask for
   changes** may point at either, or **Comment** (`M`) pins a comment to a spot of the prototype, where your agent
   answers in the pin's thread (moon glass's Pins). On the spec, select words and a small bar offers **Comment**; a
   picture has its own at its corner. **Chat** (`Alt+C`), on Design, Prototype, Plan and
   Team alike, opens the same conversation beside the view; the changes you ask for and a card of the plan open in that one
   drawer too. Approving marks them approved and stops there: this version builds nothing, and
   says so.

Every action has a key, and `?` shows them all (decision 0016).

Each interview is a folder of plain files, `data/sessions/<id>/` (decision 0014): the transcript, the answers, the
brief (the agent's notes, kept though the panel does not show them for now), the spec and the prototype, which you may read, keep or delete. **New interview** starts another and keeps the one before.

The command line is the agent's: `./argofab help` lists its commands (`connect`, `session`, `ask`, `wait`, `note`,
`say`, `unsay`, `reword`, `objectives`, `step`, `files`, `spec write`, `prototype write`, `leave`). Its credential is kept in `~/.config/argofab/`, readable by you alone.

**How it looks.** A standard dark desktop app (`ui/theme.css`): neutral greys, quiet 1 px borders, one calm blue for
the primary button and focus, and the system's own UI font. The question is the main thing on the screen, set large
at the top of the interview, with what came before below it; the front screen is the line and the field, nothing
else (`.front-art` is kept, empty, for a visual behind the line later). Every text pair is WCAG AA; reduced motion turns off
the one animation. `node test/shots.mjs` takes desktop and phone shots of the front screen and an interview into `docs/shots/`.

**In a window.** The panel is a page served from 127.0.0.1, built on moon glass, so the desktop version is a native
window around the same page, as Mythwright's own window is (a webview: WebKitGTK on Linux, WebView2 on Windows,
WKWebView on macOS), opened by `serve` once it is written. Nothing in the panel changes for it.

**Trying it with no agent.** `test/standin.mjs` is a stand-in agent with canned questions, which drives the real
command line: copy the invitation from the panel and run `printf '%s' '<invitation>' | node test/standin.mjs`.

**Building it.** esbuild, TypeScript, preact, Node's types and playwright-core are this repository's own:
`package.json` declares each at one version and `package-lock.json` holds them, so `npm ci` fills `node_modules/`
(`ARGOFAB_NODE_MODULES` names another folder that has them). moon glass is read from `../moonglass`, beside this
repository. `./build` bundles the panel into `dist/` (`serve` does it as it starts);
the server and the command line are TypeScript that Node 22.18 or newer runs as it is.

## The Mythwright package

`mythwright/` is a Mythwright package that will run the interview in a
Mythwright channel, take an open prompt or a template choice through a
form, read mockups from a project's Design library, and turn the brief into
a project with its board seeded in build order. See
[mythwright/README.md](mythwright/README.md).

It is installed locally, from this folder:

```sh
mw package add path/to/argofab/mythwright
```

It does not ship with Mythwright, and Mythwright does not depend on it or on
anything here.

## Licence

Dual-licensed under either of

- the MIT licence ([LICENSE-MIT](LICENSE-MIT)), or
- the Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE)),

at your option.
