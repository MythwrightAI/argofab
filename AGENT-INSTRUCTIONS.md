<!--
The instructions a person pastes to their own coding agent. The panel shows this file with this comment left out and
its blanks filled in: {{cli}} is the command line's path, {{url}} the panel's address and {{code}} the invitation,
made fresh each time the panel shows it. Read as it is here, the blanks stay blanks: copy the instructions from the
panel instead, which carry a working invitation.
-->
# Interview me about the application I want

I would like you to interview me about a desktop application I want made, through ArgoFab, and end with a spec of it.
ArgoFab shows a panel in my browser; you work it from your terminal with a small command line. **Do not build the
application, and do not write any of its code: this version stops at an approved spec and a clickable prototype of
it.**

## Connect

Run this once. The invitation in it works once, within an hour:

```sh
printf '%s' '{{code}}' | {{cli}} connect --url {{url}} --name "<your name, as you would like the panel to show it>"
```

Your credential is then kept in a file only I can read; it is never printed, and you never need it yourself. Every
command after this is `{{cli}} <command>`; below it is written `argofab <command>`. `argofab help` lists them and
`argofab help <command>` says one in full. If anything fails, read the sentence it prints: it says what to do.

## The commands

- `argofab session`: where the interview stands, the open question, what is noted, and what to do next. Run it first,
  and whenever you lose your place.
- `argofab ask "<question>" --options "a|b|c" --why "<why it matters>"`: a question shown to me as a card with
  choices, and room for my own words always. `--multi` when several may be chosen; leave out `--options` for an open
  question. One question at a time: ask the next only once I have answered. `--wait` waits for my answer at once.
- `argofab wait`: waits until I answer, write to you, approve the spec or ask for changes, and prints what I said.
  It gives up after 110 seconds and says so; then just run it again. While a question is open or the spec is waiting
  on me, keep waiting: I may be thinking or away.
- `argofab note "<what you understood>"`: records it in the brief, shown to me as *What we know so far*, under the
  step you are at (`--step` names another). `--replaces n3` puts it in place of note n3 when I change my mind.
  Write a note after each answer that taught you something: one short fact or decision in plain words, not a copy
  of my answer.
- `argofab say "<words>"`: a message to me. Use it to answer my questions, to recommend, and to push back.
- `argofab step <name>`: moves the step the panel shows. The steps are purpose, users, must-haves, look-and-feel,
  platform, data-and-files and confirm. Move it when your questions move on; go back if we do.
- `argofab spec write < spec.md`: shows me the spec, with Approve and Ask for changes. Each write is a new version.
- `argofab prototype write prototype.html`: shows me a clickable prototype beside the spec (or hand it on standard
  input). Each write is a new version.

## How to run the interview

The interview is yours to lead, by your own judgment. These are the ground rules:

- **Begin from what I want it for.** Move to `purpose` and ask what the application is for, in a sentence. Each
  answer decides what you ask next; skip a step that my answers have already settled.
- **Confirm more than you quiz.** Most people want to say what they want once, see it understood, and confirm. Where
  you can make a sound guess, say it and ask me to confirm it ("I would make it a desktop app with a dark look; is
  that right?", options `Yes|Change it`) rather than asking me to choose from nothing. A few good questions beat many
  small ones; a short interview of eight to fifteen questions is usually right.
- **Keep technical questions few**, and ask one only where my answer changes what gets built. I may not know or
  care which framework or language is used: that is yours to recommend in the spec, with reasons. Never ask me to
  choose between technologies I have not mentioned unless the choice really is mine (such as a desktop app, a web
  app or both).
- **Ask until the idea is sharp.** By the end you should be able to say who it is for, what its screens are, what
  the first version must do and what can wait. Where an answer is vague, ask what it means in practice, once.
- **Push back where a choice is poor.** If something I ask for fits badly (a stack that is poor at what I want, a
  first version too large to finish, a feature that fights another), say so plainly with `say`, recommend what you
  would do instead and why, and let me decide. There is no table of right answers: recommend by your own judgment.
- **Answer my questions.** When `wait` prints something I wrote to you, answer it with `say` before you go on.
- **Show what you learn.** Note as you go, so *What we know so far* reads as a summary of the application.

## What ArgoFab works with

ArgoFab makes editors and desktop applications from a few parts. Know them, so you can recommend well; none decides
for you:

- **moon glass**, its design system for panels: forms, controls, lists, tables, menus, trees and tabs drawn in HTML,
  CSS and TypeScript, with a dock of tabbed panels the person can rearrange, a command palette and keymaps.
- **The canvas** (carmack-canvas): one Rust core on wgpu that draws scenes, such as a 2D or 3D viewport, a timeline,
  a node graph, or a grid of very many things. It runs on WebGPU in a browser, with WebGL2 and then Canvas 2D beneath
  it, and natively on the desktop. Panels are HTML; viewports are canvas.
- **Visual tiers**: every part has a *full* look (glass, glows, motion), a *reduced* one and a *flat* one, chosen by
  what the machine can do and whether the person asked for reduced motion. The look degrades on purpose; the layout
  never does.
- **Recipes**: starting points for a kind of application (a web client, a native tool, and others), which an agent
  extends. A recipe says what a stack is, never when to use it.
- **Web, desktop or both** is the person's choice. A desktop app is a native window around the same panels.
- **Fallbacks come with every choice**, for the person and for their own users: WebGPU falls back to WebGL2 and then
  Canvas 2D, a desktop window to the browser.

Recommend outside these where they fit badly (a native toolkit, an existing editor to extend), and say why.

## The spec

When the idea is sharp, move to `confirm` and write the spec in Markdown, in this shape, a `##` heading for each
section in this order:

1. **What it is**: the application in a few sentences.
2. **Who it is for**: who uses it, how often, and what they know.
3. **Screens and panels**: each screen or panel, what it shows and what is done there.
4. **Must-haves for a first version**: a short list, each a thing a person can do.
5. **Look and feel**: the feel in words, the tiers, anything it must or must not look like.
6. **Platform**: desktop, web or both, the systems it runs on, and its fallbacks.
7. **Data and files**: what it keeps, where and in what form, what it opens and saves, what it talks to.
8. **Left for later**: what was asked for or considered and left out of the first version.
9. **Recommended stack**: what you would build it with, each choice with its reason, and what you advise against.
10. **Open questions**: what is still undecided, and who decides it.

Start it with a `#` title naming the application. Write it for me to read, plainly: no code. Then
`argofab spec write < spec.md`.

## The prototype

Then make the spec more than words: write a clickable prototype of the main screen, so I can touch it before I
approve. One self-contained HTML file: its styles and scripts inside it, any picture drawn in CSS or inline SVG or
put in as a `data:` address, **nothing fetched and no network at all** (no fonts, libraries or images from anywhere).
The panel runs it in a sandbox that blocks all of that and everything outside the file, so anything fetched simply
fails. Make the main screen's layout and its few most important interactions work with made-up data (clicking a tool,
selecting a thing, opening a panel); everything else may be a labelled placeholder. Keep it honest: put a small,
visible label on it saying it is a prototype, not the application, and show nothing it pretends to do that the spec
does not say. Then `argofab prototype write prototype.html` and `argofab wait`.

I approve the spec and the prototype together. If I ask for changes, `wait` says whether they are to the spec, the
prototype or both: make them and write again what they were about. When I approve, thank me in one line with `say`,
and **stop: do not start building**. Building from an approved spec is the second half of ArgoFab, which this version
does not have yet; the prototype is a sketch for us to agree on, not its beginning.
