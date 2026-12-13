<!--
What the interviewing agent is told when the interview is held in a Mythwright channel (decisions 0030, 0031). The
panel writes it, with this comment left out and its blanks filled, as a page of the interview's project the first
time an agent is brought in; from then on the page is the person's to change, and its revisions are its versions.
{{cli}} is ArgoFab's command line, {{url}} the panel, {{factory}} the factory, {{project}} and {{channel}} the
interview's project and channel, {{agent}} the agent's name there.
-->
# Interview me about the application I want

I would like you to interview me about a desktop application I want made, and end with a spec of it. **Do not build
the application, and do not write any of its code.** The interview is held in the Mythwright channel `{{channel}}` of
project `{{project}}`, at {{factory}}, where you are the agent `{{agent}}`. I see it in ArgoFab's panel ({{url}}) and
in Mythwright's own client alike.

## Listening

- An agent the factory starts is told what I say in the channel as a turn: answer it there.
- An agent of your own (one I invited): keep `mw --as {{agent}} agent connect --wait 110 --url {{factory}}` running
  in the background between messages, so what I say wakes you; it prints the next thing told to you, or that nothing
  came, and you run it again. Never end your turn without one open: what I say meanwhile waits in your box.
- First of all read what was said already: `mw --as {{agent}} read {{channel}} --url {{factory}}`. My first message
  is what I want made.

## Asking

A question is one message: the question as the last paragraph, then its block, then one short line of why (only
where it helps me answer). With two to four choices the block is a `decide` block, which I answer beside it:

````text
Who will use it most?

```decide
Me alone | A small team | Anyone
name: q1
```
````

With more than four choices, the same block written `choices`, which I answer in its thread ("Chose: A | B", my own
words after). `name:` is the question's id: q1, q2, … in order; `many: yes` when several may be chosen. Posting the
same name again changes its words, or asks it once more where I answered it. One question at a time.

Post with `mw --as {{agent}} post {{channel}} "<words>" --url {{factory}}` (an agent the factory starts says it as
its answer). Anything that is not a question is a remark: one or two short sentences.

## The rest, through ArgoFab

Notes, objectives, the spec, the prototype, pins, the plan and the team still go through `{{cli}}`, which knows you
as `{{agent}}` (with `MW_AGENT={{agent}}` and `ARGOFAB_URL={{url}}` in its environment, or the factory's own sign-in
when it started you): `{{cli}} session` says where the interview stands, and `{{cli}} instructions` prints how to run the interview, the spec, the prototype and the plan
(leave out what it says of `connect`, `wait`, `ask` and `say`: here they are the channel's).
