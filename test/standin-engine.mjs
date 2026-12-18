#!/usr/bin/env node
// A stand-in for the program of the panel's own Mythwright (server/engine.ts, argofab-64): `serve` answers as the
// stand-in factory on the port it is given and says so as Mythwright does, refusing a folder that is being served; `login --here`
// signs in as its owner where the folder is the one served there; and the rest is the stand-in `mw`. It keeps its state
// beside the data folder, or where STANDIN_FACTORY says. STANDIN_ENGINE_ENDS has `serve` end as it starts. It says it
// is the version checked-with.toml names, as `version --json` and as its API's meta, or STANDIN_ENGINE_VERSION; with
// that `none`, `version` fails and the meta says the checked-with one.

import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => args[args.indexOf(`--${name}`) + 1];
const fail = (code, message) => {
  console.error(`error: ${message}`);
  process.exit(code);
};
const settings = join(process.env.XDG_CONFIG_HOME ?? '/nowhere', 'mythwright');
const tested = readFileSync(new URL('../checked-with.toml', import.meta.url), 'utf8').match(/^mythwright\s*=\s*"([^"]+)"/m)?.[1] ?? '';
const asked = process.env.STANDIN_ENGINE_VERSION;
const version = asked && asked !== 'none' ? asked : tested;

if (args[0] === 'version') {
  if (asked === 'none') fail(2, 'the stand-in was told to say no version');
  console.log(args.includes('--json') ? JSON.stringify({ product: 'Mythwright', program: 'mw', version }) : `Mythwright ${version}`);
} else if (args[0] === 'serve') {
  const data = flag('data');
  const serving = join(data, 'serving');
  const log = process.env.STANDIN_ENGINE_LOG;
  if (log) appendFileSync(log, `${JSON.stringify({ pid: process.pid, data, listen: flag('listen'), mw: Object.keys(process.env).filter((name) => /^(MW|FACTORY)_/.test(name)), settings: process.env.XDG_CONFIG_HOME })}\n`);
  if (process.env.STANDIN_ENGINE_ENDS) fail(1, 'the stand-in was told to end as it starts');
  const at = existsSync(serving) ? readFileSync(serving, 'utf8').trim() : '';
  if (at && (await fetch(`http://${at}/api/meta`).then(() => true, () => false))) fail(3, `the factory at ${data} is already running, at http://${at}: a factory has one daemon. Nothing was started.`);
  const { standinFactory } = await import('./standin-factory.mjs');
  const end = () => {
    rmSync(serving, { force: true });
    process.exit(0);
  };
  const factory = await standinFactory({ file: process.env.STANDIN_FACTORY ?? join(data, '..', 'standin.json'), port: Number(flag('listen').split(':')[1]), engine: { data, end, version }, work: process.env.STANDIN_ENGINE_WORK !== 'none' }).catch((error) => fail(3, `the address ${flag('listen')} is something else's (${error.code}).`));
  writeFileSync(serving, `${flag('listen')}\n`);
  process.once('SIGTERM', end);
  console.log(`Mythwright is running at ${factory.url}`);
} else if (args[0] === 'login') {
  const at = existsSync(join(flag('data'), 'serving')) ? readFileSync(join(flag('data'), 'serving'), 'utf8').trim() : '';
  if (flag('url') !== `http://${at}`) fail(1, `this command line cannot read the data folder of the factory served at ${flag('url')}`);
  const { token } = await (await fetch(`${flag('url')}/standin/owner`, { method: 'POST' })).json();
  mkdirSync(settings, { recursive: true });
  writeFileSync(join(settings, 'session.json'), JSON.stringify({ url: flag('url'), token }));
} else await import('./standin-mw.mjs');
