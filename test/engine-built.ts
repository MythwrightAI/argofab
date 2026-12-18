// A plan built for real by the panel's own Mythwright (argofab-125, argofab-130): Build pressed, and a plan of an epic of two
// cards, a checkpoint after it and a card after that played to its end, Go on pressed once the checkpoint is done
// by a team whose agents are a script, on an engine and data of its own under target/. Called by test/engine.ts, and run
// alone with `node test/engine-built.ts`. No real agent is started.
//
// It fails until mythwright-1642 lands, and says so each time: the team's blueprints run with the panel's key, and
// Mythwright refuses them what a card needs (saying `stage.due`, applying `std/lane-round`, using `shell`). That refusal
// alone is the failure waited out. Any other fails the check, and so does a card that reaches Done while the mark
// (WAITS_ON) still stands here, so that it is taken out.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../server/serve.ts';
import { Store } from '../server/store.ts';
import { envName, ROOT } from '../shared/brand.ts';
import { signIn } from './signed.ts';

/** The card of Mythwright's this fails on until it lands; null once a card is to reach Done. */
const WAITS_ON: string | null = 'mythwright-1642';

/** Mythwright refusing whoever applied a blueprint something the blueprint needs, in its words. */
const DENIED = /may not say `|is not allowed to apply `|may not use `/;

/** The stand-in agent: it makes what a card asks at once, and approves what it is asked to decide on. */
const AGENT = String.raw`#!/bin/sh
if [ "$(grep -c 'DECISION:')" -gt 0 ]; then text='It does what the card asks.\nDECISION: approve'; else text='Made it.'; fi
printf '{"type":"done","text":"%s"}\n' "$text"
`;
const PACKAGE = 'extension: builder\ntitle: Builder\ndescription: A stand-in agent.\nagent:\n  program: builder\n  permissions: [read, edit, full]\n  args: []\n  input: ${ turn.prompt }\n  output:\n    - when: ${ event.type == "done" }\n      reply: ${ event.text }\n';

/** Whether the card reached Done, the columns it went through, what failed as the team worked, and its agents' turns. */
export type Played = { done: boolean; went: string[]; refused: string[]; turns: number; wentOn?: boolean };

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Build pressed with the plan, Go on at its checkpoint, until its last card is Done, or `within` ms have gone, or the engine has
 *  refused the team something and said nothing more of the card for five seconds. */
export async function cardPlayed(within = 60_000): Promise<Played> {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'engine-built-'));
  const was = { config: process.env[envName('CONFIG_DIR')], path: process.env.PATH };
  process.env[envName('CONFIG_DIR')] = join(scratch, 'config');
  const bin = join(scratch, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'builder'), AGENT);
  chmodSync(join(bin, 'builder'), 0o755);
  process.env.PATH = `${bin}${delimiter}${process.env.PATH}`;
  const data = join(scratch, 'data');
  const store = new Store(data);
  const session = store.create('person');
  store.write(session, { kind: 'brief', from: 'person', text: 'A level editor' });
  store.write(session, { kind: 'spec', from: 'agent', version: 1, text: '# Tile Forge\n' });
  store.write(session, { kind: 'approved', from: 'person', version: 1, prototype: null });
  const served = await serve({ port: 0, data, engine: true });
  const following = new AbortController();
  const played: Played = { done: false, went: [], refused: [], turns: 0 };
  let heard = Date.now();
  try {
    const engine = served.engine!;
    for (const end = Date.now() + 30_000; !engine.told().running; await pause(50)) {
      assert.equal(engine.told().trouble, null);
      assert.ok(Date.now() < end, 'the engine did not start');
    }
    const url = `http://127.0.0.1:${served.port}`;
    const signed = await signIn(url, data);
    const post = async (path: string, body: unknown = {}, credential?: string) => {
      const response = await signed(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
      const answer = (await response.json()) as any;
      assert.equal(response.status, 200, `${path}: ${JSON.stringify(answer)}`);
      return answer;
    };
    const told = async () => (await (await signed(`${url}/api/state`)).json()) as any;
    const at = `http://127.0.0.1:${readFileSync(join(data, 'engine', 'port'), 'utf8').trim()}`;
    const key = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
    await engine.raised(['admin'], async (way) => {
      const { token } = await way.reach();
      const added = await fetch(`${at}/api/packages`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ source: PACKAGE }) });
      assert.equal(added.status, 200, await added.text());
    });

    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Check' });
    const plan = [
      { id: 'editing', title: 'Editing', kind: 'epic' },
      { id: 'crop', title: 'Crop', part_of: 'editing' },
      { id: 'turn', title: 'Turn', part_of: 'editing', after: ['crop'] },
      { id: 'look', title: 'Look at it', labels: ['checkpoint'], after: ['editing'] },
      { id: 'share', title: 'Share', after: ['look'] },
    ];
    await post('/api/agent/plan', { kinds: [{ name: 'epic', description: 'A large piece', colour: 'accent' }], cards: plan, project: { name: 'tile-forge', title: 'Tile Forge' } }, credential);
    const stands = { program: 'builder', model: 'script', count: 1 };
    await post('/api/agent/team', { members: [{ name: 'me', interviewer: true, does: 'discuss' }, { name: 'maker', does: 'work', ...stands }, { name: 'looker', does: 'review', ...stands }] }, credential);
    await post('/api/team', { members: (await told()).session.state.team.members.map((one: any) => ({ ...one, proposed: false })), review: { approves: 'another' } });

    // Where the card goes and what the engine refuses the team, as its events say it.
    const events = await fetch(`${at}/api/events?topics=${encodeURIComponent('step.failed,board.item.moved,agent.turn.started')}`, { headers: { authorization: `Bearer ${key}`, accept: 'text/event-stream' }, signal: following.signal });
    assert.equal(events.status, 200);
    void (async () => {
      let kept = '';
      for await (const part of events.body!) {
        kept += Buffer.from(part).toString('utf8');
        for (let end = kept.indexOf('\n\n'); end >= 0; end = kept.indexOf('\n\n')) {
          const line = kept.slice(0, end).split('\n').find((one) => one.startsWith('data:'));
          kept = kept.slice(end + 2);
          const event = line ? JSON.parse(line.slice(5)) : {};
          if (event.topic) heard = Date.now();
          if (event.topic === 'board.item.moved') played.went.push(String(event.data.to));
          else if (event.topic === 'agent.turn.started') played.turns += 1;
          else if (event.topic === 'step.failed') played.refused.push(String(event.data.error));
        }
      }
    })().catch(() => undefined);

    await post('/api/start');
    for (const end = Date.now() + within; Date.now() < end && !played.done; await pause(200)) {
      // Done as the panel shows it, not only as the engine says.
      const cards = (await told()).making?.board?.cards ?? [];
      const look = cards.find((one: any) => one.title === 'Look at it');
      if (look?.status === 'done' && !played.wentOn) played.wentOn = (await post('/api/goon', { gate: `card:${look.id}` }), true);
      played.done = cards.find((one: any) => one.title === 'Share')?.status === 'done';
      if (played.refused.some((one) => DENIED.test(one)) && Date.now() - heard > 5_000) break;
    }
    return played;
  } finally {
    following.abort();
    await served.close();
    process.env.PATH = was.path;
    if (was.config === undefined) delete process.env[envName('CONFIG_DIR')];
    else process.env[envName('CONFIG_DIR')] = was.config;
    rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

/** What came of a card played, as a line of the check; an error where it is not what is to be. */
export function builtSaid({ done, went, refused, turns }: Played, waits: string | null = WAITS_ON): string {
  const seen = `its cards went ${went.join(', ')}, with ${turns} turn${turns === 1 ? '' : 's'} of the team's agents`;
  if (done) {
    if (waits) throw new Error(`A card is built and reaches Done (${seen}), and this check still expects it not to: ${waits} has landed. Set WAITS_ON to null in test/engine-built.ts.`);
    return `ok     Build has a plan worked, reviewed and Done by a team of stand-in agents, an epic done as its parts were and Go on pressed at its checkpoint: ${seen}`;
  }
  const denied = refused.find((one) => DENIED.test(one));
  if (waits && denied) return `FAILS  as it will until ${waits} lands: Build starts no work (argofab-125). ${seen}; Mythwright said: ${denied}`;
  throw new Error(`The card did not reach Done: ${seen}${refused.length ? `; what failed: ${refused.join('; ')}` : ', and nothing was refused'}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(builtSaid(await cardPlayed()));
  process.exit(0);
}
