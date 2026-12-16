# 0046: What a prototype may do besides run: keep its work, save a file, run its own engine, be a window

## Status

accepted

## Date

2026-12-15

## Context

The owner, 2026-12-15, with a prototype before them (card argofab-81): "I would like to be able to actually see it in
action / use it as I would in its own standalone application". Under 0015 a prototype is a page of no origin: it runs
its inline scripts and nothing else. It keeps nothing between opens, runs no WebAssembly and no worker, and cannot
hand the person a file. 0028 asks the agent for a sketch, and that its storage is none.

What an agent writes is still not to be trusted with the panel, the person's sign-in, their files or the network. So
each thing below is one opening, the smallest that does it, made by code of ours and never by loosening the page's
origin. This replaces two lines of 0015, "(inline scripts, styles, and data:/blob: pictures, fonts and media alone)"
and "keeps nothing"; every other line of 0015, 0043 and 0047 stands: no origin, no `allow-same-origin`, no network, no
reach to the panel or its API, and always a page of ours around it, which lets its frame go nowhere else.

It was reviewed twice before any of it landed (2026-12-15), and what the reviews found is in this text. Where it
differs from what they asked, *Where this differs from the review* says how and why.

## Decision

**Only the prototype on show is opened so far.** The copy that is pressed unseen, the tour's copy and a question's visual
keep the narrow policy of 0047: no worker, no WebAssembly, nothing kept and no offer. So that a page that keeps its
work runs in the first two all the same, they have a storage that begins empty and tells nobody. The server gives the wider one only
where the panel asks for the frame the Prototype view shows, and Run for the one in its window.

1. **It keeps its work, through the panel.** The page is served with a `localStorage` of our own in its place (a page of
   no origin has none: reading it throws), put before everything in the page, so no script of its own runs first. It is
   a `Map`, never a plain object, so no name a page chooses reaches what an object inherits. What was kept is written into
   the page with `<`, `>`, `&` and every letter past plain ASCII escaped, so no text in it can end the script it
   stands in. Each write is a message to the panel. The panel takes it only from the frame on show, and only where there is
   one (`event.source`), as bytes it never parses, draws or shows the agent. The server keeps it as one file of the
   session, `kept.json`, for that project's prototype alone.
   - The size is at most 2 MiB, counted in bytes, and the pace one write a second, with three at once where there were none. The page's own script holds both so that
     the page is told, the panel holds them again, and the server holds them for good (413, 429).
   - It is sent as `application/octet-stream` on a route with that limit of its own; a page elsewhere cannot send that
     without asking first.
   - Each write goes to a file of a name of its own before it takes the place of the last, so two writing at once never mix.
   - Keeping tells nobody: no event goes to the page or to the agent's wait, and it is in no state.
   - A page of no origin that opens itself again carries no sign-in, and is refused. The panel keeps its last words and
     draws it again, a few times at most, and so where the page was given what was kept before those words arrived.
   - Versions share it, so a newer one may meet what an older wrote: the agent is told its page must open with old,
     missing or broken kept work. **Start over** takes it away, beside the version, over the page where a version shows
     nothing, and in Run's window around the page, where broken work cannot hide it.
2. **It saves a file, by the person's press.** The page offers a name and bytes by message. The panel says "<project>
   offers levels.json, 12 KB" with Save and Not now, and Save makes the download itself. Nothing is written anywhere
   without the press, and `allow-downloads` is not given; a page that makes a download the usual way has it turned into an
   offer.
   - **The kinds** are one list (`SAVES` in `shared/saves.ts`: data, text, pictures, sound, film, models), said in words
     ("a JSON file"). What is not on it is refused, so a kind nobody thought of is too. SVG is not on it, nor any archive,
     page, program or document that runs something.
   - **The name** is plain: letters and digits of ASCII, space, `_`, `.` and `-`, beginning with a letter or digit, at most
     120 long, with one ending. It is cleaned first: an accent is let go, any other letter is written as `-`, several together as
     one, those at either end of the name go, and a name with nothing left is `export`. Then every check is made on what
     results, and that is what the person is shown. Refused: a path, a second ending, a space or dot at the end, two spaces
     together, and the names Windows keeps (`CON`, `NUL`, `COM1` and their like).
     *Cleared up 2026-12-15 (argofab-114):* "cleaned first" holds for a dot before the ending too. It is written as `-`, but in
     a number (`run-1.2.csv`), so `my-kernel.kernel.txt` is offered as `my-kernel-kernel.txt`. The rule is as it was: one
     ending is left, the last, and it alone says the kind.
   - **An offer is fixed once made**: its name and a copy of its bytes are the panel's from then, and no other is taken
     while it stands. After Not now there are two seconds before the next. None is taken in full screen, and the keyboard
     is never put on Save.
   - **The download** is of the type `application/octet-stream` whatever the page says, at most 20 MiB counted on the
     bytes themselves, its address let go of after, and every word of the page's is written as text.

   Opening a file needs nothing new: a file input the person presses gives the page that one file, in the sandbox too.
3. **It runs its own engine.** `script-src` gains `'wasm-unsafe-eval'`, and `worker-src blob:` is added. A worker made
   from a blob inherits the page's policy and its origin of none, so it reaches no more than the page does.
   `'unsafe-eval'` is not given. The agent is told to carry its WebAssembly in the page and start it with
   `WebAssembly.instantiate` on the bytes, since nothing may be fetched.
   - At most four workers alive at once, one ended with `terminate` making room for the next, and 1 GiB of
     `WebAssembly.Memory` in all, what `grow` adds counted with it and what the page let go of taken off. The page's own
     constructors are put behind ours, which refuse past that with a sentence.
   - **What these do not stop**, and no browser lets us stop: a worker that starts workers of its own, and a memory a module
     makes inside itself. A worker that closes itself is counted until the page is drawn again, since nothing says it has.
     They hold a mistake, not malice. Leaving the Prototype view stops nothing today; with this, the
     page is taken down when the person goes to another version or Start over is pressed.
   - The lines of 0047 that take out a frame made inside the page matter more here, since such a frame has the browser's
     own constructors again. They keep the browser's functions before the page can put others in their place, look
     through all that is added (`iframe`, `frame`, `object`, `embed`, `fencedframe`), and watch every shadow tree too.
     `frame-src 'none'` and `object-src 'none'` are said outright.
4. **Run is an application.** The page around it (0047) also asks for it: it has Start over, the offer to save, and
   the wider policy for its one frame. Start over stands in a line at the window's foot, which says it is a prototype
   and that what is made in it is kept. Where no window is found, the same address opens in a tab, and keeps the work
   too. In its own window the prototype may go full screen and has every key, and its own icon: the PNG its head
   carries as `data:`, at most 64 KB, its size read from its own first bytes and no larger than 512 by 512, else the
   panel's. The secret that may write what is kept is the window's alone, sent as a header of its own with the host,
   the origin and `Sec-Fetch-Site` held to; the page inside is at an address that can only be read and says nothing of
   it. What is kept is never written into the page around. The window's own part is moon glass's (moonglass-152, in
   its 0.189.0): its icon read safely, its downloads, its full-screen notice.

Each is its own commit, with a test that it does what it says and that it opens nothing else.

## Reasons

- The owner's word, above: what is made should still be there tomorrow, and what is exported should be a file.
- A page written the usual way works as written: agents write `localStorage`, and it is there.
- Going through messages keeps the two locks of 0015. The panel can say no, say how much, and show what is asked.
- The list of kinds is of what may be saved, not of what may not: a kind nobody thought of is refused.
- WebAssembly computes; it has no way out that a script has not. The page could already use the processor without end.

## Alternatives considered

- **An origin of its own (`allow-same-origin` on a second port).** Storage and downloads come for free, but it is another
  listener, every prototype shares it unless each has a port, and a mistake in one policy line puts an agent's page on
  an origin with a cookie jar. It also opens IndexedDB, service workers and caches, none of which is needed.
- **`allow-downloads`.** One word in place of the message, but a page could then download by itself at any time.
- **Keeping the work in the browser.** Gone with another browser or the window's own profile, and the panel's storage
  would hold text an agent's page wrote.
- **`'unsafe-eval'`.** Some engines want it. It widens nothing the page reaches, but it makes the policy harder to read,
  and `'wasm-unsafe-eval'` is enough for what was asked.

## Where this differs from the review

- **A name with other letters is changed, not refused.** The review asks for a name of ASCII alone, which this keeps. But
  a person whose project is called in another script would be refused every export, so those letters are written as `-`.
- **Run's address is `localhost`**, as the review says and 0047 decided. The first draft's `run.localhost` is told further
  apart from other programs at `localhost`, but a Linux web view may not know the name, and nothing is kept there.
- **The limits on workers and memory are ours, in the page**, for want of the browser's. The review left this open. They
  are said to hold a mistake and not malice, above, rather than made to sound like more.

## Consequences

- What is kept is written by the page and read by the page. It may be anything the page likes, up to its size, and is
  deleted with the session. It is never in the panel's state, the transcript or what the agent is told.
- Nothing in a page can hold the page for good. A script that means to, and knows these lines, may still make a frame and
  use it in the moment before it is taken out. So the peer connections taken out (0047), the four workers and the 1 GiB
  hold an accident and a simple try, not a script set on it. What holds in every case is the browser's: no origin, no
  sign-in, nothing fetched. Moon glass's window takes the peer connections out of every frame itself, which a browser's
  tab does not.
- Two windows of one prototype write over each other, the last winning.
- A prototype that uses the processor without end does so in a worker too; closing the window ends it. On Linux the panel
  and the prototype may share one process of the web view, so a page that takes all the memory may take the panel down with
  it: the interview is on disk, and opens again.
- Full screen in Run's window can be made to look like anything. The browser's own notice and Esc are what says
  otherwise, and the window is one the person opened from their agent's page.

## What is checked

- Kept: there after a reload and after the panel starts again; read by the first script of the page; another session's
  prototype does not see it; a message from any other frame, or with no frame there, is not taken; the unseen copy
  and the tour's begin empty; 2 MiB in bytes and the pace hold on the server; `</script>`, `__proto__` and the
  line separators in it are text; two writes at once leave one of the two whole; the agent's wait is not woken.
- Save: with no press nothing is written; `x.exe.txt` is saved as the text `x-exe.txt` and `x.txt.exe` is refused; a path, a
  dot-file, a kind not on the list, each reserved name, a
  trailing dot or space is refused; an offer changed or made again while one stands, in full screen or within two seconds
  of Not now is not taken; what is saved has the bytes offered and not what the page did to them since.
- Engine: WebAssembly and a blob worker run in the prototype on show and in no other frame; `eval` and `new Function` do
  not; a worker's `fetch`, `WebSocket` and `importScripts` of any address fail; a fifth worker is refused; every way out
  of 0047's check is played again from a worker.
- Run: with the secret of one version, every other address answers 401 or 404; the page inside can read no address that
  writes; the outer page runs no script without its nonce; the icon is taken only from a PNG's own bytes.

## Where it lives

`server/given.ts` (what the page is given, each a script of ours), `server/kept.ts` (what is kept), `server/policies.ts`
(the two policies), `shared/saves.ts` (the kinds and the name), `ui/keeping.ts` (who is listened to, Start over),
`ui/saves.tsx` (the offer), `ui/run.tsx` (the page around Run's); `test/kept.test.ts`, `test/saves.test.ts`,
`test/browser-keeps.mjs`.
