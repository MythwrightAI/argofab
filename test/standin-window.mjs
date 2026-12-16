#!/usr/bin/env node
// A stand-in for moon glass's window program (ARGOFAB_WINDOW in the checks), so no check ever opens a window on
// anyone's screen. It loads the page its `--url` names as the window would, and writes one line of JSON to the file
// STANDIN_WINDOW_LOG: the arguments it was given, what the page answered and the policy it was held to.

import { appendFileSync } from 'node:fs';

const args = process.argv.slice(2);
const of = (flag) => args[args.indexOf(flag) + 1];
const log = process.env.STANDIN_WINDOW_LOG;
const url = of('--url');
const said = { args, id: of('--id'), title: of('--title') };
try {
  const answer = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  const page = await answer.text();
  // The page around holds the prototype in a frame: what that one is held to, too.
  const inside = page.match(/(?:<iframe src|data-src)="([^"]+)"/)?.[1];
  const framed = inside ? await fetch(new URL(inside, url), { signal: AbortSignal.timeout(10_000) }) : null;
  Object.assign(said, { inside: framed && { status: framed.status, policy: framed.headers.get('content-security-policy') ?? '' } });
  Object.assign(said, { status: answer.status, policy: answer.headers.get('content-security-policy') ?? '', named: page.match(/<title>([^<]*)<\/title>/i)?.[1] ?? '', bytes: page.length });
} catch (error) {
  Object.assign(said, { status: 0, error: String(error) });
}
if (log) appendFileSync(log, `${JSON.stringify(said)}\n`);
