# Architectural decisions

The ledger of the decisions that shape ArgoFab (called carmack-factory until 2026-12-11; entries before 0011 say that name): each with the reasons it was made, the alternatives that
lost and what it costs. It is kept the way Mythwright keeps its own (`docs/decisions/` of the application), so that
when a part of the design is questioned again, the conversation already had is read first, and a change of mind is
made in the open.

The spec is the factory page @-topics-1272 (*carmack-factory: an editor factory*, in the Research and Development
project). This ledger records the choices settled there, one per file, each dated and never rewritten.

## Reading it

- Read the entries that touch an area before you propose new structure there.
- An **accepted** decision holds. A proposal that goes against one says so, names the entry, and argues for a new
  entry that supersedes it. A change that quietly undoes an accepted decision is a fault even when every check
  passes.
- A **proposed** decision is still being designed or reviewed. Nothing may rely on it yet.
- A **superseded** decision no longer holds. It stays, so the reasons it lost are still on record, and it links to
  the entry that replaced it.

## Adding one

1. Copy [template.md](template.md) to `NNNN-short-name.md`, with the next unused number, four digits, and a name of
   lowercase letters, digits and dashes.
2. Fill in every section. Keep it short. Write the reasons as they were given, and cite where (the owner's word with
   its date, the spec, a commit). A reason found later belongs in a new entry.
3. Add a row for it to the index below with the same status and date.

The questions still open on the spec (the first recipe, what a recipe is, which Mythwright doors the package uses,
how far the designer reaches) become entries as they are answered.

## Superseding one

A decision is never rewritten to say something it did not say, and its file is never deleted.

1. Write the new decision as a new entry. Say in its Context which entry it replaces and why.
2. In the old entry, change only the Status, to `superseded by [NNNN](NNNN-short-name.md)`.
3. Change the old entry's status in the index too.

## The format

Each entry has these sections, in this order: Status (`accepted`, `proposed`, or `superseded by
[NNNN](NNNN-short-name.md)`), Date (`YYYY-MM-DD`), Context, Decision, Reasons, Alternatives considered,
Consequences, Where it lives. `./check` (its `ledger` gate) holds every entry to them, a superseded entry to an entry
that exists, and this index to every entry with its status and date.

## Index

| Number | Title | Status | Date |
|---|---|---|---|
| [0001](0001-its-own-repository-usable-alone.md) | Its own repository, usable with no factory at all | superseded by [0019](0019-from-approval-on-the-build-is-made-with-mythwright.md) | 2026-12-11 |
| [0002](0002-a-local-mythwright-package-never-shipped.md) | A local Mythwright package, never shipped with Mythwright | accepted | 2026-12-11 |
| [0003](0003-the-interview-is-led-by-the-persons-own-agent.md) | The interview is led by the person's own agent, by its own judgment, with no table of verdicts | accepted | 2026-12-11 |
| [0004](0004-templates-are-starting-points.md) | Starting templates are starting points | accepted | 2026-12-11 |
| [0005](0005-web-desktop-or-both-is-the-persons-choice.md) | Web, desktop or both is the person's choice | accepted | 2026-12-11 |
| [0006](0006-fallbacks-come-with-every-choice.md) | Fallbacks come with every choice, set up and tested | accepted | 2026-12-11 |
| [0007](0007-the-feel-is-held-to-figures.md) | The feel is held to figures, not taste alone | accepted | 2026-12-11 |
| [0008](0008-moon-glass-degrades-the-look-carmack-canvas-the-technology.md) | moon glass degrades the look on purpose; carmack-canvas falls back between technologies | accepted | 2026-12-11 |
| [0009](0009-panels-are-html-viewports-are-canvas.md) | Panels are HTML; viewports are canvas | accepted | 2026-12-11 |
| [0010](0010-moon-glass-lives-in-its-own-repository.md) | moon glass lives in a repository of its own | accepted | 2026-12-11 |
| [0011](0011-renamed-argofab-the-name-written-once.md) | Renamed ArgoFab, and the name written once | accepted | 2026-12-11 |
| [0012](0012-the-factory-project-is-argofab.md) | The factory project is argofab | accepted | 2026-12-11 |
| [0013](0013-the-persons-agent-connects-through-a-command-line.md) | The person's own agent connects through a small command line, as an external agent joins Mythwright | superseded by [0022](0022-a-few-lines-pasted-everything-through-the-command-line.md) | 2026-12-11 |
| [0014](0014-interview-sessions-are-plain-files.md) | Interview sessions are plain files, the transcript the one read back | superseded by [0030](0030-a-factory-from-the-first-message.md) | 2026-12-11 |
| [0015](0015-prototypes-beside-the-spec-in-a-sandbox.md) | A clickable prototype beside the spec, run with no origin and no network | accepted | 2026-12-11 |
| [0016](0016-every-app-has-keys-for-every-command.md) | Every application ArgoFab ships has a key for every command, and the standard navigation set | accepted | 2026-12-11 |
| [0017](0017-the-steps-are-a-table-the-person-edits.md) | The interview's steps are a table the person edits, kept as a file shaped like a Mythwright table | superseded by [0018](0018-objectives-proposed-by-the-agent-after-the-first-answer.md) | 2026-12-11 |
| [0018](0018-objectives-proposed-by-the-agent-after-the-first-answer.md) | Objectives, proposed by the agent after the first answer, in place of fixed steps | accepted | 2026-12-11 |
| [0019](0019-from-approval-on-the-build-is-made-with-mythwright.md) | From the approved spec on, the build is made with Mythwright, and the plan is its board | superseded by [0020](0020-the-plan-is-drafted-with-the-spec-on-the-real-board.md) | 2026-12-12 |
| [0020](0020-the-plan-is-drafted-with-the-spec-on-the-real-board.md) | The plan is drafted with the spec, on the real board, and approved with it | superseded by [0030](0030-a-factory-from-the-first-message.md) | 2026-12-12 |
| [0021](0021-mythwright-through-its-http-api.md) | ArgoFab talks to Mythwright through its HTTP API and its event stream | accepted | 2026-12-12 |
| [0022](0022-a-few-lines-pasted-everything-through-the-command-line.md) | The person pastes a few lines; everything else the agent is told comes through the command line | superseded by [0023](0023-the-agent-keeps-listening-between-messages.md) | 2026-12-12 |
| [0023](0023-the-agent-keeps-listening-between-messages.md) | The agent keeps listening between messages, and the panel says when it does not | superseded by [0031](0031-the-agents-door-is-the-factorys.md) | 2026-12-12 |
| [0024](0024-answers-change-and-the-interview-is-slides.md) | Any answer may be changed, the agent reconsiders what follows, and the interview is slides | accepted | 2026-12-12 |
| [0025](0025-what-the-person-picks-is-in-scope.md) | What the person picks is in scope; the plan breaks it down | accepted | 2026-12-12 |
| [0026](0026-questions-show-rather-than-describe.md) | Questions show rather than describe, with a rough prototype from early on | superseded by [0038](0038-no-prototype-before-the-spec.md) | 2026-12-12 |
| [0027](0027-a-prototype-starts-from-a-template.md) | A prototype starts from an editor template, and the layout the person leaves is an answer | superseded by [0028](0028-the-prototype-fitted-to-the-first-version.md) | 2026-12-12 |
| [0028](0028-the-prototype-fitted-to-the-first-version.md) | The prototype is fitted to the first version, and the person hears nothing of the tools behind it | superseded by [0038](0038-no-prototype-before-the-spec.md) | 2026-12-13 |
| [0029](0029-every-interview-ends-with-the-fleet.md) | Every interview ends with the agent fleet, the plan, the workspace's setup and the start | accepted | 2026-12-13 |
| [0030](0030-a-factory-from-the-first-message.md) | A factory from the first message: the interview is the project's channel | accepted | 2026-12-13 |
| [0031](0031-the-agents-door-is-the-factorys.md) | In a channel's interview the agent's door is the factory's | superseded by [0032](0032-the-spec-prototype-objectives-and-pins-are-the-projects.md) | 2026-12-13 |
| [0032](0032-the-spec-prototype-objectives-and-pins-are-the-projects.md) | The spec, the prototype, the objectives and the pins are the project's | accepted | 2026-12-13 |
| [0033](0033-the-look-is-a-file-taken-up-live.md) | The look and the profile are files of the data folder, taken up live | accepted | 2026-12-13 |
| [0034](0034-three-ways-to-bring-an-agent-in.md) | Three ways to bring an agent in, Run one for me first | accepted | 2026-12-13 |
| [0035](0035-a-key-of-its-own.md) | A key of its own, granted once, never the person's sign-in | accepted | 2026-12-13 |
| [0036](0036-the-panel-signs-a-browser-in.md) | The panel signs a browser in, as `mw open` does | accepted | 2026-12-13 |
| [0037](0037-the-person-hears-project-not-factory.md) | The person hears project, never factory | accepted | 2026-12-13 |
| [0038](0038-no-prototype-before-the-spec.md) | No prototype before the spec; the template is still chosen early | accepted | 2026-12-14 |
| [0039](0039-an-experiment-the-interview-laid-out-by-the-golden-ratio.md) | An experiment: the interview laid out by the golden ratio | proposed | 2026-12-14 |
| [0040](0040-a-preview-says-its-palette-and-the-person-sets-it.md) | A preview says its palette, and the colours the person sets are an answer | accepted | 2026-12-14 |
| [0041](0041-a-process-is-a-blueprint-small-ones-composed.md) | A process is a Mythwright blueprint, small ones composed | accepted | 2026-12-13 |
| [0042](0042-the-views-pill-is-the-windows.md) | The views' pill is the window's, at its middle in every view | accepted | 2026-12-14 |
| [0043](0043-run-a-prototype-as-an-application-of-its-own.md) | Run a prototype as an application of its own, shown from the panel at an address of its own | accepted | 2026-12-15 |
| [0044](0044-a-mythwright-of-its-own-inside-it.md) | A Mythwright of its own inside it, which needs no key of the person's | accepted | 2026-12-15 |
| [0045](0045-one-composer-under-every-slide.md) | One composer under every slide, and what was said shown as words | accepted | 2026-12-15 |
| [0046](0046-what-a-prototype-may-do-besides-run.md) | What a prototype may do besides run: keep its work, save a file, run its own engine, be a window | accepted | 2026-12-15 |
| [0047](0047-what-runs-is-always-framed-by-a-page-of-ours.md) | What runs is always framed by a page of ours | accepted | 2026-12-15 |
| [0048](0048-the-engine-a-release-carries-and-the-version-it-was-tested-with.md) | The engine a release carries, and the Mythwright version it was tested with | accepted | 2026-12-16 |
| [0049](0049-the-plan-in-layers-the-root-agent-and-developer-tools.md) | The plan in layers, the root agent to talk to, and the rest behind Developer tools | accepted | 2026-12-16 |
| [0050](0050-the-package-one-folder-that-carries-what-it-runs.md) | The package: one folder that carries what it runs, its engine from a Mythwright release | accepted | 2026-12-16 |
| [0051](0051-background-work-read-of-mythwright-and-pressed-there.md) | Background work is read of Mythwright and pressed there, and the panel's key may do so | proposed | 2026-12-18 |
| [0052](0052-build-sets-the-whole-plan-going-and-waits-for-the-person.md) | Build sets the whole plan going, and waits for the person at each checkpoint and milestone | accepted | 2026-12-18 |
| [0053](0053-an-agent-waits-in-its-own-turn-again-and-again.md) | An agent of the person's own waits in its own turn, again and again; in the background only where that wakes it | proposed | 2026-12-21 |
