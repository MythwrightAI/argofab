# 0013: The person's own agent connects through a small command line, as an external agent joins Mythwright

## Status

superseded by [0022](0022-a-few-lines-pasted-everything-through-the-command-line.md)

## Date

2026-12-11

## Context

0003 settled that the interview is led by the person's own coding agent, by its own judgment. How that agent reaches
ArgoFab was open. The owner, 2026-12-11: "lets start working on the actual wizard for building these applications.
Assume its a similar model to mythwright in terms of agents used, for now just have users setup their own connection
via some agent instruction. and then I just want to see a desktop panel thats mostly blank and lets do a multistep
workflow where you record answers and ask questions and vice versa and by the end just provide a spec for me of what
the desktop application will entail. ... don't start building it yet this time, I just want to see the first half,
the back and forth with the agent in the editor creator."

Mythwright lets an agent it does not start join as an external agent: `mw agent invite` prints an invitation once,
`mw agent join` trades it for a credential kept in the user's settings, and the agent works with `mw --as <name>`,
the factory's own command line (`docs/own-agent.md`, section 3, of the application).

## Decision

- ArgoFab runs no agent. The person pastes instructions (`AGENT-INSTRUCTIONS.md`, shown in the panel with its blanks
  filled) to whatever coding agent they use, and it works the interview through ArgoFab's command line, `./argofab`:
  `connect`, `session`, `ask`, `wait`, `note`, `say`, `step`, `spec write`, `leave`, `help`.
- The panel shows an invitation once, inside the instructions: single use, an hour, and any earlier one stops working
  when a new one is made. `connect` reads it on standard input and trades it for a credential, which is kept in the
  person's settings (`~/.config/argofab/agent-<host>-<port>.token`, readable by them alone) and never printed. The
  server keeps only hashes of both. A new agent joining lets the one before go; `Disconnect` in the panel and
  `leave` withdraw the credential.
- `wait` blocks for what the person says next and gives up after 110 seconds by default (at most 280), saying so, so
  an agent's tool that times commands out is never left hanging; the agent runs it again.
- Every command prints plain sentences that end with what to do next, and every refusal is a sentence that says why.

## Reasons

- The owner's word, quoted above: the same model as Mythwright's agents, a connection the person sets up through an
  agent instruction.
- A command line is what every coding agent already uses, in a terminal or a desktop app, with no tool descriptions
  in every prompt and nothing to install; a person can run what the agent ran and see exactly what it saw (the same
  reasons Mythwright gives for preferring `mw` to MCP).
- An invitation once and a credential in a file is Mythwright's external-agent model, which the owner already knows:
  the secret pasted into a chat is worth nothing once used.

## Alternatives considered

- **ArgoFab starts the agent's program itself**, as Mythwright's packages do. Needs a package per agent program and
  a wall around it; the owner asked for the person to set up their own connection.
- **An MCP server.** Only needed by an app that cannot run commands; it can be added later as Mythwright added
  `mw mcp`, over the same API.
- **No credential: anything on the machine may act as the agent.** The panel's state would be anyone's to write.
- **`wait` that blocks until the person answers, however long.** An agent's command tool commonly stops a command
  after two minutes, leaving the agent unsure what happened.

## Consequences

- The panel's own routes answer anyone who can reach 127.0.0.1 on this machine as the person, as a page they opened
  would; they are kept from other web pages (a request must name the server as its host, and the person's routes
  take JSON alone, which a page of another origin cannot send without asking first). Signing the person in, as
  Mythwright does, is for when the panel is reached from elsewhere.
- One agent at a time. Several agents in one interview (a second opinion) would need a name per credential.
- Only a command line on the same machine as the server, or one that reaches it, can connect. A remote agent is the
  relay's kind of problem, which is Mythwright's paid service, not this repository's.

## Where it lives

- `AGENT-INSTRUCTIONS.md`; `cli/` (`parse.ts`, `print.ts`, `main.ts`) and `./argofab`; `server/auth.ts` (the
  invitation and the credential), `server/serve.ts` (the agent's routes under `/api/agent/`); the checks in
  `test/store.test.ts`, `test/loop.test.ts` and `test/browser.mjs`, which drive the real command line with the
  stand-in agent `test/standin.mjs`.
