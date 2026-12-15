// A stand-in agent that starts the prototype from an editor template, as AGENT-INSTRUCTIONS.md asks: on the first
// message it names the project, finds the template that fits, writes the prototype from it at once, and asks a
// question that shows one of its panels. Then it waits, taking in each layout change the person makes, until it is
// replaced or the person answers.
//
//   printf '%s' '<invitation>' | node test/standin-template.mjs --url http://127.0.0.1:7794

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withLook } from '../cli/templates.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const id = readFileSync(join(root, 'brand.toml'), 'utf8').match(/^id\s*=\s*"([^"]+)"/m)[1];
const cli = join(root, id);
const at = process.argv.indexOf('--url');
const url = at > 0 ? process.argv[at + 1] : 'http://127.0.0.1:7794';

function run(args, input) {
  const done = spawnSync(process.execPath, [cli, ...args, '--url', url], { input, encoding: 'utf8' });
  if (done.status !== 0) throw new Error(`${id} ${args[0]} failed: ${done.stderr.trim()}`);
  const said = done.stdout.trim();
  console.log(`[stand-in] ${id} ${args.slice(0, 2).join(' ')} → ${args[0] === 'wait' ? said.split('\n').join('\n    ') : said.split('\n')[0]}`);
  return said;
}

// A choice too long for the narrow column beside a preview: it ends in an ellipsis, its words in a tip (argofab-22).
const FOLLOW = 'Neither: keep both as they ship, following the system from morning to evening';
const LONG = 'When a trailer is cut, the music usually leads: the cuts land on its beats, the loud parts carry the action and the quiet parts hold the titles, so the editor could listen to the track and propose where each cut goes, or leave every cut to you on the timeline as a classic editor does, or do both and let you accept its suggestions one by one. Which way should cutting work?';

run(['connect', '--name', 'Template agent', '--model', 'Stand-in 1.0'], readFileSync(0, 'utf8'));
let began = run(['session']).match(/The person began: "(.*)" \(the purpose/)?.[1];
for (let round = 0; !began && round < 200; round++) {
  const said = run(['wait', '--timeout', '30']);
  if (said.includes('You were replaced')) process.exit(0);
  // It connected naming no models: asked for them, it says them (argofab-42).
  if (said.includes('The person asks which models you offer')) run(['model', 'Stand-in 1.0', '--offers', 'Stand-in 1.0|Stand-in 2.0']);
  began = said.match(/began with what they want to build:\n  > (.*)/)?.[1];
}
// The person may have named the project already, on the front screen: their name stands, and the title is refused.
const titled = spawnSync(process.execPath, [cli, 'title', 'Trailer Cutter', '--url', url], { encoding: 'utf8' });
console.log(`[stand-in] ${id} title${titled.status === 0 ? '' : ' (refused)'} → ${(titled.status === 0 ? titled.stdout : titled.stderr).trim().split('\n')[0]}`);
const found = run(['templates', '--find', began]);
const template = found.match(/^([a-z0-9-]+):/m)?.[1] ?? 'video-editor';
run(['prototype', 'from', template, '--title', 'Trailer cut', '--options', '{"tracks":{"video":3,"audio":2}}']);
run(['objectives', 'set'], ['Purpose | What it is for', 'Layout | Where each panel goes', 'Approve the spec | Have it approved'].join('\n'));
run(['step', 'layout']);
run(['ask', 'Is the inspector where you want it?', '--options', 'Yes|Move it', '--show', 'prototype#inspector']);
/** Waits for an answer, taking in each layout change meanwhile; false where it was replaced. */
function answered() {
  for (let round = 0; round < 200; round++) {
    const said = run(['wait', '--timeout', '30']);
    if (said.includes('You were replaced')) return false;
    const change = said.match(/changed the prototype's layout \([a-z0-9-]+\): (.*)\./)?.[1];
    if (change) run(['note', `Layout: ${change}`]);
    const colours = said.match(/set the colours of (.*?): (.*)\./)?.[2];
    if (colours) run(['note', `Colours: ${colours}`]);
    if (said.includes('The person answered') || said.includes('The person skipped')) return true;
    // Words with no choice pressed are judged first (argofab-29): here they answer it, and are taken so.
    const under = said.match(/The person wrote to you under (q\d+)/)?.[1];
    if (under) {
      run(['take', under]);
      return true;
    }
  }
  return false;
}
// Then a long question with three choices, and a last one: the person clicks through the slides between them.
if (answered()) {
  run(['ask', LONG, '--options', 'Cut by hand on the timeline|Let it suggest cuts from the music|Both, with suggestions I accept one by one']);
  // The look, each choice its own editor in that look, as files the agent wrote itself from a template (argofab-23):
  // the image editor, which takes the keyboard as it loads.
  const looks = mkdtempSync(join(tmpdir(), 'standin-looks-'));
  const script = join(process.env[`${id.toUpperCase()}_MOONGLASS`] ?? join(root, '..', 'moonglass'), 'scripts', 'template.mjs');
  for (const [name, theme] of [['dark', 'grid-iron'], ['light', 'grid-iron']]) spawnSync(process.execPath, [script, 'image-editor', '--out', join(looks, `${name}.html`), '--options', JSON.stringify({ theme })]);
  // Each in its look, handed to the page as the person's kept choice, as the panel draws template:<id>{"look":…}
  // (argofab-28: every look ships dark and light, and a template follows the system unless told).
  for (const name of ['dark', 'light']) writeFileSync(join(looks, `${name}.html`), withLook(readFileSync(join(looks, `${name}.html`), 'utf8'), name));
  // The dark one as an agent wrote it from an older template, with no palette line of its own: it is given its look's
  // whole palette as it is served (argofab-34).
  writeFileSync(join(looks, 'dark.html'), readFileSync(join(looks, 'dark.html'), 'utf8').replace(/<meta name="palette"[^>]*>\n?/, ''));
  // Following the system shows a page of its own that says no palette, so no colours to set over it (decision 0040);
  // its words too long for the narrow column beside a preview (argofab-22).
  writeFileSync(join(looks, 'plain.html'), '<!doctype html><title>System</title><body style="background:#f4f4f4"><p>As the system is set</p></body>');
  if (answered()) run(['ask', 'Which look would you change? It ships dark and light, following the system.', '--options', `Dark::${join(looks, 'dark.html')}|Light::${join(looks, 'light.html')}|${FOLLOW}::${join(looks, 'plain.html')}`]);
  if (answered()) {
    run(['step', 'approve the spec']);
    // A remark too long for the panel's two lines: it is drawn clamped, with "more".
    run(['say', 'Cutting by hand with suggestions you accept one by one keeps you in charge of every cut while the editor listens to the track, so the timeline shows where the beats fall and proposes cuts there, and nothing moves until you accept it.']);
    run(['ask', 'Anything else before I write the spec?']);
    answered();
  }
}
