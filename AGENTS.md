# ArgoFab: a guide for agents

How to work on this repository. It holds itself to the discipline Mythwright holds itself to; Mythwright's own
`AGENTS.md` (Part 2, in the application's repository) is the long form of every rule here. Read
[README.md](README.md) for what ArgoFab is, and the spec, the factory page @-topics-1272.

## The gate

```sh
./check          # every gate; it passes before work is called done
./check --fast   # the gates that build nothing
```

Python's standard library, git and node, with the TypeScript compiler and the build's other tools in this repository's
own `node_modules`: `package.json` declares each at one version and `package-lock.json` holds them, so `npm ci` fills
it (argofab-124; nothing here reaches Mythwright's old client, which has left its repository). It runs:

- **ledger**: every entry of `docs/decisions/` has the template's sections and a status of `accepted`, `proposed` or
  `superseded by` an entry that exists, and the README's index lists every entry with its status and date;
- **sizes**: a source file stays under 1,000 lines and a crate's source under 25,000 (Mythwright's ceilings). Split
  before you add. Markdown, lock files and what tools write are not held;
- **budget**: the last line of `docs/build-history.csv` within `build-budget.toml`, and Cargo.lock's packages within
  `packages`. Nothing is measured yet, and the gate says so;
- **words**: nothing the panel, its server or its command line says to the person names a factory (decision 0037):
  their word is project, and Mythwright where the program is meant; code, comments and identifiers keep it;
- **own**: nothing outside the ledger reaches Mythwright's old client, and `package.json` declares each tool the build
  and the gates use (esbuild, preact, typescript, Node's types, playwright-core) at the version `package-lock.json` holds;
- **moonglass**: the moon glass beside this repository is the version `checked-with.toml` says everything here was
  last checked with; after `./check` and the browser check pass against a new one, set it there;
- **types**: `tsc --noEmit` over the wizard (`shared/`, `server/`, `cli/`, `ui/`, `test/`) and the parts of moon glass
  it uses;
- **tests**: `node --test test/*.test.ts`: the session's fold and checks, the store's files, the invitation and
  credential, the command line's reading and printing, the spec's Markdown, and the whole loop (the server, the
  stand-in agent driving the real command line, and the person played through the panel's API);
- once there is a Cargo.toml, **fmt**, **clippy** (`-D warnings`, no `#[allow]`) and **test**, all `--offline`,
  with nothing to change in `./check`.

On a machine shared with others, hold it back: `CARGO_BUILD_JOBS=8 nice ./check`.

What is played again is one list, `test/again.toml` (argofab-134). A part of the browser check with a server of its own
that fails is played again by itself (`test/again.mjs`), at most twice: one that then passes is **flaky**, named in the
last lines of the log with how often it failed and its first failure's words, never just passed. The parts that guard
safety, the leak check and the sign-in, are never played again after a failure and are always played twice over, both to
pass; only the leak check's first step, which shows the listener can hear, may be tried again. `./check` plays its guard
tests (the sign-in, the agent's door) twice over the same way, as its gate **guards**. A rerun is for chance,
never for a check that does not wait for what it names: wait for the thing itself, or hold it back until it was read, and for no
fixed time (`-flash` and `-jitter`, each on a server of its own, show both).

The panel in a browser is checked apart, since it needs one: `node test/browser.mjs` builds the panel, starts a
server of its own on a free port with data under `target/`, runs the stand-in agent against it, and drives the page
as the person (screenshots in `target/shots/`). Run it after changing the panel or the command line. `node
test/shots.mjs` shoots the front screen and an interview at 1920×1080, 1275×800 and a phone's width into `docs/shots/`: run it after
changing how the panel looks, look at the shots, and commit them. Both share `test/rig.mjs`. `test/browser.mjs` calls its parts in
`test/browser-*.mjs`: the plan, its map and the team (`-plan`; `test/plan-shots.mjs` takes the map's pictures on thirty cards), the chat beside a view (`-side`, what should change said there `-asked`, Ctrl+Tab along the views `-along`), the team and Build (`-team`), what can be tried (`-tries`), the services' cards (`-services`), thirty choices under headings (`-long`), Chat once the spec is approved (`-after`), a build stopped and started again (`-stopped`), a build waiting at a checkpoint (`-gates`), a prototype from a template, its colours set over a question's preview (`-palette`), that preview larger beside one narrow column of choices at three widths (`-preview`), a question's picture taller than its box scaled whole into it with no scrollbar at three widths, the picture last looked at staying as the pointer goes into it, and the picture seen large and back (`-scaled`), and the slides held in place through
many round trips under the views' pill, the stage holding still (`-template`, `-slides`), the column's one left edge
and its first item clear of the page's top and of the window's strip (`-column`), bubbles that go round new content without jitter (`-jitter`) and never cross it, one that does said with what it stands between (`-clear`), the glass field's letters on its
middle (`-field`), the pill's gliding pane (`-glide`) and its place at the window's middle in every view (`-pill`, decision 0042), a dropdown in the prototype staying open (`-dropdown`), every frame drawn as Prototype opens, none white (`-flash`), a comment pinned on the prototype, its thread kept open after Send until a press outside it, Esc, a press in the prototype or leaving the view (`-pins`, files in it `-pinfiles`), a comment on an area, a box dragged or drawn by the keys on the prototype and a figure (`-areas`), a comment on an earlier version kept on it and listed on the latest (`-versions`), the agent's simulation played by itself, left mid-way and played again from its button (`-simulation`), Developer tools switched on in Profile and off again, its lines filtered and opened (`-devtools`), a card's How it is built and Developer tools' project part, a channel posted to (`-hood`), the column on Design the spec's index, its mark following the page and a press going to a section (`-index`) and animations and the background kept as the person chose them
over a system that asks for reduced motion (`-motion`), and Help and settings' Connectors and extensions with and without an agent, a Mythwright of the person's and extensions chosen (`-connectors`), its Profile, reached by the keyboard and kept
in `profile.toml` (`-profile`), look.toml taken up by an open page with no reload (`-look`), the column's groups folding by click and keys, kept per session and folded once at approval (`-groups`), the lines to paste and the keyboard in them (`-lines`), the agent's line between one wait and the next and the nudge (`-quiet`), the three ways to bring an agent in with the interview held in a channel, on a server of its own (`-run`), and Layout: Golden ratio, its proportions read from the boxes at 1920×1080, 1440×900 and 1280×800 and chosen in Settings (`-golden`, decision 0039). `node test/golden.mjs` shoots the usual and the golden layout at those sizes into `docs/shots/golden/` for comparing them.

## The wizard

What it is for the person is [docs/guides/](docs/guides/1-how-it-works.md). Where things are:

- `shared/`: plain values and pure functions every part uses: the name (`brand.ts`), the steps and the spec's
  sections (`steps.ts`), a session's entries and what they come to, as types (`said.ts`), their fold and the checks each new one passes
  (`session.ts`).
- `server/`: the local server (`serve.ts`: the page, the JSON API, server-sent events), the session files
  (`store.ts`, decision 0014), the pages it shows in a frame and the policy that holds them (`framed.ts`), the agent's door (`auth.ts`, decision 0013), whether the agent listens, works or has gone
  quiet (`listening.ts`, the one place that says so: `working_for` in `<data>/settings.toml`) and what the person attaches
  (`uploads.ts`: each session's `files/`, the size limit in `<data>/settings.toml`). A file of the data folder in
  use as it changes is a `Watched` (`watched.ts`: fs.watch on its folder, the last good value kept with one sentence
  why): the person's profile, `<data>/profile.toml` (`shared/profile.ts`), which Help and settings' Profile writes and
  the agent reads with the brief at the start of every interview (`wait`, `session`; in a channel, the end of the
  instructions page); and the look and feel, `<data>/look.toml` (`shared/look.ts`: every key, its unit, its
  default and the moon glass layout token it sets, written once commented out; in a channel's interview the project's
  `argofab/look.toml` over it), which `ui/look.ts` applies whole as `app.tokens` as it changes (decision 0033; the
  panel's own tokens beside the kit's are `OWN_TOKENS`).
- `cli/` and `./argofab`: the agent's command line, and the person's `serve`; `serve --window` opens the panel in
  moon glass's `moonglass-window` (`cli/window.ts`: where the program is found, and the icon `ui/icon.png`, drawn by
  `ui/icon.mjs`). In the window the header is the window's top (moon glass's `DesktopChrome` at its right end, its
  empty parts `data-drag-region`, a strip `.window-top` under them); `node test/window.mjs` checks the real program
  with `--probe` where it is built, and `test/browser-window.mjs` the chrome with the window stood in for.
- `ui/`: the panel, on moon glass (read only, `../moonglass`), bundled by `./build` into `dist/`. `theme.css` is
  its dark theme (colours, type, the one motion; every text pair WCAG AA, written at its top), `panel.css` its
  stylesheet: `wizard.css`, `views.css` and `doc.css` the layout, `last.css` what overrides it, `slides.css` the interview's slides, `rail.css` the left column's lines. The front screen is `front.tsx`, and the ways to bring an agent in under its field `lines.tsx` (decision 0034); the interview,
  as slides, `interview.tsx` with each slide in `history.tsx` (decision 0024); the session's views and their segmented control
  `session.tsx`; the objectives bar `steprail.tsx`, moon glass's Outline drawn as a step rail (its decision 0073) in groups that fold (`shared/groups.ts`: Initial setup, Build setup, and any an objective's `group` names), and the Objectives table
  `stepstable.tsx` (decision 0018; each session's `steps.toml` by `server/stepsfile.ts`); on Design the column is the spec's index instead, its headings nested by level in the same Outline with one mark gliding to the one in view (`specindex.tsx`, its plain values `contents.ts`; argofab-43); every key and the `?` sheet `keys.tsx` (decision 0016: every action
  has a key, and the browser check fails on a palette command with none). The slides are a fixed stage
  (`carousel.tsx`, on moon glass's `SlideStage` framed: its column, ‹ and ›, fit and foot); `square.css` keeps the panel's own corners square. `focus.css`, last, is where the keyboard is: moon glass's soft glow (`--mg-focus-glow`) on the panel's own controls, a plain ring only at flat (argofab-61); no other file draws a focus. The browser's own spell check is off for the whole panel, `spellcheck="false"` on the page, and `spelling.ts` sets it off in a field that sets it on again, as moon glass's table cell does (argofab-136). `golden.css` is Layout: Golden ratio, an experiment (decision 0039, `golden.ts` its setting and numbers): every rule under `:root[data-layout='golden']`, so Usual is untouched. What any editor would want is moon glass's
  (its docs/parts.md): the glass composer (`look="glass"`), the tooltip (`Tips`, `data-tip`), the pill's gliding pane
  (`Glide`), Help and settings (`help.tsx`; its last section, what the panel is connected to and what may be added, `connectors.tsx`, argofab-62) and the projects' dialogs (`app.dialogs`, `Dialog`), the slow motion and the corners'
  tokens.
- ▶ Run (R) on the Prototype runs the version shown as an application of its own (decision 0043): `server/run.ts`
  writes it out as a folder of the session's, `run/<project>-v<N>/index.html`, its policy said in its own head, and
  `serve.ts` starts moon glass's window (`cli/window.ts`'s `openWindow` with the app's own id and title) on
  `/run/<session>/<N>/<secret>`; with no window found it says so and opens the prototype in a tab as Open alone did.
  The page at that address is ours (`ui/run.tsx`, built as `dist/run.js`), with the prototype in a frame: it keeps its
  work as the panel does, asks of what it saves, has Start over in a line at its foot, and lets it fill the screen
  (decision 0046). It holds a line open to the server (`/run/<session>/<N>/alive`), whose end has it say in our words that the
  prototype is no longer served and how to run it again, in place of the browser's own page (argofab-99, `test/browser-gone.mjs`). The window's icon is the PNG the page's head carries, or the panel's (`iconOf`).
  The checks never open a window: `test/standin-window.mjs` stands in for it (`ARGOFAB_WINDOW`, `rig.mjs`'s
  `windowAt`).
- The wait before approval (argofab-79): `argofab spec draft` sends sections of the spec ahead of the whole, kept as the
  session's `draft.md` (`server/draft.ts`) until `spec write`, read on Design as a draft and never approved. The stage
  shows what is being made (`ui/shaping.tsx`, its list `itemsOf` in `shared/shaping.ts`: ticked only by what arrived)
  until the agent waits again, which is when it is ready (`ui/ready.ts`: the title, and the system's notice where the
  person turned it on). `node test/waiting.mjs [<folder>]` takes the pictures of both waits.
- The played simulation (argofab-49): the agent's `argofab simulation <file.json>` keeps moon glass's tour (its decision
  0165) as the latest prototype version's (`simulation` in `shared/session.ts`, `readTour` holding it; in a channel the
  project's file `prototype/simulation.json`, read by `projected.ts`). `ui/simulation.tsx` plays it with `TourPlayer`
  over a fresh copy of that version standing exactly over the Prototype view's own frame, the page's side of the tour
  written in by the server (`/prototype/…?tour=1`). It is offered, not sprung (argofab-80): a small card on the page the
  person is on, once for a version (`unoffered` in `shared/simulation.ts`), never while they write or have a comment
  open; look.toml's `simulation` or Help and settings says ask, always or never. ▶ Play simulation beside
  "Spec · version N" (P) plays it whenever. Where it ends or is left goes to the agent as `played`, and the person is
  back where they were.
- There is one drawer beside a view (argofab-88: `ui/chat.tsx`, moon glass's `Drawer`; what it holds is `ui/side.ts`'s to
  say), on Design, Prototype, Plan and Team, opened by the Chat button or Alt+C. It holds the conversation
  (`shared/conversation.ts`, drawn by moon glass's `MessageList`) with the question open now, and is the Chat view's own:
  words half written and choices pressed are kept once for both (`ui/drafts.ts`), and what is said from a view goes with
  what is in front (`where` on a `message`: each view's `usePlace`), which the person is not shown. A card takes its place
  and gives it back; collapsed, it is shut whatever it holds.
- What should change is said there too, and Enter sends it at once (the owner, 2026-12-15: no list waiting to be sent). In
  its + menu, Point at it (Alt+M, `ui/pointed.tsx`) puts the drawer aside for a spot or an area of the prototype; what is
  said of it is a line of the conversation with a small picture of where, its thread staying where it is pinned. The
  entry `changes` (`shared/changes.ts`) is read in interviews that have it, and the panel sends none.
- A card's details (`ui/details.tsx`) have one box (argofab-87): `/api/comment` puts what is said on the card in
  Mythwright and keeps it as the session's thread on that card (a pin of target `plan`), which the agent hears and
  answers. Its answer is never written to Mythwright, where the panel speaks as the person.
- A comment on words of the spec (argofab-86) is a pin of target `words`, held by the words, those either side and the
  headings over them (`quoted`), never by a place: `ui/specwords.tsx`, on moon glass's `CommentedProse` and `FormatBar`. A
  figure's own Comment is `ui/picture.tsx`. Both, and the drawer, have a server of their own in the checks
  (`test/browser-comments.mjs`, `test/browser-side.mjs`).
- The plan shows the kinds of card picked (argofab-94, `shared/kinds.ts`, `ui/kinds.tsx`): on the board only those, on the
  graph and the levels the rest dimmed where they stand. The kinds are the board's own; none is written here.
- What can be tried in a prototype (argofab-81): `argofab prototype try` keeps the agent's list for the version
  (`shared/tries.ts`, `ui/tries.tsx`), the must-haves it leaves out said to be missing. `Pressed` draws a copy of each new
  version no one sees (`?press=1`), whose script presses each control once and names those nothing comes of. The
  copy (`server/pressing.ts`, argofab-112) is pressed only in a quiet moment (`ui/using.ts`): not while the keyboard is in the
  prototype on show, nor for three seconds after a key or a press, asked before each press. What takes the keyboard all the same
  gives it back, and is written down as `took` in the entry: a fault to mend.
- What a prototype may do besides run (argofab-81, decision 0046): `server/given.ts` holds each script of ours it is
  given before anything of its own, as a function sent as its own text. **It keeps its work** in a `localStorage` of ours,
  filled as it is served and told to the page around it (`ui/keeping.ts`), which the server writes to the session's
  `kept.json` (`server/kept.ts`: 2 MiB, one write a second) and nobody is told of. What it writes as it opens itself
  again, which nobody hears once it has gone, is carried in its frame's name to the next page there, which tells it (argofab-118); the server refuses that page, which carries no sign-in, and the panel draws the frame again in the same element, so its name comes with it (argofab-122). Only the frame asked for with `open=1`,
  the Prototype view's own, is given it. **It saves a file** by the person's press: a download it makes is turned into an
  offer, which `ui/saves.tsx` asks of them and makes the file of; the kinds and what a name may be are
  `shared/saves.ts`. **It runs its own engine**: WebAssembly and workers from its own blobs (`ENGINE_POLICY` in
  `server/policies.ts`), in the prototype on show alone, at most four workers and 1 GB. `test/browser-keeps.mjs`.
- Design your own (argofab-40): where a question's choices carry pictures, a last choice turns the preview into moon
  glass's sketch canvas (`ui/design.tsx`; where it is offered, a page's boxes read as shapes and the files it makes in
  `shared/design.ts`). A choice's own page may be copied in as a start: it says its boxes when asked (`BOXES` in
  `server/framed.ts`). What is drawn goes with the answer as `design.json` and `design.png`. `test/browser-design.mjs`.
- Many choices (argofab-14): past twelve, or under `group: <heading>` lines, a question is drawn as moon glass's
  `ChoiceList` (`ui/longchoices.tsx`, `isLong` in `shared/choices.ts`) on the stage, in the drawer and on its past
  slide, what is chosen said in a line over it; one with pictures keeps to twelve in no groups. In a channel the choices
  and groups are as Mythwright read them (`decided`), and how many it takes is its own `decide.most`, never written
  here; in files it is `most_choices` in `<data>/settings.toml` (100). `test/browser-long.mjs`.
- The services the person named (argofab-77) are one question of several choices with a card each
  (`ask --services`, `shared/services.ts`, `ui/services.tsx`); what is said on a card goes with the answer's words.
- A comment on an area (argofab-46): in Comment mode a drag, or the arrows with Enter and Enter (the keyboard on the
  surface), draws a box, as moon glass's Pins does since its 0.180 (argofab-59): the pin keeps `w` and `h` beside `x`
  and `y`, with what lies in it asked of the prototype's helper (`argofab:in` in `server/framed.ts`), and Pins draws
  each as its box, faint, lit while its marker is open or pointed at. Esc while dragging leaves it (the panel
  swallows the click the press then ends with).
- Developer tools (argofab-36): Profile's switch (`developer_tools` in `profile.toml`, never told to the agent) puts a
  view after Prototype (Alt+7, `ui/devtools.tsx`) of what runs the interview, read only, the newest first:
  `GET /api/devtools` (`server/devtools.ts`) gives the session's entries, the agent's commands as they came to its door
  and the session's files; in a channel's interview `ChannelInterview.hood` adds the channel's messages, the project's
  processes and each agent's turns as Mythwright lists them, each with its address there. Its second part (argofab-116,
  decision 0049, `ui/hood.tsx`) is the project as Mythwright has it: its channels read and posted to as the person, its
  pages, tables, processes and agents. Every route of it (`server/hood.ts`, under `/api/devtools`) refuses while the
  switch is off; by default the person talks to the root agent alone, in the drawer.
- Once the spec is approved Chat's stage says where the build stands (argofab-128, `ui/after.tsx`; the words
  `shared/after.ts`, counted from the board), with Build and the way to the Plan, and its field stays: the interview goes
  on over the team, the plan and the setup. `test/browser-after.mjs`.
- The plan opens at its top layer, its building blocks (argofab-116, decision 0049): Levels first, Board and Graph a
  press away; each block says its state in words (`shared/blocks.ts`). How many blocks the top should have is
  `plan_blocks` in `<data>/settings.toml` ("3-9", or "off"): `plan write` keeps a plan with another number and tells the
  agent so; a plan with none is shown one block for each workstream. Under a card's details, folded, is How it is built
  (`ui/built.tsx`, `GET /api/card/<id>/built` in `server/hood.ts`): its branch, review, rounds and history, for everyone;
  its id and Mythwright's answers whole only with Developer tools on.
- The prototype may start from one of moon glass's editor templates (decisions 0027, 0028; the agent chooses it early and
  shows the prototype first with the spec, 0038): `cli/templates.ts` runs moon
  glass's own `scripts/template.mjs` for `templates` and `prototype from` (a question's `template:<id>` picture drawn with
  the project's title and the prototype's own options unless its options say otherwise, `pictureOf`, argofab-35); the panel hears the template's layout from
  its frame (`ui/layout.tsx`) and the person's changes go to the agent as the entry `layout`, said in words by
  `shared/layout.ts`. `test/standin-template.mjs` is the stand-in that does so, driven by `test/browser-template.mjs`.
- Background work (argofab-69, decision 0051): moon glass's `BackgroundWork` at the window's foot (`ui/work.tsx`; Alt+Shift+P),
  over Mythwright's `/api/work` (`server/work.ts`, followed by its events; the words and choices `shared/work.ts`). Paused is
  Mythwright's alone, asked as a safe stop; On or Quiet while I work is kept as `background` in `<data>/settings.toml`, and
  Quiet, a lease of ten minutes there, is asked for again while the panel is in use. It reaches all of the panel's own
  engine, or this interview's project alone in a Mythwright the person connected. One without the route (asked, never told by
  its version) has no mark, key or line, and About says why. `test/browser-work.mjs`; the stand-in is `test/standin-work.mjs`.
- Stop and Start (argofab-101, `/api/build`, `Work.build` in `server/work.ts`): once Build was pressed its button (`ui/build.tsx`,
  Alt+B) is Stop, then Start, of this interview's project alone, over the same `/api/work`. Stop cuts what is in hand, which
  Mythwright keeps and takes up at Start; how it stands is read there and never kept. On and Quiet at the window's foot leave
  a stopped build stopped, but where everything is (Paused). `test/stopped.test.ts`, `test/browser-stopped.mjs`.
- Build sets the whole plan going and waits for the person (argofab-130, decision 0052, `shared/gates.ts`): every card
  but the epics goes to Ready, a checkpoint and the end of a milestone hold what comes after them until Go on (Alt+G,
  `/api/goon`); as the board changes the panel moves an epic whose parts are done to Done (mythwright-1661) and sends
  new cards (`Building.settle`), each card once. `test/gates.test.ts`, `test/browser-gates.mjs`.
- While the agent works the stage says what it heard, what it is at, for how long and what is settled so far
  (argofab-76): `ui/waiting.tsx`, its plain values `shared/waiting.ts`; `server/progress.ts` holds what the agent last
  did at the panel's door and the list it says with `argofab doing`, in memory, in the shape of Mythwright's
  `agent.planned`. Nothing there is guessed. `node test/waiting.mjs` shoots five moments of one wait.
- The models a person's own agent may run on are its own to name; where it named none, Mythwright lists them for its
  program (argofab-60): `shared/offered.ts` matches the agent to a package by the name it gave, `server/offered.ts` asks
  `GET /api/providers/<name>/models`, as the agent connects where Mythwright has that package, and in the panel's own
  engine as the person opens the menu, since a package is added there only at their press. The panel starts no program.
- Above a question's preview is moon glass's `PaletteBar` (`ui/previewbar.tsx`; decision 0040, moon glass's 0157), a
  row the panel adds tools to, the preview's colours first (`ui/palette.tsx`): a page says its palette in its head
  (`<meta name="palette" …>`; a template's prototype its tokens), the server writes moon glass's page's side into it as
  it is served, and what the person sets goes to the agent as the entry `palette` (`shared/palette.ts`), kept by
  `prototype from` as the layout is. `test/browser-palette.mjs`.
- moon glass's small panel over the backdrop (`BackdropControls`, argofab-90) opens by **Alt+Shift+B**, out of a field.
  No list says so, on purpose: say it here and nowhere a person reads. What is changed there is kept in that browser.
- `AGENT-INSTRUCTIONS.md`: everything the person's agent is told, printed by `connect` and `instructions` with its
  version at the top (the person pastes only five lines, decisions 0023 and 0034: the second to use an MCP connection where there is one, the last to keep a wait running). It is the heart of the interview: change how
  the agent is asked to behave there, not in code.
- From the plan on, the build is made with Mythwright (decisions 0020, 0021): `server/mythwright.ts` is a small client
  of its HTTP API and event stream, given the way to it: ArgoFab's own engine (`server/engine.ts`, decision 0044:
  started with the panel and ended with it, everything of it in `<data>/engine/`, no other Mythwright ever looked for), or
  one the person connected (`factory_url` in `<data>/settings.toml`, with the key they granted: Security, below);
  `server/factory.ts` is what the wizard asks of it (its command line only for `mw help` and the setup's lines whose one request `request` in `shared/setup.ts` does not
  know: an environment, a channel and a page go through the client, card argofab-4; a create that fails once the
  project is there is set up again in place, never made again as id-2; a name taken is refused in Mythwright's
  own sentence, and the person opens that project or names this one, Plan's notice, argofab-55); `server/building.ts` makes the session's project, writes the
  plan's cards to its board and follows its events; `shared/plan.ts` checks a plan and
  lays it out; `ui/plan.tsx` with `board.tsx`, `graph.tsx` (the flat graph) and `levels.tsx` (the plan in levels,
  argofab-89: the big items, then each opened into a frame of its parts; the map itself is moon glass's
  `FrameMap` with its `layLevel` and `layAlone`, its decision 0191, taken from ArgoFab's own) draws the board as Mythwright says it is, and `details.tsx` a card's details (its comments
  are Mythwright's own; a checkpoint is the card's label `checkpoint`). The team
  (argofab-96) is a plain list, the person and the agent of the interview first (`ui/team.tsx`), each with Details in the
  one drawer (`ui/member.tsx`, kept as it is pressed by `ui/teamstate.ts`); what the agent proposes joins as the person
  keeps it. `shared/team.ts` has its checks, its routing and Mythwright's settings file, where each thing a member does is
  a row (`asRows`); `shared/members.ts` the words a person reads, in which none of Mythwright's show. Build
  (`ui/build.tsx`, on Team and Plan) opens a window drawn from a list of steps (`buildSteps`), and `Building.start`
  makes it in Mythwright, checks it is there, and only then moves the cards that wait on nothing
  to Ready, where the fleet takes them at once. What Mythwright sets up for the app is `shared/setup.ts` and
  `ui/setup.tsx`: each item an `mw` command the person keeps or leaves, held to the commands that make or set
  something of the project (`MAY_RUN`) and never a word that takes something away; what Mythwright offers is read
  from `mw help` when asked (`argofab offers`), never written here.
- An interview held in a Mythwright channel (decision 0030; `interview = "channel"` in `<data>/settings.toml`, `files`
  the default): `server/channelled.ts` makes the project (with no fleet) and its channel from the first message, says
  the person's brief, answers and messages there as them, and reads the channel again on each `channel.message` and
  `channel.decided` event; `shared/fromchannel.ts` reads the channel's messages as the session's entries (a question a
  message with a `decide` block, or a `choices` block answered in its thread past four choices), put among the
  transcript's own by `Store` (`heard.json` the copy kept). The agent's door there is the factory's (decision 0031):
  the panel starts it on a package Mythwright finds on the path, or invites the person's own, from the template
  `argofab-interviewer` it writes once (again where an earlier panel's is unchanged), and writes `INTERVIEWER.md` as the project's page of what the agent is told;
  `argofab` sends the agent's Mythwright credential (`cli/asagent.ts`), which the server asks the factory about.
  The spec, the prototype, the objectives and the pins are the project's there (decision 0032): `server/projected.ts`
  reads its page "Spec", its file `prototype/index.html` and its tables `objectives` and `pins` back as entries, and
  says the person's presses there as them. `test/standin-channels.mjs` and `test/standin-parts.mjs` are the stand-in
  factory's channels and parts, driven by `test/channel.test.ts` and `test/channel-parts.test.ts`;
  `test/factory-channel.ts` plays the same against a real factory of its own.
- `test/standin.mjs`: a stand-in agent with canned questions, which drives the real command line: to try the panel with no
  agent, copy the invitation from it and run `printf '%s' '<invitation>' | node test/standin.mjs`. Never start a real agent's program in a check, nor open a window: a check that names no stand-in for it (`ARGOFAB_WINDOW`) is refused in a sentence, whatever is on the machine (`inCheck` in `cli/window.ts`). `test/standin-factory.mjs`: a
  stand-in factory over HTTP, `test/standin-mw.mjs` a stand-in `mw` for what is left, and `test/standin-engine.mjs` the two as the program of the panel's own engine; `node test/engine.ts` plays that engine with the real program, on data of its own under `target/`: run it after changing `server/engine.ts` or what is asked with `allowed`, and with each new Mythwright; its last line is a card built from Ready to Done by stand-in agents (`test/engine-built.ts`, argofab-125), which fails, and says so, until mythwright-1642 lands; `node test/factory.ts` runs the same door against a real factory of its own on a free port, never
  the person's: run it after changing how the wizard talks to Mythwright.

The page never polls: it reads the server's events. Errors are sentences that say what to do next, for the person
and for the agent alike.

## The package

`./package --engine <Mythwright's package>` makes the folder someone downloads, for the system it runs on, under
`target/package` (decisions 0048 and 0050): `start`, the files that run with the panel built, moon glass and the
modules a template is made with, and the engine. The engine is Mythwright's own `cargo xtask package --no-window`, made
from a Mythwright release's commit (its tag once there is one) at the version `checked-with.toml` says, unpacked as
`argofab/engine/` with its program named `argofab-engine`. `NOTICES.md` lists all it carries. Try one from an unpacked
copy with a home of its own before saying it works, and never install it anywhere: nothing it carries is installed.

## The decisions ledger

[docs/decisions/](docs/decisions/README.md) records each architectural decision with its reasons, the alternatives
that lost, and the owner's word with its date. Read the entries that touch an area **before you propose new
structure** there. An accepted decision holds; a proposal against one names it and argues for a new entry. A
reversal is a **new entry that supersedes the old**, whose Status alone changes to `superseded by [NNNN](...)`: never
an edit of what it said, never a deletion. A question the spec still has open becomes an entry when it is answered.

## Build times

Nothing is built here yet. When there is, build times are recorded in the factory, never by a script writing rows,
as carmack-canvas records its own:

- `./build-times` (it says there is nothing to build until there is a Cargo.toml) measures the build, after a change
  at the bottom and top of the workspace (fill in `[measure]` of `build-budget.toml`) and every test; `--clean` adds
  a build from nothing. It adds a line to `docs/build-history.csv` (commit it) and says each build as an event,
  `argofab.build.ran`, from `argofab-build`.
- In the factory, the project's **Build times** pipeline (`insights/build-times.toml`, Mythwright's example with the
  topic made this project's own) hears it and fills the **Build-times** table. Set it with
  `mw pipeline set argofab insights/build-times.toml`.
- Write the first figures into `build-budget.toml` with a line saying when and at what load they were measured.

**The key** that says the events may say that one topic and nothing else. It is a password: never in the repository,
a command line, a channel or a log. A person makes their own, into a file only they can read, outside the
repository:

```sh
umask 077; mkdir -p ~/.config/argofab
mw key argofab-build --scope emit:argofab.build.ran > ~/.config/argofab/build-times.key
```

`./build-times` reads it from there (or from the file `BUILD_TIMES_KEY_FILE` names) and hands it to `mw` as that
file (`MW_TOKEN_FILE`). It refuses a key file others may read.

## Flaky checks

Each part of the browser check that was flaky is said as an event, `argofab.test.flaky` (the part, the commit, its plays
and failures, its first failure's words and the machine's load), and the project's **Flaky checks** pipeline
(`insights/test-flaky.toml`) fills the **Flaky-checks** table from it. Set it with `mw pipeline set argofab
insights/test-flaky.toml`. The key is a person's own, as for build times, outside the repository:

```sh
umask 077; mkdir -p ~/.config/argofab
mw key argofab-flaky --scope emit:argofab.test.flaky > ~/.config/argofab/test-flaky.key
```

The check reads it from there (or from the file `TEST_FLAKY_KEY_FILE` names), refuses one others may read, and where
there is none says so in a line: a count is never the check's failure.

## Use mw before writing a script

Before you write a script to time, record, schedule, check, publish or automate anything, see whether `mw` does it
(`mw measure`, `mw emit` with a key that may say one topic and a pipeline that fills a table, the project's
blueprints and triggers, `mw page`, `mw api`; `mw help`). A script only where `mw` has no way, and say so where your
work is reviewed: that gap is worth a card for Mythwright. `./build-times` is one: `mw measure` times a command but
says its own topic and fields, not the build-times contract's, and keeps no history for a gate.

## Rules of the repository

- An interview needs a factory from its first message once its panel's `interview` setting is `channel` (decision
  0030, which supersedes 0001's "works with no factory" there); with `files`, the default until the person switches,
  it works with none, as before. The package in `mythwright/` never ships with Mythwright (0002) and uses only what
  any package may use.
- Recipes say what a stack is, never when to use it: that judgment is the interviewing agent's (0003).
- Never download or install anything without the owner's word; cargo is run `--offline`.
- Written as if public: nothing personal in a commit or a file. Keys go in `~/.config`, never here (`*.key` is
  ignored all the same).

## Security

Mythwright is the only authority (its decision 0043): it alone decides who may do what. ArgoFab is an app on the
runtime, and holds one Mythwright key with only the scopes it needs, revocable, and named in Mythwright's record as
ArgoFab. It keeps no rule of its own about who may do what in a factory.

- **The panel server** (`server/serve.ts`) listens on 127.0.0.1 alone. It answers only a `Host` of
  `127.0.0.1:<port>` (421 otherwise), so a name made to resolve here reaches nothing; `localhost:<port>` answers for a
  prototype that runs by itself and for nothing else, so to a browser the two are two sites. What each page may do is
  said in its headers (`server/policies.ts`, decision 0047): the panel's runs its own files, is framed by none, and
  **shows a frame no address but its own**, which is what keeps a framed page from sending its own frame away. It refuses
  an `Origin` other than its own (403). The person's routes take JSON alone, which a page elsewhere cannot send
  without asking first, and nothing here answers that asking.
- **The panel's own credential** (decision 0036, `server/signin.ts`). The person's routes answer only a page signed in
  here, so no other process of this machine is lent the factory's key: a link made in the data folder (`argofab
  open`, and as `serve` starts) works once within two minutes, and is traded for an HttpOnly cookie named after the
  port and a page key the page sends as `x-page-key`; both together, or for what the browser fetches by itself the
  cookie and a `by` value (`shows`, or `frames` for a prototype or visual, which opens nothing else). Anything else is
  a 401 naming the command for a link. A link is a password until it is used: never in a log, a channel or a commit.
- **What it shows that runs.** A prototype (one made from a template too) and a question's visual are pages of no
  origin: `sandbox allow-scripts` without `allow-same-origin`, `default-src 'none'`, framed only by the panel
  (`PROTOTYPE_POLICY`; the prototype on show also compiles WebAssembly and starts workers from its own blobs,
  `ENGINE_POLICY`, decision 0046), with the locks first in them (`locked`: no peer connection, no frame inside; they hold
  an accident and a simple try, not a script set on it). Opened by
  themselves, in a tab, they are framed by a page of ours (`around`). They fetch nothing and reach neither the panel nor its API, and talk to the panel by
  `postMessage`, which carries no credential: where it is, what it is laid out as, and its colours (decision 0040),
  which the panel holds to their shape before it shows or sends them. An attached file and a spec's figure are sandboxed and run nothing.
- **A prototype run as an application** (decision 0043) is shown its version at `/run/<session>/<N>/<secret>`, with
  no sign-in, at `localhost`: the secret, made once a version and kept in the session's `run/keys/`, opens that one page and nothing
  else: ours, with the prototype in a frame at an address made from the secret, which says nothing of it. What the prototype keeps is
  written at `/run/<session>/<N>/kept` by that page alone, the secret a header (`x-run-key`) and never in an address there.
  `test/browser-leaks.mjs` plays every way out against a listener: run it after changing any of this. Every other route stays behind the sign-in.
- **The agent's door** (`server/auth.ts`). An invitation is shown once, works once and lasts an hour. It is traded
  for a credential, and only hashes of either are kept, compared in constant time. One agent holds the door at a
  time, and leaving ends its credential. The command line keeps it in the person's settings, one file per address.
- **In a channel's interview** the agent's credential is its own Mythwright one (`cli/asagent.ts`), which the server
  asks the factory about. ArgoFab never makes or keeps it.
- **Its own engine** (decision 0044, `server/engine.ts`). `<data>/engine/` is open to the person alone. One key is kept
  there, of `KEY_SCOPES` only, and goes only to a port the engine this process started has said it listens on. The
  engine's owner is signed in (`mw login --here`) only to make and revoke keys. What takes more (`TAKES` in
  `server/factory.ts`) is done through `Factory.allowed` with a key of just those scopes, in memory, revoked as the act
  ends; call it only for what answers a press of the person's, never from a route under `/api/agent/`. Nothing of the
  environment's `MW_*` is read or handed on. `<data>/engine/mw` is the `mw` an agent of the person's own runs to reach it.
  Its program is a release's own copy, `engine/argofab-engine`, or from a checkout the installed Mythwright's (decision
  0048), asked its version before it starts: where that is not `mythwright` in `checked-with.toml`, the panel says so in
  About and runs it all the same. It listens on loopback alone, is listed under its file's name, and installs nothing.
- **The key of a Mythwright the person connected** (decision 0035), `<config>/mythwright/<address>.key`, refused where
  others may read it. The person grants it in a terminal, `./argofab grant --factory <address>`: their own `mw`, signed in as them, makes the key
  `argofab` with only `KEY_SCOPES` (no `admin`, `shell`, secrets or every blueprint), and Mythwright names what the
  panel does as that key. `mw key revoke` stops it at once, and the panel says how to grant it again. The person's
  own session is never read. There, what takes more than the key holds (an environment takes `shell`; another id for a
  project, or forgetting one that runs things, takes `admin` or `blueprints:run`) is handed to the person as the
  command to run as themselves.
- **What guards it.** `./check`'s tests: the sign-in (`test/signin.test.ts`: the right host with no cookie or page key
  is refused, either alone is refused, a link works once and for two minutes, each `by` opens only its kind), the loop
  (`test/loop.test.ts`: a wrong host is refused, a page of no origin is refused, the prototype's policy), the visuals (`test/visuals.test.ts`), and the invitation and credential
  (`test/store.test.ts`). `node test/browser.mjs` drives the panel through all of it in a browser.

## Renaming

The name is written once, in `brand.toml` (`name`, and `id` for the repository and the package); scripts read it
there, and Markdown spells it as prose. Ids that other things keep are not names and stay across a rename: the
factory project's id (`factory_project`, which `mw project rename` leaves as it was), so the build-times topic
(`<factory_project>.build.ran`), its key file under `~/.config/<factory_project>/` and the factory's pipeline go on
working. A rename is:

1. `brand.toml`: `name` and `id`; `mythwright/extension.yaml`: `extension` and `title` (a manifest cannot read
   another file). A new `id` also renames the command line, `./argofab` (`git mv`), and the environment variables
   named after it (`ARGOFAB_DATA`, `ARGOFAB_URL`, `ARGOFAB_CONFIG_DIR`, `ARGOFAB_NODE_MODULES`), and moves the
   agent's credential folder under `~/.config/`.
2. The prose: `git grep -i '<old name>'` outside `docs/decisions/` (the ledger keeps the name each entry was written
   under; a rename is a new entry, as 0011).
3. The factory: `mw project rename <factory_project> <Name>` (its id stays) and `mw project move <factory_project>
   <new folder>`.
4. GitHub: `gh repo rename <id> -R <org>/<old id>`, then `git remote set-url origin` (GitHub sends the old address
   on to the new one meanwhile).
5. A decision entry saying so, with the owner's word, and `./check`.

The `name` gate holds step 1: no file but `brand.toml`, the package's manifest and Markdown spells the name.
