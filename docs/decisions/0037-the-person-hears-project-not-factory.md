# 0037: The person hears project, never factory

## Status

accepted

## Date

2026-12-13

## Context

The panel, its server and its command line said "factory" to the person in about two dozen sentences: the connect
screen, the ways to bring an agent in, Help and settings, the plan, the team's refusals and the server's sentences
about Mythwright. The owner, 2026-12-13, through the coordinator: "i don't want to call it factory in the app because
it feels like a buzz term so in this case project just means factory--for the user's understanding of it." Mythwright's
own client keeps its own words; the rule is ArgoFab's.

## Decision

- Nothing ArgoFab says to the person names a factory. Where the sentence means what the person thinks of as theirs,
  it says **project**; where it means the program the project runs on, it names **Mythwright**.
- Code, comments and documents for developers keep the word, as do identifiers a person may type or read in a file:
  the setting `factory_url`, the flag `grant --factory`, the route `/api/factory` and the instructions page's
  `{{factory}}` blank.
- The `words` gate of `./check` fails on the word in a string or in the panel's text, in `ui/`, `shared/`, `server/`
  and `cli/`.

## Reasons

The owner's word, above: a buzz word between the person and what they are making, where project already says it.

## Alternatives considered

- **Reword only the panel's own text.** The server's sentences and the lines the person copies reach them too.
- **Rename the identifiers as well.** A setting and a flag already written in people's files and notes would stop
  working, for a word they read only where they set it.

## Consequences

A new sentence that says factory fails the gate, naming the file and line. `AGENT-INSTRUCTIONS.md`, which the person
may read under the lines they copy, is held to it by hand; `INTERVIEWER.md`, a page of the project in Mythwright, keeps
Mythwright's words, as its client does.

## Where it lives

`check` (`words`), the sentences in `ui/`, `shared/`, `server/` and `cli/`, and their checks in `test/`.
