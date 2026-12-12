#!/usr/bin/env node
// A stand-in for Mythwright's `mw`, for what the wizard still runs through the command line, since Mythwright's HTTP
// API has no door for it: `mw help` (what Mythwright offers), and the `mw` lines a setup item says. What a setup ran
// is kept, in order, in the JSON file STANDIN_MW_STATE, for a check to read. Never the person's factory.

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

const file = process.env.STANDIN_MW_STATE;
if (!file) {
  console.error('error: STANDIN_MW_STATE says where the stand-in keeps what it ran');
  process.exit(2);
}
const args = process.argv.slice(2).filter((one, at, all) => one !== '--json' && one !== '--url' && all[at - 1] !== '--url');
const state = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { ran: [] };
const fail = (message) => {
  console.error(`error: ${message}`);
  process.exit(1);
};
const [first, second, ...rest] = args;
if (first === 'help') {
  process.stdout.write('Mythwright (the stand-in): a software factory you run yourself.\n\nprojects\n  project environment <project> <env> add   an environment\n  pipeline set <project> <file>             a pipeline that fills a table\n  design init <project>                     its design library\n  page make <title...> --project P          a page of its library\n');
} else if ((first === 'project' && second === 'environment' && rest[2] === 'add') || (first === 'design' && second === 'init') || (first === 'page' && second === 'make') || (first === 'pipeline' && second === 'set')) {
  if (first === 'pipeline' && !existsSync(rest[1])) fail(`there is no file ${rest[1]}`);
  state.ran.push(args.join(' '));
  writeFileSync(`${file}.next`, JSON.stringify(state, null, 2));
  renameSync(`${file}.next`, file);
  process.stdout.write('{"ok": true}\n');
} else fail(`the stand-in does not do \`${args.join(' ')}\``);
