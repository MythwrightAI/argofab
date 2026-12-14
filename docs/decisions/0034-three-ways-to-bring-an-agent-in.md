# 0034: Three ways to bring an agent in, Run one for me first

## Status

accepted

## Date

2026-12-13

## Context

The owner asked, 2026-12-13, for a way to add an agent without pasting instructions. It was decided on 2026-12-12 (the
spec's question 6, and 0030 to 0032 since): the factory starts the agent. 0032 holds 0031's two ways in a channel's
interview, the factory starting a program it finds or the person's own agent invited, but only on the Connect screen
after what is wanted was sent. On the front screen, Enter with no agent opened ArgoFab's own lines, which in a channel's
interview are not the door at all, so the front screen there could not begin. The coordinator, for the owner, named a
third way: Mythwright's one MCP tool (`mw mcp`), for an app that cannot run a command. Amended the same day on the
owner's word ("for now, just use the copy instructions / or offer an mcp server link if one is running"): with `files`
the two ways that cannot work there are not shown at all, where they first said why not in a line each; and the
third way's heading is "From an app over MCP" (the owner's wording), where it was "From an app with no terminal".

## Decision

- The ways to bring an agent in are three, in this order wherever they are offered (Connect agent's popover under the
  front screen's field, and Connect your agent):
  - **Run one for me**: the agent programs Mythwright has a package for and finds on this machine's path
    (`/api/packages`, `available`; a lookup by name, nothing scanned or run to check), read through `/api/programs`.
    Pressing one adds a slot of the interview's project on it, started by the factory behind its wall, a turn a message.
  - **Use your own agent**: the lines pasted to it.
  - **From an app over MCP**: the same invitation joined once from a terminal of the person's own (`mw agent
    join`), Mythwright's one MCP tool as that agent (`mw mcp --as <name> --url <factory>`), and the first words to say
    to the app. Offered only for apps that cannot run a command; coding agents use the command line.
- Run one for me and the app's way need the factory at the interview (0030's `channel`). With `files` neither is shown:
  the popover is the lines alone (Copy, Everything it is told, the lines), with no headings. The app's way is offered
  only where an MCP route can reach the interview, which with `files` there is none (ArgoFab keeps no MCP server).
- In a channel's interview, Enter on the front screen with words sends them: the project is made and its first message
  held (0031), and Connect your agent offers the three ways. Enter with nothing written opens the popover. A program
  chosen there is started as the words are sent, and the words are its first turn.

## Reasons

- Nothing to paste is the shortest way for a person who has an agent program installed (the owner's ask).
- The factory already knows how to start, wall and follow a program it has a package for; ArgoFab runs none itself.
- An app with no terminal cannot run `mw`, but Mythwright offers it the command line as one MCP tool, so it is one
  more door to the same agent, not a credential of ArgoFab's.

## Alternatives considered

- **Run one for me with `files`.** The factory would start an agent that then talks to ArgoFab's own door, with a
  credential ArgoFab made for it: a second sign-in beside the factory's, which 0031 left behind.
- **The app's way as an MCP server of ArgoFab's own.** A second protocol to keep, where Mythwright's already carries
  every command the interview uses.
- **Starting the chosen program before anything is written.** The project is named from what is wanted, and nothing is
  said in the person's name that they did not write (0031).

## Consequences

- The owner's panel on 7794 holds interviews in `files`, where only the lines work, until its settings say `channel`.
- An app joined through `mw mcp` waits with `agent connect --wait 110` through the tool, again after each reply: a
  timed wait opens a stream, so the factory has it connected and the held first message is said to it, where
  `--waiting` opens none and would leave the brief held. Played against a scratch factory on 2026-12-13.

## Where it lives

`ui/lines.tsx` (the popover), `ui/front.tsx` (Enter, the chosen program), `ui/connect.tsx` (`FromAnApp`),
`server/serve.ts` (`/api/programs`), `server/channelled.ts` (`appWay`, `invite`, `start`); checked by
`test/channel.test.ts`, `test/loop.test.ts` and `test/browser-run.mjs`.
