// A stand-in for the person's agent: drives the command line through a short interview with canned questions, notes
// what it is told, answers what the person asks it, writes a spec and waits for it to be approved (writing it again
// once if changes are asked). The whole loop is tested with it and no real agent program.
//
//   printf '%s' '<invitation>' | node test/standin.mjs --url http://127.0.0.1:7794
//
// The command line keeps its credential where it would for a real agent unless the config folder is moved, as the
// checks move it (ARGOFAB_CONFIG_DIR, named after brand.toml's id). Each line it prints says what it did.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const id = readFileSync(join(root, 'brand.toml'), 'utf8').match(/^id\s*=\s*"([^"]+)"/m)[1];
const cli = join(root, id);
const at = process.argv.indexOf('--url');
const url = at > 0 ? process.argv[at + 1] : `http://127.0.0.1:7794`;

// While the file STANDIN_HOLD names is there, the stand-in runs no `wait`: an agent whose turn ended, not listening.
const hold = process.env.STANDIN_HOLD;
const pause = new Int32Array(new SharedArrayBuffer(4));

const startedAt = Date.now();
function run(args, input) {
  if (args[0] === 'wait' && hold) for (let looked = 0; existsSync(hold) && looked < 600; looked++) Atomics.wait(pause, 0, 0, 100);
  const asked = Date.now();
  const done = spawnSync(process.execPath, [cli, ...args, '--url', url], { input, encoding: 'utf8' });
  // When each command was run and how long it took, for a check that waits on the agent to say where it was.
  if (process.env.STANDIN_TIMES) console.log(`[stand-in time] ${args[0]} at ${((asked - startedAt) / 1000).toFixed(1)}s took ${((Date.now() - asked) / 1000).toFixed(1)}s`);
  if (done.status !== 0) throw new Error(`${id} ${args[0]} failed: ${done.stderr.trim()}`);
  const said = done.stdout.trim();
  // What `wait` printed is shown whole, since one wait may bring several things; the rest by their first line.
  const shown = args[0] === 'wait' || args[0] === 'spec' ? said.split('\n').join('\n    ') : said.split('\n')[0];
  console.log(`[stand-in] ${id} ${args[0]} → ${shown}`);
  return said;
}

const QUESTIONS = [
  { step: 'purpose', label: 'For', ask: ['What kind of editor do you need?', '--options', 'A level editor for a 2D game|A dashboard for a running program|Something else', '--why', 'It decides what the canvas draws.'] },
  { step: 'users', label: 'Used by', ask: ['Who will use it?', '--options', 'Just me|My team|Customers|Students|Anyone with the link'] },
  { step: 'must-haves', label: 'First version', ask: ['Which of these must the first version do?', '--multi', '--options', 'Place and move tiles|Layers|Undo and redo|Export to JSON|Copy and paste|A minimap|Search the level|Themes|Playtest in place|Tile sets|Comments on a level|Version history'] },
  // The look: it ships dark and light, following the system; the question asks only what to change (argofab-28).
  { step: 'look-and-feel', label: 'Look', ask: ['It ships with a dark and a light look, following your system. What would you change?', '--options', 'Keep both as they are|Change the light look|A theme of my own'] },
  { step: 'platform', label: 'Platform', ask: ['A desktop app, the web, or both?', '--options', 'Desktop|Web|Both'] },
  { step: 'data-and-files', label: 'Files', ask: ['I would keep each level as a JSON file next to the game. Is that right?', '--options', 'Yes|No, something else'] },
];

const SPEC = (version, changes) => `# Tile Forge

## What it is

A level editor for a 2D platformer: tiles placed on a grid, in layers, saved as files the game reads.

## Who it is for

The person who asked, working alone, a few hours a week.

## Screens and panels

![The level, the main screen](level.svg)

- **The level**: a canvas viewport of the grid, where tiles are placed and moved.

![The tile panel](tiles.png)

![The layers panel, not drawn yet](layers.png)

- **Tiles**: a panel of the tile set to pick from.
- **Layers**: a list of the level's layers, each shown or hidden.

## Must-haves for a first version

1. Place, move and erase tiles.
2. Layers.
3. Undo and redo.
4. Save and open levels as JSON.

## Look and feel

Calm, in a dark and a light look, following the system until the person switches; moon glass's full tier on a capable
machine and flat where motion is reduced.

## Keys and gestures

- **Every command has a key**; \`?\` shows them all.
- **Tools**: \`1\` place, \`2\` move, \`3\` erase; \`Ctrl+Z\` and \`Ctrl+Shift+Z\` undo and redo.
- **Navigation**: \`Ctrl\`+\`+\`/\`-\`, \`Ctrl\`+wheel or a pinch to zoom; \`0\` fit, \`1\` 100%, \`F\` frame the selection;
  Space-drag, middle-drag, the arrows or two fingers to pan.
- **Dragging**: drag to move tiles, the arrows nudge, \`Esc\` cancels.

## Platform

A desktop app, falling back to the browser; the viewport falls back from WebGPU to WebGL2 and Canvas 2D.

## Data and files

Each level is a JSON file next to the game, opened and saved from the editor.

## Extensions

- **Google Drive**: open and save levels in the person's own Drive. The person supplies their own OAuth client id,
  never kept in the repository; it is off until they connect it.
- **itch.io**: publish a build of the level. The person supplies their own API key; off until they connect it.

## Left for later

- Scripting of tiles.
- Working on one level together.

## Recommended stack

moon glass for the panels and carmack-canvas for the viewport: the grid can hold very many tiles, which HTML would
draw slowly. A desktop window around the same page.${changes ? `\n\n${changes}` : ''}

## Open questions

- The tile size: the person decides once they have tried it (version ${version}).
`;

const PROTOTYPE = (version, changes) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Tile Forge: a prototype</title><meta name="view" content="Level">
<style>
  body { margin: 0; font: 15px system-ui, sans-serif; display: grid; grid-template-columns: 180px 1fr; height: 100vh; }
  aside { background: #222; color: #eee; padding: 12px; }
  .tile { display: inline-block; width: 36px; height: 36px; margin: 3px; border: 2px solid transparent; cursor: pointer; }
  .tile.on { border-color: #fff; }
  main { display: grid; grid-template-columns: repeat(12, 40px); grid-auto-rows: 40px; gap: 1px; padding: 16px; background: #ddd; }
  main div { background: #fff; }
  .label { position: fixed; right: 10px; bottom: 10px; background: #000; color: #fff; padding: 4px 8px; font-size: 12px; }
  #keys { position: fixed; inset: 20% 30%; background: #fff; border: 2px solid #000; padding: 12px; display: none; }
  #keys.on { display: block; }
  main { transform-origin: 0 0; }
</style></head>
<body>
  <aside><h2>Tiles</h2><div id="tiles"></div><p id="picked">Picked: grass</p><select id="theme" aria-label="Theme" style="width:140px"><option>System</option><option>Dark</option><option>Light</option></select><p><button data-view="Level">Level</button> <button data-view="Tiles">Tiles</button> <button id="export">Export</button></p>${changes ? `<p id="changed">${changes}</p>` : ''}</aside>
  <main id="grid" aria-label="The level" tabindex="-1"></main>
  <div class="label">Prototype, version ${version}: not the application · ? for keys</div>
  <div id="keys" role="dialog" aria-label="Keys"><h2>Keys</h2><p>Ctrl + / - or Ctrl+wheel: zoom · 0: fit · 1: 100% · arrows: pan · ?: this sheet · Esc: close</p></div>
<script>
  const colours = { grass: '#5a9', stone: '#888', water: '#49c' };
  let picked = 'grass';
  for (const [name, colour] of Object.entries(colours)) {
    const tile = document.createElement('button');
    tile.className = 'tile' + (name === picked ? ' on' : '');
    tile.style.background = colour; tile.title = name; tile.id = 'tile-' + name;
    tile.onclick = () => { picked = name; document.querySelectorAll('.tile').forEach((one) => one.classList.toggle('on', one === tile)); document.getElementById('picked').textContent = 'Picked: ' + name; };
    document.getElementById('tiles').append(tile);
  }
  let zoom = 1, x = 16, y = 16;
  const grid = document.getElementById('grid');
  // A view's tab, taken by a handler on the whole page: the view is said in the head, and the level given the keyboard.
  document.addEventListener('click', (event) => {
    const view = event.target.closest('[data-view]')?.dataset.view;
    if (!view) return;
    document.querySelector('meta[name="view"]').content = view;
    if (view === 'Level') grid.focus();
  });
  const place = () => (grid.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')');
  addEventListener('keydown', (event) => {
    if (event.target.matches?.('select')) return;
    const mod = event.ctrlKey || event.metaKey;
    if (event.key === '?') document.getElementById('keys').classList.toggle('on');
    else if (event.key === 'Escape') document.getElementById('keys').classList.remove('on');
    else if (mod && (event.key === '+' || event.key === '=')) { zoom *= 1.25; event.preventDefault(); }
    else if (mod && event.key === '-') { zoom /= 1.25; event.preventDefault(); }
    else if (event.key === '0') { zoom = 1; x = 16; y = 16; }
    else if (event.key === '1') zoom = 1;
    else if (event.key.startsWith('Arrow')) { x += { ArrowLeft: 40, ArrowRight: -40 }[event.key] ?? 0; y += { ArrowUp: 40, ArrowDown: -40 }[event.key] ?? 0; }
    else return;
    place();
  });
  addEventListener('wheel', (event) => { if (event.ctrlKey) { event.preventDefault(); zoom *= event.deltaY < 0 ? 1.1 : 0.9; place(); } }, { passive: false });
  document.getElementById('picked').dataset.zoom = '1';
  for (let at = 0; at < 96; at++) { const cell = document.createElement('div'); cell.onclick = () => (cell.style.background = colours[picked]); document.getElementById('grid').append(cell); }
</script></body></html>
`;

/** Once the spec is there to review. */
let reviewing = false;
/** Waits until the person says something that answers, replying to what they ask meanwhile. */
function waitForAnswer() {
  for (let round = 0; round < 200; round++) {
    const said = run(['wait', '--timeout', '30']);
    if (said.startsWith('Nothing yet')) continue;
    if (said.includes('changed the objectives')) run(['objectives']);
    if (said.includes('attached (read them from disk')) run(['files']);
    // Asked to run on another model it offers, it switches and says so (argofab-27).
    const switched = said.match(/The person asks you to run on (.+?)(?: \(you said|, one of)/)?.[1];
    if (switched) run(['model', switched]);
    const onCard = said.match(/said (?:more )?about card .*\(pin (p\d+)\)/)?.[1];
    const pinned = onCard ?? said.match(/commented at pin (p\d+) on /)?.[1];
    // A moment's work before the reply, as an agent takes: the panel says it is at work meanwhile (argofab-25).
    if (pinned) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2500);
    // What came with a comment is read from where it is said to be, and the reply says so (argofab-51).
    const seen = [...said.matchAll(/^ {4}f\d+ (.+?) \([^)]*\): (\/.+)$/gm)].map((one) => `${one[1]}, ${readFileSync(one[2]).length} bytes`).join('; ');
    const thread = said.match(/wrote in the thread of pin (p\d+)/);
    if (thread && seen) run(['reply', thread[1], `I looked at ${seen}.`]);
    if (pinned) run(['reply', pinned, onCard ? 'I will split it into two cards: undo first, then redo.' : `I will make that larger in the next version.${seen ? ` I looked at ${seen}.` : ''}`]);
    // Asked to see something, it shows it: the open question reworded in place with a visual beside its choices.
    const open = /show me|can i see/i.test(said) ? run(['session']).match(/Open question (q\d+): (.*?)(?: \(|$)/m) : null;
    // Words under the open question are judged first (argofab-29): a request is done and shown, and the question asked
    // again in place; a question answered, the question left open; an answer taken, a choice it names with it.
    const under = said.match(/The person wrote to you under (q\d+) \((.*?)\), with no choice pressed:\n((?: {2}> .*\n?)+)/);
    if (under) {
      const words = under[3].split('\n').map((line) => line.replace(/^ {2}> /, '')).filter(Boolean).join(' ');
      // Its first line shows it understood, a moment after it has read it (argofab-73).
      if (/rust/i.test(words)) {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2500);
        run(['say', "Noted: Rust wherever it fits. I'll put it to the stack question; this one stands, so answer it."]);
      } else if (/azure/i.test(words)) {
        writeFileSync(join(visuals, 'azure.html'), page('The editor, azure', '#0a3d7a'));
        run(['say', 'Done: the editor is azure now. Is that the look?']);
        run(['reword', under[1], 'I made it azure, as you asked. Is that the look?', '--show', join(visuals, 'azure.html')]);
      } else if (words.trim().endsWith('?')) run(['say', 'Yes; and you can change it later.']);
      else {
        const choices = run(['session']).match(/Open question q\d+: .*? \((.*)\)$/m)?.[1].split(' | ') ?? [];
        const named = choices.find((one) => new RegExp(`\\b${one.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(words));
        run(['take', under[1], ...(named ? ['--chose', named] : [])]);
        return `The person answered ${under[1]}:\n${named ? `  chose: ${named}\n` : ''}  in their own words:\n  > ${words}\n`;
      }
      continue;
    }
    if (open) run(['reword', open[1], open[2], '--show', join(visuals, 'look.html')]);
    // One thing it takes and says nothing of, for the check of what is said meanwhile (browser-quiet.mjs).
    else if (said.includes('The person wrote to you') && !(reviewing && said.includes('looking at')) && !/> One more thing\n/.test(said)) run(['say', 'Good question: yes, it works with no network at all; nothing in it needs one.']);
    if (said.includes('The person answered') || said.includes('The person skipped') || said.includes('approved') || said.includes('asks for changes') || (reviewing && /wrote to you, looking at the (spec|prototype), version/.test(said))) return said;
  }
  throw new Error('the person said nothing in 200 waits');
}

function answerOf(printed) {
  const said = printed.slice(Math.max(0, printed.search(/The person (answered|skipped)/)));
  if (said.startsWith('The person skipped')) return 'left to the agent';
  const chose = said.match(/chose: (.*)/)?.[1];
  const own = said.match(/in their own words:\n((?:  > .*\n?)+)/)?.[1].split('\n').map((line) => line.replace(/^  > /, '')).filter(Boolean).join(' ');
  return [chose, own].filter(Boolean).join('; ');
}

run(['connect', '--name', 'Stand-in agent', '--model', 'Stand-in 1.0', '--models', 'Stand-in 1.0|Stand-in 2.0'], readFileSync(0, 'utf8'));
// The person may have begun on the front screen already, or may begin now: what they wrote answers the purpose.
let began = run(['session']).match(/The person began: "(.*)" \(the purpose/)?.[1];
for (let round = 0; !began && round < 200; round++) {
  const said = run(['wait', '--timeout', '30']);
  began = said.match(/began with what they want to build:\n  > (.*)/)?.[1];
}
run(['note', `For: ${began}`]);
// A short title naming what is being made, never the first message as typed.
run(['title', 'Level Editor']);
// Right after the first answer, a few objectives fitted to it.
run(['objectives', 'set'], [
  'Purpose | What it is for, in a sentence',
  'Users | Who uses it, and how often',
  'Must-haves | What the first version must do',
  'Look and feel | How it should look and feel',
  'Platform | Desktop, web or both',
  'Data and files | What it keeps and where',
  'Approve the spec | Play it back and have it approved',
].join('\n'));
run(['step', 'purpose']);
// The look is shown, not described: a small page of the layout beside the question, and each choice its own.
const visuals = mkdtempSync(join(tmpdir(), 'standin-visuals-'));
const page = (title, ground, ink = '#ddd', tall = '100vh') => `<!doctype html><html><body style="margin:0;background:${ground};color:${ink};font:14px system-ui"><main data-view="${title}" style="display:grid;grid-template:40px 1fr 70px/160px 1fr;height:${tall}"><header style="grid-column:1/3;padding:10px">${title}</header><nav style="padding:10px">Tiles</nav><section style="padding:10px">The level</section><footer style="grid-column:1/3;padding:10px">Layers</footer></main></body></html>`;
writeFileSync(join(visuals, 'look.html'), page('The editor, dark and calm', '#16181c'));
writeFileSync(join(visuals, 'calm.html'), page('The dark look, as it ships', '#101215'));
// Taller than any box it is shown in: scaled whole into it, never scrolled (argofab-41); drawn a moment after the page
// has loaded, in a part as tall as the window that hides the rest, which was cut (argofab-72), with a control to press.
writeFileSync(
  join(visuals, 'other.html'),
  page('The light look, as it ships', '#e8eaee', '#22252b', '1600px')
    .replace('</header>', ` <button id="press" onclick="this.textContent='Pressed'">Press</button></header>`)
    .replace(/<main[^]*<\/main>/, (drawn) => `<div id="room" style="height:100vh;overflow:hidden"></div><template id="drawn">${drawn}</template><script>addEventListener('load',()=>setTimeout(()=>document.getElementById('room').append(document.getElementById('drawn').content.cloneNode(true)),300))</script>`),
);
for (const question of QUESTIONS.slice(1)) {
  run(['step', question.step]);
  const shown = question.step === 'look-and-feel' ? ['--alone', 'Keep both as they are', '--show', join(visuals, 'look.html'), '--options', `Keep both as they are::${join(visuals, 'calm.html')}|Change the light look::${join(visuals, 'other.html')}|A theme of my own`] : [];
  run(['ask', ...question.ask.filter((one, at, all) => !shown.length || (one !== '--options' && all[at - 1] !== '--options')), ...shown]);
  const said = waitForAnswer();
  run(['note', `${question.label}: ${answerOf(said)}`]);
}
run(['extensions', 'set'], ['Google Drive | open and save levels in their own Drive | their own OAuth client id', 'itch.io | publish a build of the level | their own API key'].join('\n'));
run(['step', 'approve the spec']);
run(['say', 'I have what I need. Here is the spec: approve it, or ask for changes.']);
let version = 1;
// From here what the person writes beside the spec or the prototype is a change to both.
reviewing = true;
let prototypeVersion = 1;
// Two figures for the spec, made beforehand; a third it names is not there, and is reported.
const figures = mkdtempSync(join(tmpdir(), 'standin-figures-'));
writeFileSync(join(figures, 'level.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#ddd"/><text x="20" y="40" font-size="24">The level</text></svg>');
writeFileSync(join(figures, 'tiles.png'), Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000' + '1f15c4890000000d49444154789c6300010000050001' + '0d0a2db40000000049454e44ae426082', 'hex'));
run(['spec', 'write', '--figures', figures], SPEC(version, ''));
// The first prototype on standard input; later ones from a file, as an agent writes them.
run(['prototype', 'write'], PROTOTYPE(prototypeVersion, ''));
const scratch = mkdtempSync(join(tmpdir(), 'standin-'));
// The plan drafted with the spec, on the Mythwright board, for the person to review beside it before approving.
plan();
for (;;) {
  const said = waitForAnswer();
  if (said.includes('approved')) {
    team();
    break;
  }
  const beside = said.includes('wrote to you, looking at');
  if (beside || said.includes('asks for changes')) {
    const asked = said.match(/> (.*)/)?.[1] ?? '';
    if (beside || /changes to (version \d+ of )?the spec|changes to the spec/.test(said) || said.includes('and the prototype')) {
      version += 1;
      run(['spec', 'write', '--figures', figures], SPEC(version, `Changed as asked: ${asked}`));
    }
    if (beside || said.includes('the prototype')) {
      prototypeVersion += 1;
      const file = join(scratch, 'prototype.html');
      writeFileSync(file, PROTOTYPE(prototypeVersion, `Changed as asked: ${asked}`));
      run(['prototype', 'write', file]);
    }
  }
}
rmSync(scratch, { recursive: true, force: true });
rmSync(visuals, { recursive: true, force: true });

/** What a run that is to fail said, or a throw where it did not fail. */
function refused(args, input) {
  const done = spawnSync(process.execPath, [cli, ...args, '--url', url], { input, encoding: 'utf8' });
  if (done.status === 0) throw new Error(`${id} ${args.join(' ')} was to be refused, and was not`);
  console.log(`[stand-in] ${id} ${args[0]} (refused) → ${done.stderr.trim().split('\n')[0]}`);
  return done.stderr;
}

/** With the spec: the build plan written to the Mythwright board (a plan with a circle refused first), one card changed by its id there. */
function plan() {
  const card = (id, title, kind, priority, labels, after, milestone, done, partOf = '') =>
    `[[card]]\nid = "${id}"\ntitle = "${title}"\nkind = "${kind}"\npriority = "${priority}"\nlabels = [${labels.map((one) => `"${one}"`).join(', ')}]\nafter = [${after.map((one) => `"${one}"`).join(', ')}]\nmilestone = "${milestone}"\ndone = "${done}"\n${partOf ? `part_of = "${partOf}"\n` : ''}`;
  // A kind of its own: an epic, whose parts are the cards that make it.
  // The project named after the application, not after the person's first words.
  const project = '[project]\nname = "tile-forge"\ntitle = "Tile Forge"\n\n';
  const kinds = project + '[[kind]]\nname = "epic"\ndescription = "A larger piece of the editor, made of cards"\ncolour = "accent"\n';
  const cards = [
    card('editing', 'Editing levels', 'epic', 'high', ['canvas'], [], 'First playable', 'A level is drawn, edited and kept.'),
    card('canvas', 'Tile canvas with pan and zoom', 'feature', 'high', ['canvas'], [], 'First playable', 'The level draws; wheel zooms about the pointer; space-drag pans.'),
    card('tiles', 'Place and move tiles', 'feature', 'high', ['canvas'], ['canvas'], 'First playable', 'Click places the chosen tile; drag moves a selection.', 'editing'),
    card('layers', 'Layers panel', 'feature', 'normal', ['panels'], ['canvas'], 'First playable', 'Add, hide, reorder and lock layers.', 'editing'),
    card('undo', 'Undo and redo', 'task', 'normal', ['core'], ['tiles'], 'First playable', 'Every edit undoes; Ctrl+Z and Ctrl+Shift+Z.', 'editing'),
    card('save', 'Save levels as JSON', 'feature', 'high', ['files'], ['tiles', 'layers'], 'First playable', 'Save and open a level; the file round-trips.'),
    card('minimap', 'Minimap', 'feature', 'low', ['panels'], ['canvas'], 'Polish', 'Shows the whole level; a click moves the view.'),
    card('keys', 'Keys for every command and the ? sheet', 'task', 'normal', ['core'], [], 'Polish', 'Every command has a key; ? lists them.'),
    card('drive', 'Google Drive extension', 'feature', 'low', ['extensions'], ['save'], 'Polish', 'Off until connected with their OAuth client id.'),
    card('zoom-bug', 'Zoom jumps on trackpads', 'bug', 'normal', ['canvas'], ['canvas'], '', 'Pinch zoom is smooth on a trackpad.'),
  ];
  // A plan whose cards wait on each other in a circle is refused whole, saying which.
  refused(['plan', 'write'], kinds + cards.join('\n').replace('title = "Tile canvas with pan and zoom"\nkind = "feature"\npriority = "high"\nlabels = ["canvas"]\nafter = []', 'title = "Tile canvas with pan and zoom"\nkind = "feature"\npriority = "high"\nlabels = ["canvas"]\nafter = ["save"]'));
  run(['plan', 'write'], `${kinds}\n${cards.join('\n')}`);
  // The plan read back with the board's ids, one card changed by its id there, and written again.
  const toml = run(['plan', 'toml']);
  const first = toml.match(/id = "([^"]+)"\ntitle = "Minimap"\nkind = "feature"\npriority = "low"/)[1];
  run(['plan', 'write'], toml.replace(`id = "${first}"\ntitle = "Minimap"\nkind = "feature"\npriority = "low"`, `id = "${first}"\ntitle = "Minimap"\nkind = "feature"\npriority = "normal"`));
  run(['plan']);
}

/** After approval: the team proposed, then the person's changes, comments and the start waited for. */
function team() {
  // Approved: the interview goes on at the agent fleet. The team that builds it, from the programs the factory has,
  // drawn and shown beside a question about it, one at a time; the answer changes it.
  const teamToml = (reviewers) =>
    [
      `[review]\nseats = ${reviewers}\nneeded = 1\n`,
      '[[agent]]\nname = "me"\ninterviewer = true\ndoes = "discuss"\n',
      '[[agent]]\nname = "lead"\ndoes = "lead"\nprogram = "claude"\nmodel = "m1"\n',
      '[[agent]]\nname = "canvas"\ndoes = "work"\nworkstreams = ["canvas"]\nprogram = "claude"\nmodel = "m1"\nmay = "edit"\n',
      '[[agent]]\nname = "panels"\ndoes = "work"\nworkstreams = ["panels", "core"]\nprogram = "claude"\nmodel = "m1"\ncount = 2\n',
      '[[agent]]\nname = "files"\ndoes = "work"\nworkstreams = ["files", "extensions"]\nprogram = "builtin"\n',
      `[[agent]]\nname = "review"\ndoes = "review"\nprogram = "builtin"\nmay = "read"\ncount = ${reviewers}\n`,
    ].join('\n');
  run(['programs']);
  run(['team', 'propose'], teamToml(1));
  const picture = join(scratch, 'team.svg');
  run(['team', 'diagram', '--out', picture]);
  run(['ask', 'Who should review the work?', '--options', 'One reviewer|A council of two', '--show', picture]);
  const fleet = waitForAnswer();
  if (fleet.includes('A council of two')) run(['team', 'propose'], teamToml(2));
  run(['note', `Fleet: reviewed by ${fleet.includes('A council of two') ? 'a council of two' : 'one reviewer'}`]);
  run(['say', 'A lead to keep the plan, a worker for each workstream that can go at once, and reviewers on another program.']);
  // Then the plan, drafted with the spec, looked at again with the fleet in mind; the workspace's setup; the start.
  run(['step', 'plan']);
  // What Mythwright sets up for it, read from what Mythwright offers.
  run(['offers']);
  const contract = join(scratch, 'build-times.toml');
  writeFileSync(contract, 'name = "build-times"\n');
  run(
    ['setup', 'propose'],
    [
      `[[item]]\nname = "dev"\nkind = "environment"\ngives = "Where the editor is run while it is built."\nrun = ["project", "environment", "{project}", "dev", "add"]\n`,
      `[[item]]\nname = "Build times"\nkind = "pipeline"\ngives = "Each build's time, kept in a table and charted."\nrun = ["pipeline", "set", "{project}", "${contract}"]\n`,
      `[[item]]\nname = "How it is built"\nkind = "pages"\ngives = "The project's first page: the approved spec and its decisions."\nrun = ["page", "make", "Tile Forge: how it is built", "--project", "{project}"]\n`,
      `[[item]]\nname = "Design library"\nkind = "design"\ngives = "Tokens and components the editor's panels are drawn from."\nrun = ["design", "init", "{project}"]\n`,
    ].join('\n'),
  );
  run(['step', 'workspace setup']);
  run(['step', 'build']);
  for (let tries = 0; tries < 200; tries++) {
    const said = run(['wait', '--timeout', '30']);
    const pin = said.match(/said (?:more )?about card .*\(pin (p\d+)\)/);
    if (pin) run(['reply', pin[1], 'I will split it into two cards: undo first, then redo.']);
    if (said.includes('changed the team')) run(['team']);
    if (said.includes('started the build')) {
      run(['say', 'Thank you. The build has started in Mythwright; the team takes it from here.']);
      console.log('[stand-in] done: the build has started');
      return;
    }
  }
  throw new Error('the person did not start the build in 200 waits');
}
