// What the agent's command line was asked, read from its arguments: pure, so every way of asking is tested without
// running it. Everything that is not a flag is the command's words, joined with spaces, so an agent that forgets to
// quote a sentence is still understood.

export type Kind = 'string' | 'boolean';

export interface Command {
  /** Flags it takes, beside `--url` and `--help`, which every command takes. */
  flags: Record<string, Kind>;
  /** Whether it needs words after it (a question, a note, a step's name). */
  words: 'none' | 'needed' | 'optional';
  /** One line for the list of commands. */
  line: string;
  /** How it is asked, and what it does, in full. */
  usage: string;
}

export const COMMANDS: Record<string, Command> = {
  connect: {
    flags: { name: 'string', model: 'string', models: 'string' },
    words: 'none',
    line: 'connect with the invitation the panel shows, handed on standard input',
    usage: `connect [--name "<what you are called>"] [--model "<the model you run on>"] [--models "a|b"] [--url <address>]   (the invitation on standard input)

Joins the panel as the person's agent. The invitation works once, within an hour; the credential it is traded for
is kept in a file only the person can read, and never printed. Run it again with a new invitation to connect again.`,
  },
  model: {
    flags: { offers: 'string' },
    words: 'needed',
    line: 'model "<the model you run on>" [--offers "a|b"]: say it, and the models you offer; the panel shows it beside your name',
    usage: `model "<the model you run on>" [--offers "<a model>|<another>"]

Says the model you run on, as you name it yourself (its id or its display name), shown beside your name over the
person's Send; --offers, the models your program offers as it lists them, which the person may choose from there.
When they choose one, wait says so: switch to it if you can, then say it here. Saying it answers their ask. Say only
what you know; never guess.`,
  },
  instructions: {
    flags: {},
    words: 'none',
    line: 'everything you are told about the interview, again: connect prints it first',
    usage: 'instructions\n\nPrints the instructions in full, with their version at the top: what the interview is, every command, and how to behave. The panel shows the person the same text.',
  },
  session: { flags: {}, words: 'none', line: 'which session is open, where it stands, and what to do next', usage: 'session\n\nSays the open session: its step, the question open, the notes, the spec, and what the person said last.' },
  ask: {
    flags: { options: 'string', why: 'string', multi: 'boolean', alone: 'string', services: 'string', wait: 'boolean', timeout: 'string', show: 'string' },
    words: 'needed',
    line: 'ask the person a question, with choices and room for their own answer',
    usage: `ask "<question>" [--options "a|b|c"] [--why "<why it matters>"] [--multi [--alone "<choice>"]] [--show <file>|prototype[#anchor]] [--wait [--timeout <seconds>]]

Shows a question in the panel, one at a time: choices split at |, and a free answer always. Many choices stand under
headings, each before its own: --options "None|group: Colour|Red|Green|group: Size|Small|Large". --multi lets several
choices be taken: say it wherever any two could both be wanted. --alone names a choice that leaves the others out
("Keep both as they are"), several split at |. --why says in a line why it matters. --show draws something beside the choices: an .html page (a
small simulation), an .svg or a picture, or the prototype (prototype#timeline opens it at that anchor). A choice may
show its own while it is pointed at or chosen: "Ripple::ripple.html|Free tracks::free.html". --wait waits for the
answer as wait does.

--services <file.json> asks about the services the person named, a card each: [ { "name": "Notion", "line": "Notes beside
each lesson", "does": [two to four things it could do here], "needs": "an integration key", "leaves": "the notes you
send", "icon": "notion.svg" } ]. One that cannot be connected or that you do not know says its "trouble" in place of does;
a name that could be two things says "which". The icon is a picture file of yours, left out where you have none.`,
  },
  reword: {
    flags: { options: 'string', why: 'string', show: 'string', multi: 'boolean', alone: 'string' },
    words: 'needed',
    line: 'reword q1 "<question>": say the open question better, in place',
    usage: `reword <id> "<question>" [--options "a|b|c"] [--why "<why it matters>"] [--multi] [--alone "<choice>"] [--show <file>|prototype[#anchor]]

Rewords the open question in place: it keeps its number, and whatever the person has half written in its answer.
--options and --why replace those too (--why "" takes the line under the question away); left out, they stay.
--show adds what it shows beside its choices (a file, or prototype#anchor), and a choice its own after :: as ask
takes them: the way to show the person what they ask to see.`,
  },
  title: {
    flags: {},
    words: 'needed',
    line: 'title "Video editor": name the project in one to three words',
    usage: `title "<one to three words>"

Names the project, as the panel's left column shows it: what is being made, in title case, with no "I want", no
typing carried over from the first message and no punctuation. Set it right after reading the first message; change
it if a changed first message changes what is being made. A name the person gave stands: yours is refused then.`,
  },
  reask: {
    flags: { why: 'string', question: 'string', options: 'string', show: 'string' },
    words: 'needed',
    line: 'reask q3 --why "<why>": ask an answer again that no longer fits',
    usage: `reask <question id> --why "<why it no longer fits>" [--question "<reworded>"] [--options "a|b|c"] [--show …]

After the person changed an earlier answer, an answer given after it may no longer fit. Ask it again: its answer is
kept, struck through with your reason, and the question comes up again (reworded where --question or --options say)
once no other is open, in the order the questions were first asked. An answer that still fits needs nothing.`,
  },
  drop: {
    flags: { why: 'string' },
    words: 'needed',
    line: 'drop q4 --why "<why>": take back the open question, unanswered',
    usage: `drop <question id> --why "<why it is no longer asked>"

Takes back the open question (or one waiting to be asked again) when a changed answer makes it moot: it is asked no
more, and the panel shows it as dropped with your reason. Reword it instead (reword) where it still matters.`,
  },
  take: {
    flags: { chose: 'string' },
    words: 'needed',
    line: 'take q4 [--chose "Yes"]: take what the person wrote under the open question as its answer',
    usage: `take <question id> [--chose "a|b"]

What the person types under a question with no choice pressed comes to you as words ("The person wrote to you
under q4"), never as its answer: judge them first. Where they answer it, take them as its answer: the question is
answered with their words, and the choices they name where --chose says (one, or several where it takes several).
A request, a question or a change of direction is no answer: do what it asks, and ask again (reword) or go on.`,
  },
  wait: {
    flags: { timeout: 'string', forever: 'boolean' },
    words: 'none',
    line: 'wait until the person answers or writes, and print it',
    usage: `wait [--timeout <seconds> | --forever]

Blocks until the person answers a question, writes to you, approves the spec or asks for changes, and prints what
they said. Gives up after 110 seconds unless --timeout says (at most 280), saying nothing came: run it again, and
again, without ending your turn, so a message reaches you after any pause. --forever never gives up: it ends only when
the person says something. Run it so, in the background, only where your program wakes you when a background command
ends; one that does not would answer once and never hear the person again.`,
  },
  note: {
    flags: { step: 'string', replaces: 'string' },
    words: 'needed',
    line: 'record what was understood, shown under "What we know so far"',
    usage: `note "<what was understood>" [--step <step>] [--replaces <note id>]

Records an answer or finding into the brief, under the step the interview is at (or --step). --replaces n3 puts it
in place of note n3, where the person changed their mind.`,
  },
  say: {
    flags: {},
    words: 'needed',
    line: 'say something to the person: an answer to their question, a recommendation, a push back',
    usage: 'say "<words>"\n\nShows a message from you in the panel, and prints its id (m1, m2, …). Use it only to answer the person, to recommend, or to push back.',
  },
  unsay: {
    flags: {},
    words: 'needed',
    line: 'unsay <id>: take one of your messages back out of the panel',
    usage: 'unsay <id>\n\nTakes the message with that id (say printed it) out of what the panel shows. The transcript keeps it, marked as taken back.',
  },
  files: {
    flags: {},
    words: 'none',
    line: 'the files the person attached (mockups, references, documents), with where each is on disk',
    usage: 'files\n\nLists every file the person attached in the session, with what it came with and its path. Read them from disk.',
  },
  objectives: {
    flags: {},
    words: 'optional',
    line: 'objectives: list them; objectives set < lines: propose or revise them ("name | what to learn or do"); objectives clear',
    usage: `objectives
objectives set < objectives.txt
objectives clear

Without a word, lists the interview's objectives in their order, each with what to learn or do there and whether it
is done, current or to do. With set, proposes them (right after the person's first answer) or revises them: one a
line on standard input, "name | what to learn or do". Each revision is shown to the person with what changed; they
may add, rename, reorder and remove objectives too, and wait tells you when they do. With clear, takes them all away
(the panel then shows no bar), as when they were proposed too soon.`,
  },
  extensions: {
    flags: {},
    words: 'optional',
    line: 'extensions: the spec section for those chosen; extensions set < lines: record them ("name | what it does | what they supply")',
    usage: `extensions
extensions set < extensions.txt

With set, records the extensions the person chose at the Extensions objective, one a line on standard input:
"name | what it does in the app | what the person must supply to connect it". Each becomes an entry of the brief
and a card for the building agent. Without a word, prints the spec's Extensions section for them, to put in the spec.`,
  },
  doing: {
    flags: {},
    words: 'optional',
    line: 'doing < lines: what you are doing now, as a short list the person follows; doing clear takes it away',
    usage: `doing < list.txt
doing clear

Shows the person what you are doing, the whole list each time, a line each on standard input: "done | Read your answer",
"doing | Choosing the stack", "waiting | Drawing the choices". Plain words, at most 12 lines. Say it where what you do
next takes several steps or more than about half a minute, and again as a line is begun or done; never for a short
answer. The next question or the spec ends it.`,
  },
  step: {
    flags: {},
    words: 'needed',
    line: 'move to an objective: the one the panel shows as current',
    usage: "step <name>\n\nMakes an objective the current one, by its name or id (argofab objectives lists them).",
  },
  spec: {
    flags: { figures: 'string' },
    words: 'needed',
    line: 'spec draft < part.md: show sections of the spec as they are written; spec write < spec.md: show it whole, for the person to approve or change',
    usage: `spec write [--figures <folder>] < spec.md
spec draft [--figures <folder>] < part.md

Shows the spec in the panel, with Approve; each write is a new version. A picture on a line of
its own, ![caption](develop.png), is a figure: --figures names the folder its files are in (where the command runs,
if left out); PNG, JPEG, WebP or SVG. Each is kept with this version and drawn in the spec with its caption. Says
which figures are missing (the spec still shows, with a gap marked) and which sections have no heading.

With draft, before the first spec: one or more of its sections, each with its "## " heading, shown to the person at once
to read while the rest is written; a section sent again takes its own place. It is never approved: write it whole after.`,
  },
  prototype: {
    flags: { options: 'string', title: 'string', accent: 'string', layout: 'string', out: 'string' },
    words: 'needed',
    line: 'prototype from <template>: start the prototype from an editor template; prototype write <file.html>: show your own; prototype try < list: what can be done in it, and what is only shown',
    usage: `prototype from <template> [--options '<json>'|options.json] [--title "…"] [--accent "#ff6b4a"] [--layout layout.json] [--out prototype.html]
prototype write <file.html>      (or: prototype write < file.html)
prototype try < list.txt

from writes the prototype from one of moon glass's editor templates (templates lists them) in under a second: a
playable editor of that kind, its panels docked, every command keyed. Change it with --options (the template's own,
as templates says them), not by editing its HTML. The layout the person last left it in is kept unless --layout
says another. The person may drag, dock, hide and resize its panels: each change reaches your wait, in words and as
the layout's JSON. The colours the person sets beside a question are kept too, and reach your wait the same way.
--out keeps the file too: where options cannot say what the spec does, edit it (add what is missing beside the
template's own) and show it with prototype write.

write shows a prototype you made: one self-contained HTML file, its styles and scripts inside it, nothing fetched.
Only for a kind no template covers. Keep its colours as CSS variables on :root and say them in its head, as
<meta name="palette" content="background: --bg; text: --text; accent: --accent">, so the person can set them.

try says what can be done in the latest version, once you have done each yourself, a line each on standard input:
"works | Run a kernel and see its threads light up | #run", what can be done and where it is in the page (a selector, or
several with >> between them, each pressed but the last, which is shown), or "shown | Read the card's counters | a page
cannot read them", what is only shown and why. The person sees the list beside the prototype, a press on a line going
there. The spec's must-haves it leaves out are said to be missing. The panel also presses every control of a copy of each
version, and tells you of those that do nothing.

Either way the panel runs it in a sandbox that blocks the network and everything outside the file. Each is a new
version; the person approves the spec and the prototype together, or asks for changes to either.`,
  },
  templates: {
    flags: { find: 'string' },
    words: 'none',
    line: 'the editor templates a prototype starts from; --find "<what the person described>" the best first',
    usage: `templates [--find "an NLE for trailers"]

Lists moon glass's editor templates, each with its panels and its options at their defaults, or with --find those
that fit a description, the best first. Start the prototype from one: prototype from <template>.`,
  },
  simulation: {
    flags: {},
    words: 'needed',
    line: 'simulation <file.json>: a played simulation of the prototype\'s version shown, steps through it as the person would use it',
    usage: `simulation <file.json>      (or: simulation < file.json)

Keeps a simulation of the prototype's latest version: moon glass's tour as JSON, { "steps": [ { "target": "#roof-tool",
"do": "press", "title": "Draw the roof", "says": "…" } ], "pace": 3500 }. A step's do is point (the usual), press, type
(with "words"), drag (with "to") or wait (with "until", a selector the page shows then); its target is a selector in
the prototype, and is what is lit, unless the step says its "light": a selector, or up to six, of what it speaks of (a
panel that the press opens). It waits at each step until the person goes on. The panel offers it to the person when it is ready and plays it over the prototype on their word, and again from
Play simulation; where they left it reaches your wait. A real job of theirs, every main screen once, no more than about twelve steps.
Write it after each prototype: it is that version's.`,
  },
  pins: {
    flags: {},
    words: 'none',
    line: 'the comments the person pinned to the prototype and the spec, with their threads',
    usage: 'pins\n\nLists the open pins: where each is (the prototype\'s view and what is there, or a figure), its thread, and the version it was made on.',
  },
  reply: {
    flags: {},
    words: 'needed',
    line: 'reply p3 "<words>": answer in a pin\'s thread',
    usage: 'reply <pin> "<words>"\n\nAnswers in the thread of a pin the person made: say what you will change, or what you changed.',
  },
  plan: {
    flags: {},
    words: 'optional',
    line: 'plan: the build plan on the Mythwright board; plan toml: it as plan.toml; plan write < plan.toml: write it there',
    usage: `plan
plan toml
plan write [<plan.toml>]      (or: plan write < plan.toml)

The build plan, after the person approves the spec. Its cards are the cards of the session's Mythwright project's
board, made at approval; the panel draws them as a board and as a graph from start to finish.

Without a word, lists the cards by column, with what each waits on, which can start now and the longest chain.
With toml, prints the plan as plan.toml, each card with its id on the board, to change and write back. With write,
writes plan.toml to the board as the person: a [[card]] each, with title, kind (feature, task or bug), priority
(urgent, high, normal or low), labels (its workstreams; the first is its lane), after (the ids it waits on),
milestone (a release of the board) and done (what it must do to be done). A card with an id of the board's is
changed; one with an id of your own, or none, is added (others may wait on it by that id); remove = true takes one
away. Cards left out stay as they are. A plan whose cards would wait on each other in a circle is refused whole.`,
  },
  programs: {
    flags: {},
    words: 'none',
    line: 'the programs Mythwright can run agents on, and the agents people brought themselves',
    usage: `programs

After the plan: what the team may be made of. The Mythwright packages installed and whether each program is on this
machine (an agent on one that is not cannot start), and external agents already enrolled in the project.`,
  },
  team: {
    flags: { out: 'string' },
    words: 'optional',
    line: 'team: the build team; team propose < team.toml: propose it, or change it; team diagram: draw it for a question',
    usage: `team
team propose [<team.toml>]      (or: team propose < team.toml)
team diagram [--out team.svg]

The build team, after the plan. You and the person are on it already: you plan, build and review. With propose, more
are added to the person's list, each as proposed until they keep it: an [[agent]] each with name, does (lead, work,
review or discuss), also (what else it does: lead, review), workstreams (the plan's labels it takes), program (a
Mythwright package; programs lists them), model (which of its models: always said), count, may (read, edit or full) and
told (more words for it); brought = true for an agent the person brings themselves (it discusses in the channel, or
works a workstream's cards); or interviewer = true for yourself, where you should do something else than plan, build
and review (does = "discuss": no part in the build). What the person kept stays. Without a word, prints the team as it
is, with what is worth saying of it. diagram draws the team as it is now
(team.svg) for a question about the fleet to show (ask … --show team.svg). The person starts the build.`,
  },
  offers: {
    flags: {},
    words: 'none',
    line: 'what Mythwright offers, as its own help says it: what a setup may rig up for the application',
    usage: `offers

Prints \`mw help\` of the Mythwright here: every command and topic it has today. A setup item is one of its commands
that makes or sets something of the project (\`mw help <command>\` says one in full).`,
  },
  setup: {
    flags: {},
    words: 'optional',
    line: 'setup: what Mythwright sets up for the app; setup propose < setup.toml: propose it, for the person to keep or leave',
    usage: `setup
setup propose [<setup.toml>]      (or: setup propose < setup.toml)

After approval, beside the team: what Mythwright rigs up for this application. An [[item]] each with name, kind
(environment, pipeline, flag, pages, design, channel, comparison, retention or other), gives (a line on what it gives
the application) and run (its mw command word by word, {project} for the project's id, as
["project", "environment", "{project}", "dev", "add"]). The person keeps or leaves each, and may change it; Start
building runs those kept, as them, before the team takes a card. A setup only makes and sets things in the project.`,
  },
  leave: { flags: {}, words: 'none', line: 'disconnect: the credential stops working and its file is removed', usage: 'leave\n\nDisconnects you from the panel and removes your credential.' },
  serve: {
    flags: { port: 'string', data: 'string', 'no-build': 'boolean', background: 'boolean', stop: 'boolean', window: 'boolean' },
    words: 'none',
    line: "(the person's) start the panel's server",
    usage: `serve [--port 7794] [--data <folder>] [--no-build] [--background | --stop] [--window]

Builds the panel and serves it on 127.0.0.1, and prints a link that signs a browser in to it, once, within two
minutes (open makes another). --background starts it apart, its process id in .serve.pid and what it says in
.serve.log; --stop stops the one started so. --window opens the panel, signed in, in a window of its own (moon
glass's moonglass-window, found on the PATH, built beside this repository, named in ARGOFAB_WINDOW, or from WSL the
Windows program), and says the command it ran.`,
  },
  open: {
    flags: { port: 'string', data: 'string', window: 'boolean' },
    words: 'none',
    line: "(the person's) a link that signs a browser in to the panel, once",
    usage: `open [--port 7794] [--data <folder>] [--window]

Prints a link that signs a browser in to the panel served on --port, once, within two minutes: open it in the
browser you use the panel in. The panel answers only a page signed in so, never another program of this machine.
Treat the link as a password until it is used. --window opens it in the panel's window instead (as serve --window).
--data names the panel's data folder where serve was given one.`,
  },
  grant: {
    flags: { factory: 'string', data: 'string' },
    words: 'none',
    line: "(the person's) connect a Mythwright you run already: a key to it for the panel, once",
    usage: `grant [--factory <address>] [--data <folder>]

Not needed as it comes: builds run in the Mythwright inside this app. To build in one you run already, write its
address as factory_url in the data folder's settings.toml and run this once: it asks that Mythwright (--factory, else
factory_url), as you (your own mw, signed in), for a key with only what the panel needs, and keeps it in your settings
for you alone. The panel never reads your own sign-in. mw keys lists the key, and mw key revoke takes it away: the
panel stops at once, and saying grant again gives it a new one.`,
  },
  help: { flags: {}, words: 'optional', line: 'every command, or one in full', usage: 'help [<command>]' },
};

// `--as <agent>`: in an interview held in a channel, the Mythwright agent the command is sent as (decision 0031).
const EVERYWHERE: Record<string, Kind> = { url: 'string', help: 'boolean', as: 'string' };

export interface Asked {
  command: string;
  words: string;
  flags: Record<string, string | boolean>;
}

export class Misread extends Error {}

export function parse(argv: readonly string[], name = 'this command'): Asked {
  const [first, ...rest] = argv;
  if (!first || first === '--help' || first === '-h') return { command: 'help', words: '', flags: {} };
  const command = COMMANDS[first];
  if (!command) throw new Misread(`"${first}" is not a command; run ${name} help for the commands.`);
  const takes = { ...EVERYWHERE, ...command.flags };
  const flags: Record<string, string | boolean> = {};
  const words: string[] = [];
  for (let at = 0; at < rest.length; at++) {
    const one = rest[at]!;
    if (one === '--') {
      words.push(...rest.slice(at + 1));
      break;
    }
    if (!one.startsWith('--') || one.length === 2) {
      words.push(one);
      continue;
    }
    const [flag, given] = one.slice(2).split(/=(.*)/s, 2) as [string, string | undefined];
    const kind = takes[flag];
    if (!kind) throw new Misread(`${first} takes no --${flag}; run ${name} help ${first}.`);
    if (kind === 'boolean') {
      if (given !== undefined) throw new Misread(`--${flag} takes no value.`);
      flags[flag] = true;
      continue;
    }
    const value = given ?? rest[++at];
    if (value === undefined) throw new Misread(`--${flag} needs a value after it.`);
    flags[flag] = value;
  }
  const said = words.join(' ').trim();
  if (flags.help) return { command: 'help', words: first, flags: {} };
  if (command.words === 'needed' && !said) throw new Misread(`${first} needs words after it: ${command.usage.split('\n')[0]}`);
  if (command.words === 'none' && said) throw new Misread(`${first} takes no words; put text in quotes after a flag that takes it. ${command.usage.split('\n')[0]}`);
  return { command: first, words: said, flags };
}

/** The choices of `--options "a|b|c"`, each trimmed, the empty left out. */
export function optionsOf(said: string | boolean | undefined): string[] {
  return typeof said === 'string' ? said.split('|').map((one) => one.trim()).filter(Boolean) : [];
}

/** Seconds from a flag, held between 0 and `most`; `fallback` where none was said. */
export function secondsOf(said: string | boolean | undefined, fallback: number, most: number): number {
  if (typeof said !== 'string') return fallback;
  const value = Number(said);
  if (!Number.isFinite(value) || value < 0) throw new Misread(`--timeout is a number of seconds, not "${said}".`);
  return Math.min(most, value);
}

export function help(name: string, about?: string): string {
  if (about) {
    const command = COMMANDS[about];
    if (!command) throw new Misread(`"${about}" is not a command; run ${name} help for the commands.`);
    return `${name} ${command.usage}\n`;
  }
  const width = Math.max(...Object.keys(COMMANDS).map((one) => one.length));
  const lines = Object.entries(COMMANDS).map(([one, command]) => `  ${one.padEnd(width)}  ${command.line}`);
  return `${name}: the command line the person's agent runs the interview with.

${lines.join('\n')}

Every command takes --url <address> (the panel's; the one connect was given is kept) and --help.
${name} help <command> says one in full.
`;
}
