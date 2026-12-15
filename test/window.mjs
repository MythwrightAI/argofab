// The panel in moonglass-window for real, with no window shown: the program `serve --window` would start, given the
// same arguments and `--probe`, which opens the window unseen, loads the page, asks it over the window's channel what
// it found and prints that as one line of JSON. Run apart from the browser check, where the window is built:
//
//   ARGOFAB_WINDOW=<moonglass-window> node test/window.mjs
//
// It needs a display the window can open on (WSLg is one); it never opens the person's own window's folder
// (MOONGLASS_WINDOW_HOME is one of its own under target/).

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { rig, root } from './rig.mjs';
import { commandLine, windowArgs, windowProgram } from '../cli/window.ts';

// The one named, and no other: a check never opens what it finds on the machine.
process.env.ARGOFAB_CHECK = '1';
const program = windowProgram();
if (!program) {
  console.log('window check skipped: no moonglass-window found (name it in ARGOFAB_WINDOW)');
  process.exit(0);
}
const { link, end } = await rig();
const home = mkdtempSync(join(root, 'target', 'window-'));
let failed = 0;
const said = (ok, line) => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok    ' : 'failed'} ${line}`);
};
try {
  const args = windowArgs(program, link(), ['--probe']);
  const ran = spawnSync(program, args, { env: { ...process.env, MOONGLASS_WINDOW_HOME: home }, encoding: 'utf8', timeout: 60_000 });
  const line = (ran.stdout ?? '').split('\n').find((one) => one.startsWith('{')) ?? '';
  let found = null;
  try {
    found = JSON.parse(line);
  } catch {
    // said below
  }
  said(Boolean(found), `${commandLine(program, args)} answered (${line || (ran.stderr ?? '').trim().slice(0, 300) || `exit ${ran.status}`})`);
  if (found) {
    said(found.desktop === true && found.chrome === true && found.id === 'argofab', `the panel found itself in the window and claimed its top (${JSON.stringify(found)})`);
    said(String(found.title ?? '').length > 0, `the window has its title (${found.title})`);
  }
} finally {
  rmSync(home, { recursive: true, force: true });
  await end();
}
console.log(failed ? `window check failed: ${failed} of its checks` : 'window check passed');
process.exit(failed ? 1 : 0);
