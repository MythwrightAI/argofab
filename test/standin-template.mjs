// A stand-in agent that starts the prototype from an editor template, as AGENT-INSTRUCTIONS.md asks: on the first
// message it names the project, finds the template that fits, writes the prototype from it at once, and asks a
// question that shows one of its panels. Then it waits, taking in each layout change the person makes, until it is
// replaced or the person answers.
//
//   printf '%s' '<invitation>' | node test/standin-template.mjs --url http://127.0.0.1:7794

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

run(['connect', '--name', 'Template agent', '--model', 'Stand-in 1.0'], readFileSync(0, 'utf8'));
let began = run(['session']).match(/The person began: "(.*)" \(the purpose/)?.[1];
for (let round = 0; !began && round < 200; round++) {
  const said = run(['wait', '--timeout', '30']);
  if (said.includes('You were replaced')) process.exit(0);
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
for (let round = 0; round < 200; round++) {
  const said = run(['wait', '--timeout', '30']);
  if (said.includes('You were replaced')) break;
  const change = said.match(/changed the prototype's layout \([a-z0-9-]+\): (.*)\./)?.[1];
  if (change) run(['note', `Layout: ${change}`]);
  if (said.includes('The person answered') || said.includes('The person skipped')) break;
}
