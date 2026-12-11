# Argo, assessed as an editor framework for moon glass (2026-12-11)

Read-only. Nothing was built, run, fetched or installed. Read from `~/argo-src` at `main` (last commit 2026-10-13,
`5fdf594`). The first assessment, `carmack-canvas/docs/argo-assessment.md`, weighed Argo for the film studio and
said to leave its app shell, UI toolkit and panels. That still holds for the film studio. This one asks something
else: what moon glass could take for its editor kit. moon glass's role is set by decision 0008 and the spec's
*Settled* section: tiers chosen from what carmack-canvas reports, plus registries of widgets, tools, commands,
keymaps, panels and views. Decision 0009 (proposed) is weighed too: panels in HTML and TypeScript with a core free
of any framework, and viewports as carmack-canvas surfaces.

Line counts are `wc -l` of `.rs` files, comments, blanks and in-file tests included. **(assumed)** marks a claim not
checked in the code. Argo has no correctness CI, so nobody has run the suite here to see whether it is green
**(assumed green)**.

## Summary

- Argo's editor framework is real and small at its centre. `argo-ui/src/dock.rs` (1,752 lines, 34 tests) is a pure,
  serialisable dock model with tab groups, three kinds of split sizing and floating groups. Around it sit an
  immediate-mode widget set drawn to a renderer-free `DrawList`, and a capability channel. That channel is a single
  enum through which panels, keys and agents act as peers, and docking moves are on it too.
- **It has no registries.** Panels are 20 `u32` constants in a closed list, tools are a closed enum, and keys are
  hard-coded `match` arms in a 3,000-line input file. Nothing can be registered from outside. This is exactly the
  part moon glass must add.
- **It has one window and one viewport.** A float is a panel group drawn over the canvas inside the same window.
  Nothing pops out into a window of the system. Only one panel (the canvas) is drawn by the GPU present pass.
- Its 3D lives inside a 2D drawing document. A stage is a layer rendered on the CPU, or on wgpu and read back into a
  CPU buffer. Orbiting is an undoable document command, not view state. It is not a live, real-time viewport of the
  kind Unreal has.
- It has no browser path: `webgpu`/wasm was dropped (`argo-gpu/Cargo.toml:39`). It uses the same wgpu, 30.0, as
  carmack-canvas.
- Licence: MIT OR Apache-2.0 throughout (`Cargo.toml:21`).

## What came of the docking and widget sessions

The clone is shallow (it starts 2026-09-13), and the design notes live in a separate docs repository that is not in
this copy. So the sessions named in the brief are judged by what the code holds, and their content is
**(assumed)**:

- **Docking and widget redesign, and the docking audit**:
  - floats kept as a flat list beside the tree, not as tree nodes (`dock.rs:110-138`);
  - tab drag with four drop outcomes, chosen by an edge zone of 28%: join, split, float onto, undock (`argo-app/src/ui.rs:1233-1330`);
  - pixel-pinned side panels, so the centre absorbs every resize (`Sizing`, `dock.rs:31-46`);
  - collapse and restore of a panel's nearest split;
  - minimum widths measured from each panel's controls (`PANEL_MIN_WIDTHS`).
- **Navigation and layout restructuring, and the tabbed layout audit**:
  - a short top bar on purpose, with entries Studio · Widgets · Book · Export · Styles · Settings ("Deliberately three entries", `ui.rs:335`), where Widgets and Settings open a drawer;
  - a rail of workspaces on the left;
  - the Start tab taken out of the workspace (PR #1077, 2026-09-22);
  - `PANEL_HOMES`: a saved layout gets newer panels merged into a named home (`ui.rs:384`).
- **Widget overlay canvas viewport**: the tool strip docked inside the canvas slot so it follows the canvas (PR
  #1078). Overlays (grid, rulers, guides, selection handles, hover labels) are drawn over the slot, and floats sit
  over it.
- **Libraries widget for shared assets**: `argo-editor/src/library.rs` (1,613). A folder is the library, with no
  index to fall out of step. It has a Library panel and a Catalogue beside it.

"Widgets" in Argo means the menu of panels to reveal, not controls. moon glass uses the word for controls.

## The parts

| Part | Crates and files (lines) | What it does | Registry | Docking, tabs, pop-out, windows | Viewport in the dock | Depends on | Tests | Licence | Complete |
|---|---|---|---|---|---|---|---|---|---|
| Dock model | `argo-ui/src/dock.rs` 1,752 | Split tree and tab groups solved into rectangles; floats; serde | none; `PanelId = u32`, never interpreted | tabs, splits, floats inside the window; no OS pop-out | the canvas is a panel like any other (`CANVAS = 0`) | serde only | 34 in-file (move, split, float, re-dock, close, minimums) | MIT/Apache | high for one window |
| Widgets and theme | `argo-ui` 9,078 (`ui.rs` 4,745, `editing.rs` 960, `text.rs` 606, `draw.rs` 266, `images.rs` 433) | Immediate-mode widgets (button, field, multiline, slider, switch, colour picker, tab bar, menu, splitter, rows, tooltip); a `DrawList` with one primitive; glyph atlas; `Theme` with three text roles and a touch density; a 4 px spacing rhythm; a `FocusRegistry` whose keys come from application identity | `FocusRegistry` (focus only, rebuilt every frame) | tab bar and splitter widgets | none of its own; panels draw images by key | argo-core, cosmic-text 0.19, swash; no GPU (44 external crates per the first assessment) | 121 (`dock`, `ui`, `editing`, multilingual text, numeric type) | MIT/Apache | medium: no tables, lists with windows, charts or scrolling containers |
| Panels | `argo-panels` 58,942 (`panels.rs` 1,125, `overlays.rs` 2,586, `timeline.rs` 3,202, `views.rs` 2,869, `stage.rs` 2,899, `node_editor.rs` 1,233; tests 12,705 + 22,874) | ~20 editor panels drawn from a read-only `Frame` (67 fields), answering `Vec<Action>`; no panel mutates anything | none; panels are free functions called by the shell | shell-agnostic: the same panels under a desktop dock and a tablet chrome | canvas overlays (grid, rulers, handles) | argo-editor (the `Painting` document), argo-ui | 536 | MIT/Apache | high, but tied to `Painting` |
| Editor core (editor side) | `argo-editor`: `capability.rs` 1,838, `workspace.rs` 117, `studio.rs` 610, `settings.rs` 1,064, `tool.rs` 466, `library.rs` 1,613 | `Capability`, one channel for UI, keys and agents (~60 variants; document edits alone reach undo); panel names and the closed roster; layouts saved per workspace with a fallback; tool identity | closed enums and constants; `KNOWN_PANELS` rejects a layout naming an unknown panel | layout edits are capabilities: `RevealPanel`, `GroupPanel`, `SplitPanel`, `FloatPanel`, `HidePanel`, `ResetLayout`, `SaveWorkspace` | n/a | argo-ui (dock types), serde, dirs | 1,718 for the crate (mostly the document) | MIT/Apache | high |
| App shell | `argo-app` 91,799 (`app.rs` 4,611, `ui.rs` 3,478, `ui/chrome.rs` 2,301, `app/input.rs` 3,000, `app/viewport.rs` 1,903, `app/menus.rs` 2,532, `app/platform.rs` 474, `mac_menu.rs` 560, `wire/capability.rs` 4,083) | Builds each frame: bar, rail, drawer, dock, drop hints, status; routes keys; JSON wire of the capabilities (`{"do": …}`); macOS native menu | none; keys are `match` arms, the bar is a fixed list | one winit window (`platform.rs:87`); a tablet chrome compiled in behind `--tablet` | `ui.viewport = solved.rect_of(CANVAS)` (`chrome.rs:614`), scissored present pass with UI on top | winit 0.30, rfd, muda/objc2 (macOS), ureq, notify | 1,135 (`ui/tests.rs` 2,897 covers chrome) | MIT/Apache | high as one app; redraws only on change (`ControlFlow::Wait`/`WaitUntil`) |
| GPU | `argo-gpu` 6,170 (`render.rs` 1,111, `ui_render.rs` 351, `gpu_compose.rs` 1,294, `renderer_gpu.rs` 1,293, `display_colour.rs` 2,100) | Presents a CPU `Buffer` and the UI `DrawList` (one instanced pipeline, at most 16,384 prims); an experimental GPU compositor behind `ARGO_GPU_COMPOSE=1`; a GPU mesh delegate that reads back | delegate registered into argo-mesh's seam | n/a | draws the one canvas slot | wgpu 30 (Metal; Vulkan+GLES; DX12+Vulkan); no winit | 41 | MIT/Apache | experimental; declared partial (no toon, no IBL) |
| 3D | `argo-mesh` 24,678 (`raster.rs` 3,592, `renderer.rs` 1,122, `gltf.rs` 2,384, `edit.rs` 1,855, `raster/pbr.rs` 1,070, shadow, sky, lights) | CPU reference rasteriser, PBR-ish shading, shadows, sky; ray picking; blockout primitives; glTF/OBJ/STL/DXF; a render-delegate seam with declared capabilities and a total fallback | delegates by id (`register`, `resolve_for`) | n/a | a stage is a layer in the 2D document; orbit is `Command::OrbitStage` (undoable) | argo-core, argo-raster, dxf | 366 | MIT/Apache | medium-high for "3D in service of drawing" (`docs/3d-direction.md`); no gizmos, no instancing |
| Raster | `argo-raster` 13,211 (`diff.rs` 225, `tiles.rs` 1,673, `effects.rs` 1,656, `brush.rs` 2,733) | Pixel buffers, tiles, blends, brushes, effects; named tolerances for comparing a faster path with the CPU (`EXACT`, `F16`, `GPU` 5e-3) | none | n/a | n/a | argo-core, argo-media | 220 | MIT/Apache | high |

## Weighed against carmack-canvas, the tiers and the vehicle factory

- **carmack-canvas draws everything on wgpu**: WebGPU, WebGL2 or Canvas 2D in a browser, natively on the desktop.
  Argo's UI draws to a renderer-free `DrawList` too, but that is a second draw list beside carmack-canvas's
  (`crates/draw`), and Argo never ran in a browser. Under 0009 (proposed), moon glass's panels are HTML, and its
  core is plain TypeScript. So what is taken from Argo comes as a model ported to TypeScript. No Rust is reused for
  the chrome, and Argo's widget toolkit falls out entirely.
- **Tiers**: the dock model, the capability channel and the panel seam are pure data and logic. They are the same
  on full, reduced and flat, which is what 0008 wants: the layout never changes with the tier, only the look. Argo's
  `Theme` has no notion of effects (blur, glow, depth), so moon glass's tiers are new work. The nearest things Argo
  has are evaluation quality (`Quality::Draft/Interactive/Final`, `argo-core/src/time.rs:1018`) and the render
  delegate's declared capabilities.
- **Registries**: Argo has none. Its closed constants are the clearest picture of what moon glass must replace with
  registration by name. A string id becomes the persisted name of a panel, a tool or a view, instead of a `u32` that
  two branches once fought over (`workspace.rs:45-50`).
- **The vehicle factory** (menu bar, command bar, top-level tabs, docked panels of tables, figures and charts that
  pop out and close, a central 3D viewport). Argo argues against a menu bar of headings by design, and has no
  command bar, palette, data table or chart beyond a histogram. Its dock covers the docked panels, tabs, closing and
  floating. Popping out into an OS window is not there.

## "An Unreal-like viewport inside docked panels": what Argo has and what is missing

**Has:**
- the viewport is a dock panel: tabbed, moved, resized and solved like the rest, and its rectangle drives a
  scissored GPU present with the UI drawn over it;
- tools docked inside the viewport's edge, and overlays and floats over it;
- an orbit camera with a lens, lights, shadows, sky and PBR-ish shading;
- ray picking and dragging props on the floor plane;
- glTF in and out;
- a GPU delegate held to the CPU reference within a named tolerance;
- an event loop that draws nothing when nothing moves and wakes on a deadline for playback.

**Missing:**
- more than one viewport (one `CANVAS` slot);
- a live GPU viewport: the delegate reads back to a CPU buffer, and 3D is a layer of a drawing;
- the camera as view state rather than an undoable edit;
- fly and pan navigation;
- move, rotate and scale gizmos;
- an outliner of scene entities;
- a simulation clock and play-in-editor apart from the timeline;
- instancing for hundreds of cars and machines (the CPU blockout ceiling is 250,000 triangles, `three_d.rs:36`);
- popping panels out into windows, and multiple windows;
- a menu bar, a command bar and a palette;
- tables and charts;
- every registry;
- a browser build.

The viewport itself belongs to carmack-canvas. moon glass gives it chrome (a panel kind, overlays, the tool strip
slot) and a tier.

## Recommendation

### Take now as a contract (a model or interface ported, not a dependency)

1. **The dock model.** Port `argo-ui/src/dock.rs`'s model into moon glass:
   - a split tree with `Ratio`, `FirstPixels` and `SecondPixels` sizing;
   - tab groups, with floats as a flat list beside the tree;
   - `solve(area, minimums)`;
   - the moves: split beside, group with, float, dock a float, close, collapse and restore, and reveal;
   - the drop zones and the four `Drop` outcomes from `argo-app/src/ui.rs`;
   - `PANEL_HOMES` merging, so a saved layout gains new panels in a named home and an unknown panel is refused.

   Its 34 tests become moon glass's cases. Changes: string ids from the panel registry in place of `u32`, and a
   fifth outcome, *pop out*, so that a float can become a window of its own (native) or a browser window (web).
   It is pure, so under 0009 it holds HTML panels and carmack-canvas surfaces alike, without knowing which a panel
   is.
2. **Commands as values, one channel.** Take the `Capability` idea (`argo-editor/src/capability.rs`) as the shape of
   moon glass's command registry:
   - panels, keymaps, the command bar and agents are peers;
   - document edits alone reach undo;
   - layout moves are commands too, so an agent can "set up a workspace";
   - the wire form is flat (`{"do": "split_panel", …}`).

   The enum becomes a registry: name, arguments and handler, registered by recipes and agents.
3. **Panels as a pure function of a read-only view.** Take `Frame` → `Vec<Action>` (`argo-panels/src/panels.rs`) as
   the contract every registered panel and widget keeps. Two shells over the same panels, desktop dock and tablet
   chrome, are Argo's proof that the shell can change underneath them.
4. **Declared capabilities with a total, reported fallback.** Take `argo-mesh/src/renderer.rs`'s seam as the shape of
   tier selection:
   - each component declares what its *full* and *reduced* tiers need;
   - selection takes the highest tier whose needs carmack-canvas's report covers;
   - *flat* always resolves;
   - every fallback carries a reason that can be listed;
   - a failure mid-way is sticky.
5. **Control identity, and tokens with a density.** Take `FocusRegistry`'s keys (`scope`, `object`, and a role
   hashed from the control's programmatic name, never its label or order). The browser holds focus under 0009, so
   these become stable names: what keymaps, macros, agents and checks use to address a control. Take the three-role
   type scale and `Theme::touch()` as one token set with a density switch.

Each item is a few hundred lines of moon glass's TypeScript written fresh, with Argo's cases carried as tests and a
note of where each came from. None needs a download.

### Take later as a library

- **`argo-mesh`'s glTF, picking and blockout pieces**, for the vehicle factory's assets and selection in the viewport,
  copied into carmack-canvas without history. They are on serde_json alone, as `engine.md` §2.2 already plans for
  glTF. Its CPU rasteriser stays a reference for goldens, not the viewport.
- **`argo-gpu/src/display_colour.rs`** (2,100), monitor profiles and the surface's coding, once a native window
  shows colour that matters.

### Leave

- **`argo-ui`'s widgets, `DrawList` and text editing.** Under 0009, panels are HTML, and a native-only recipe
  (Dear ImGui) brings its own toolkit and does not use moon glass's panels. If 0009 is not accepted, this becomes
  the one library worth reconsidering: its multiline editing (960 lines) and cosmic-text shaping are the costly
  parts, and `argo-gpu/src/ui_render.rs` (351) shows how to draw its list on wgpu.
- **`argo-app`**, the shell: one winit window, a hard-coded keymap, a bar that argues against a menu bar, the
  macOS menu, the agent socket, the connector fetch, and collaboration.
- **`argo-panels`' panels**: bound to the `Painting` document. The timeline and the node editor are worth reading as
  designs, not taking.
- **The closed roster and the tool enum** (`workspace.rs`, `tool.rs`): the opposite of a registry.
- **Studio and workspace on disk** (`studio.rs`): its words collide with Mythwright's workspaces.
- **The GPU compositor and the read-back mesh delegate**: experimental, specific to a painting document, and not a
  live viewport.
- **`argo-raster`**: paint, not editor chrome. Its named tolerances are already carmack-canvas's (`compare.rs`).
