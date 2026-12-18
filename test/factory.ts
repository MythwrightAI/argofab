// The build's door to Mythwright against a real factory of its own (decision 0019): the program `mw` is, started on
// a free port with a home and data under target/, never the person's factory. A session approved beforehand, its
// project made, a plan written by the agent (a circle refused first), the person's edits from the panel, a card
// changed in Mythwright itself and seen by the panel through its events, and a card taken away; then an interview held
// in a channel (test/factory-channel.ts). It keeps the stand-ins (test/standin-mw.mjs, test/standin-factory.mjs)
// honest: the same commands and routes, answered by the real thing.
//
//   node test/factory.ts
//
// Not part of ./check: it needs Mythwright installed (`mw` on the path, or MW_PROGRAM naming it).

import './hermetic.ts';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { Store } from '../server/store.ts';
import { brand, ROOT } from '../shared/brand.ts';
import { channelled } from './factory-channel.ts';
import { toRelease } from '../shared/gates.ts';

const which = spawnSync('sh', ['-c', 'command -v mw'], { encoding: 'utf8' }).stdout.trim();
const program = process.env.MW_PROGRAM ?? (which ? realpathSync(which) : '');
if (!program) {
  console.error('There is no mw here: install Mythwright, or name its program with MW_PROGRAM.');
  process.exit(1);
}
const port = await new Promise<number>((done) => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const at = (probe.address() as { port: number }).port;
    probe.close(() => done(at));
  });
});
const factory = `http://127.0.0.1:${port}`;
mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'factory-'));
const home = join(scratch, 'home');
mkdirSync(home);
const env = { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: home };
const mw = (...args: string[]) => {
  const done = spawnSync(program, [...args, '--json', '--url', factory], { env, encoding: 'utf8' });
  if (done.status !== 0) throw new Error(`mw ${args.join(' ')}: ${done.stderr}`);
  return JSON.parse(done.stdout || '{}');
};

const daemon = spawn(program, ['up', '--data', join(scratch, 'mw'), '--listen', `127.0.0.1:${port}`], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let served: Awaited<ReturnType<typeof serve>> | null = null;
const said = (line: string) => console.log(`ok     ${line}`);
try {
  await new Promise<void>((done, failed) => {
    let kept = '';
    daemon.stdout!.on('data', (part: Buffer) => {
      kept += part.toString();
      if (kept.includes('is running at')) done();
    });
    daemon.once('exit', (code) => failed(new Error(`the factory stopped as it started (${code})`)));
  });
  said(`a factory of its own runs at ${factory}, with its home under target/`);

  // A session approved beforehand, as an interview leaves one.
  const data = join(scratch, 'data');
  const store = new Store(data);
  const session = store.create('person');
  store.write(session, { kind: 'brief', from: 'person', text: 'A level editor' });
  store.write(session, { kind: 'spec', from: 'agent', version: 1, text: '# Tile Forge\n' });
  store.write(session, { kind: 'approved', from: 'person', version: 1, prototype: null });

  // The server asks the factory with a key of its own (Mythwright the only authority, its decision 0043): before it is
  // granted, it says how to grant one, and never reads the person's sign-in at the scratch home; granted once by the
  // person's mw (`grant`), with only the scopes it needs; a refusal of the factory is said in its words; and revoked,
  // it stops at once, saying how to grant it again. The agents' own credentials are kept at the scratch home too.
  process.env.HOME = home;
  const config = join(scratch, 'argofab-config');
  process.env.ARGOFAB_CONFIG_DIR = config;
  served = await serve({ port: 0, data, mw: program, mwUrl: factory });
  const panel = await signIn(`http://127.0.0.1:${served.port}`, data);
  const ungranted = await panel(`http://127.0.0.1:${served.port}/api/factory`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.match(JSON.stringify(await ungranted.json()), /holds no key for Mythwright at .*grant --factory http/);
  const grant = () => {
    const granted = spawnSync(process.execPath, [join(ROOT, 'cli', 'main.ts'), 'grant', '--factory', factory], { env: { ...env, ARGOFAB_CONFIG_DIR: config, ARGOFAB_MW: program }, encoding: 'utf8' });
    assert.equal(granted.status, 0, granted.stderr);
    assert.match(granted.stdout, /holds its own key/);
  };
  grant();
  // The person, for what the play itself asks of the factory as them: a key of theirs, as their own scripts would hold.
  const person = spawnSync(program, ['key', 'check-person', '--url', factory], { env, encoding: 'utf8' }).stdout.trim();
  assert.ok(person, 'a key of the person\'s for the play');
  const listed = mw('keys');
  const ours = Object.values(listed).flat().find((one: any) => one?.name === 'argofab') as any;
  assert.ok(ours, `Mythwright lists the key argofab: ${JSON.stringify(listed).slice(0, 400)}`);
  // The factory's first page is made by whoever manages it, which sets pages up (Mythwright's rule): its owner, as one
  // in use has long since, never the panel's key.
  mw('page', 'make', 'Welcome');
  said(`before a key is granted the panel says how to grant one; grant asks Mythwright for the key argofab, holding ${JSON.stringify(ours.scopes ?? ours.holds ?? '')}`);
  const url = `http://127.0.0.1:${served.port}`;
  const call = async (path: string, body: unknown, credential?: string) => {
    const response = await panel(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const state = async () => (await (await panel(`${url}/api/state`)).json()) as any;
  const until = async (what: string, test: (told: any) => boolean) => {
    for (let tries = 0; tries < 100; tries++) {
      const told = await state();
      if (test(told)) return told;
      await new Promise((done) => setTimeout(done, 100));
    }
    throw new Error(`waited in vain for ${what}; the page was told ${JSON.stringify({ ...(await state()).making, programs: undefined }).slice(0, 600)}`);
  };

  assert.equal((await call('/api/factory', {})).status, 200);
  const made = await until('the project', (told) => told.making?.board);
  assert.equal(made.making.project, 'tile-forge');
  said('the session\'s Mythwright project is made, and its board read');

  const { code } = (await call('/api/invitation', {})).body;
  const { credential } = (await call('/api/agent/join', { invitation: code, name: 'Check' })).body;
  const cards = [
    { id: 'canvas', title: 'Tile canvas, with zoom', kind: 'feature', priority: 'high', labels: ['canvas'], milestone: 'First playable', done: 'The level draws.' },
    { id: 'tiles', title: 'Place tiles', kind: 'feature', labels: ['canvas'], after: ['canvas'], milestone: 'First playable' },
    { id: 'save', title: 'Save as JSON', kind: 'task', labels: ['files'], after: ['tiles'] },
    { id: 'zoom', title: 'Zoom jumps', kind: 'bug', priority: 'low', labels: ['canvas'], after: ['canvas'] },
  ];
  const circle = await call('/api/agent/plan', { cards: cards.map((one) => (one.id === 'canvas' ? { ...one, after: ['save'] } : one)) }, credential);
  assert.equal(circle.status, 409);
  assert.match(circle.body.error, /circle/);
  assert.equal(mw('board', 'tile-forge').items.length, 0, 'nothing of a refused plan is written');
  said('a plan with a circle is refused whole, and nothing of it is written');

  // With them, a kind of the plan's own (an epic), and a card that is its part.
  const kindsToAdd = [{ name: 'epic', description: 'A larger piece made of cards', colour: 'accent' }];
  const written = await call('/api/agent/plan', { cards: [...cards.map((one) => (one.id === 'tiles' ? { ...one, part_of: 'editing' } : one)), { id: 'editing', title: 'Editing', kind: 'epic', labels: ['canvas'] }], kinds: kindsToAdd }, credential);
  assert.equal(written.status, 200, JSON.stringify(written.body));
  const ids = written.body.ids as Record<string, string>;
  const board = mw('board', 'tile-forge');
  const card = (mine: string) => board.items.find((one: any) => one.id === ids[mine]);
  assert.equal(board.items.length, 5);
  assert.equal(card('tiles').more.part_of, ids.editing);
  assert.equal(mw('board', 'parts', ids.editing!).parts[0].id, ids.tiles, 'Mythwright says the epic\'s parts');
  assert.deepEqual(card('tiles').more.after, [ids.canvas]);
  assert.equal(card('canvas').more.priority, 'high');
  assert.equal(card('canvas').body, 'The level draws.');
  assert.equal(card('canvas').title, 'Tile canvas, with zoom');
  assert.equal(card('canvas').status, 'backlog');
  const kinds = new Map(mw('board', 'kinds', 'tile-forge').kinds.map((one: any) => [one.id, one.data.title]));
  assert.equal(kinds.get(card('zoom').more.kind), 'Bug');
  assert.equal(kinds.get(card('editing').more.kind), 'Epic');
  const releases = mw('record', 'list', 'tile-forge', 'releases').records.map((one: any) => one.data.title);
  assert.deepEqual(releases, ['First playable']);
  said('the plan is written as real cards in Backlog: kinds, priorities, labels, Waits on, a release, bodies');

  // A comment on a card from the card's details: one of Mythwright's own, read back from the card's history.
  assert.equal((await call('/api/comment', { id: ids.canvas, body: 'Zoom about the pointer, not the centre' })).status, 200);
  const onCard = await (await panel(`${url}/api/comments/${ids.canvas}`)).json();
  assert.ok(onCard.comments.some((one: any) => one.body === 'Zoom about the pointer, not the centre'), JSON.stringify(onCard));
  said('a comment on a card lands on it in Mythwright, and is read back from its history');
  // Named after the application, by the spec's title.
  assert.equal((await state()).session.state.project, 'tile-forge');
  const told = await until('the board drawn', (one) => one.making.board?.project === 'tile-forge' && one.making.board.cards.length === 5);
  assert.equal(told.making.board.cards.find((one: any) => one.id === ids.tiles).partOf, ids.editing);
  assert.ok(told.making.board.kinds.some((one: any) => one.name === 'epic' && one.colour === 'accent'));
  assert.equal(told.making.board.cards.find((one: any) => one.id === ids.zoom).kind, 'bug');
  said('the page is told the board as Mythwright says it is');

  assert.equal((await call('/api/plan', { id: ids.save, after: [ids.tiles, ids.zoom] })).status, 200);
  assert.deepEqual(mw('board', 'tile-forge').items.find((one: any) => one.id === ids.save).more.after, [ids.tiles, ids.zoom]);
  const refused = await call('/api/plan', { id: ids.canvas, after: [ids.save] });
  assert.equal(refused.status, 409);
  assert.match(refused.body.error, /cannot wait on/);
  assert.equal((await call('/api/plan', { id: ids.canvas, status: 'ready' })).status, 200);
  assert.notEqual(mw('board', 'tile-forge').items.find((one: any) => one.id === ids.canvas).status, 'backlog', 'moved (and, in Ready, taken up by the fleet)');
  said('the person\'s edits are written to Mythwright: a dependency added, a circle refused, a card moved');

  mw('board', 'set', ids.zoom!, 'priority=urgent');
  await until('the change made in Mythwright itself', (one) => one.making.board.cards.find((each: any) => each.id === ids.zoom).priority === 'urgent');
  said('a card changed in Mythwright itself is seen by the panel through the factory\'s events');

  const again = await call('/api/agent/plan', { cards: [{ id: ids.zoom, title: 'Zoom jumps', remove: true }] }, credential);
  assert.equal(again.status, 200, JSON.stringify(again.body));
  assert.equal(mw('board', 'tile-forge').items.length, 4);
  // Mythwright keeps a card's Waits on naming one in the Trash (so a restore puts it back as it was); the plan draws
  // what names nothing on the board as nothing.
  const drawn = await until('the card taken away', (one) => one.making.board.cards.length === 4);
  assert.ok(mw('board', 'tile-forge').items.find((one: any) => one.id === ids.save).more.after.includes(ids.zoom));
  assert.deepEqual(drawn.making.board.cards.find((one: any) => one.id === ids.save).after, [ids.tiles]);
  assert.ok(!drawn.making.board.cards.some((one: any) => one.id === ids.zoom));
  said('a card the plan takes away goes to Mythwright\'s Trash; what still names it there is drawn as waiting on nothing');
  // The team, and Build: made in Mythwright and checked, then the whole plan set going (argofab-130).
  // Every member the factory runs is on the built-in program, so no agent's real program is started.
  const keys = await call('/api/agent/plan', { cards: [{ id: 'keys', title: 'Keys and the ? sheet', kind: 'task', labels: ['ui'] }] }, credential);
  assert.equal(keys.status, 200, JSON.stringify(keys.body));
  const members = [
    { name: 'me', interviewer: true, does: 'discuss' },
    { name: 'lead', does: 'lead', program: 'builtin' },
    { name: 'canvas', does: 'work', workstreams: ['canvas'], program: 'builtin' },
    { name: 'shell', does: 'work', workstreams: ['ui', 'files'], program: 'builtin', count: 2 },
    { name: 'review', does: 'review', program: 'builtin', may: 'read' },
    { name: 'guest', does: 'discuss', brought: true },
  ];
  const proposed = await call('/api/agent/team', { members }, credential);
  assert.equal(proposed.status, 200, JSON.stringify(proposed.body));
  // The person keeps them all, and the one that only reviews is who approves.
  assert.equal((await call('/api/team', { members: proposed.body.entry.team.members.map((one: any) => ({ ...one, proposed: false })), review: { approves: 'another' } })).status, 200);
  const items = [
    { name: 'staging', kind: 'environment', gives: 'Where it is tried before it goes out', run: ['project', 'environment', '{project}', 'staging', 'add'] },
    { name: 'Builds', kind: 'channel', gives: 'Where builds are said', run: ['channel', 'create', '{project}-builds', '--project', '{project}'] },
    { name: 'How it is built', kind: 'pages', gives: 'The first page of its library', run: ['page', 'make', 'Tile Forge: how it is built', '--project', '{project}'] },
    { name: 'Not this', kind: 'other', gives: 'Left out by the person', run: ['channel', 'create', '{project}-left', '--project', '{project}'], keep: false },
  ];
  assert.equal((await call('/api/agent/setup', { items }, credential)).status, 200);
  const before = mw('board', 'tile-forge').items.filter((one: any) => one.status === 'backlog').map((one: any) => one.id);
  // The whole plan is set going (argofab-130): every card but the epics, the next milestone held for the person.
  const going = toRelease((await state()).making.board, { passed: [], milestones: true, released: [] });
  // An environment takes `shell`, which the key does not hold: the person is told to run it as themselves, does, and
  // leaves it out; nothing was moved meanwhile.
  const held = await call('/api/start', {});
  assert.equal(held.status, 409);
  assert.match(held.body.error, /takes more than the panel's key holds \(argofab is not allowed to do this \(needs `shell`\)\)\. Run it yourself in a terminal, as you: mw project environment tile-forge staging add/);
  mw('project', 'environment', 'tile-forge', 'staging', 'add');
  assert.equal((await call('/api/agent/setup', { items: items.map((one) => (one.name === 'staging' ? { ...one, keep: false } : one)) }, credential)).status, 200);
  const start = await call('/api/start', {});
  assert.equal(start.status, 200, `${JSON.stringify(start.body)}\n${mw('agent', 'list').agents.map((one: any) => `${one.name} ${one.project} ${one.role} ${one.active}`).join('\n')}`);
  const fleet = mw('agent', 'list').agents.filter((one: any) => one.project === 'tile-forge' && one.active !== false).map((one: any) => one.name).sort();
  assert.deepEqual(fleet, ['tile-forge-canvas-1', 'tile-forge-guest', 'tile-forge-lead-1', 'tile-forge-review-1', 'tile-forge-shell-1', 'tile-forge-shell-2']);
  const stages = mw('record', 'list', 'tile-forge', 'stages').records;
  const work = stages.find((one: any) => one.data.does === 'work').data;
  assert.equal(work.gives, 'labels');
  assert.deepEqual(work.gives_to, ['label:canvas=role:canvas', 'label:ui=role:shell', 'label:files=role:shell']);
  assert.match(start.body.invitations[0].invitation, /^enrol_/);
  assert.deepEqual(start.body.said, [], 'the brought agent is added to the project\'s channel');
  assert.equal(start.body.invitations[0].name, 'tile-forge-guest');
  const keysCard = written.body.ids.keys ?? keys.body.ids.keys;
  assert.ok(going.length > 1 && going.includes(keysCard), JSON.stringify(going));
  assert.deepEqual((await state()).session.state.building.cards, going);
  const after = mw('board', 'tile-forge').items;
  assert.ok(going.every((id) => after.find((one: any) => one.id === id).status !== 'backlog'), 'each went to Ready (and the fleet may have taken one)');
  assert.deepEqual(after.filter((one: any) => one.status === 'backlog').map((one: any) => one.id).sort(), before.filter((id: string) => !going.includes(id)).sort(), 'the epics stay in Backlog');
  assert.ok(mw('project', 'environment', 'tile-forge').environments?.some?.((one: any) => one.name === 'staging') ?? JSON.stringify(mw('project', 'environment', 'tile-forge')).includes('staging'), 'the environment is made');
  const channels = JSON.stringify(mw('channel', 'list'));
  assert.ok(channels.includes('tile-forge-builds') && !channels.includes('tile-forge-left'), 'what the person kept is set up, and only that');
  assert.ok(JSON.stringify(mw('page', 'list')).includes('Tile Forge: how it is built'));
  assert.deepEqual((await state()).session.state.setUp, ['Builds', 'How it is built']);
  said('Build sets up what the person kept (a channel, a page) before the team and the cards; an environment, which takes more than the key holds, is the person\'s to run as themselves');
  said('Build makes the team in Mythwright (rows, routing by workstream, a brought agent invited), checks it, then sets the whole plan going but the epics');
  // Another session's draft: named by its spec's title, renamed from the panel to the name its plan then gives (the
  // factory starts again to carry the new id; the old answers as an alias), then forgotten from the panel.
  // A new interview, begun from the front screen (a spec comes after what the person wants made).
  assert.equal((await call('/api/begin', { text: 'A draft of a thing' })).status, 200);
  assert.equal((await call('/api/agent/spec', { text: '# Draft thing\n' }, credential)).status, 200);
  assert.equal((await call('/api/agent/plan', { cards: [{ title: 'One' }] }, credential)).status, 200);
  assert.equal((await state()).session.state.project, 'draft-thing');
  assert.equal((await call('/api/agent/plan', { cards: [{ title: 'Two' }], project: { name: 'drafted', title: 'Drafted' } }, credential)).status, 200);
  assert.deepEqual((await state()).session.state.naming, { name: 'drafted', title: 'Drafted' });
  // Another id takes admin, which the key never holds: the person gives it as themselves, and the old id answers.
  const renamed = await call('/api/project/rename', {});
  assert.equal(renamed.status, 409, JSON.stringify(renamed.body));
  assert.match(renamed.body.error, /takes admin in Mythwright, which the panel's key does not hold\. Give it yourself, as you: mw project rename draft-thing "Drafted" --id drafted\./);
  mw('project', 'rename', 'draft-thing', 'Drafted', '--id', 'drafted');
  await until('the panel following the new id', (one) => one.session.state.project === 'drafted' && one.making.board?.project === 'drafted' && one.making.board.cards.length === 2);
  assert.equal(mw('board', 'draft-thing').project, 'drafted', 'the old id answers as an alias');
  said('a draft is named by its spec\'s title; another id takes admin, so the person gives it as themselves, and the panel follows the new id, the old an alias');
  // Forgetting stops what runs for it, which takes `blueprints:run`: the person's, as themselves; the panel lets it go.
  const forgot = await call('/api/project/forget', {});
  assert.equal(forgot.status, 409, JSON.stringify(forgot.body));
  assert.match(forgot.body.error, /takes more than the panel's key holds .*Forget it yourself, as you: stop what runs for it \(mw processes lists it, mw stop <id> stops each\), then mw project forget drafted\./);
  for (const one of mw('processes').instances.filter((each: any) => each.project === 'drafted' && !each.parent)) assert.equal(spawnSync(program, ['stop', String(one.id), '--url', factory], { env }).status, 0);
  mw('project', 'forget', 'drafted');
  assert.ok(!mw('project', 'list').projects.some((one: any) => one.id === 'drafted'));
  const left = mw('processes').instances.filter((one: any) => one.project === 'drafted');
  assert.equal(left.length, 0, `nothing runs for it: ${JSON.stringify(left)}`);
  await until('the panel letting it go', (one) => one.making?.gone === true);
  said('a draft forgotten: stopping what runs for it takes more than the key holds, so the person does it as themselves, and the panel lets it go');
  // Another session named as a project there is (argofab-55): Mythwright refuses the name, saying whose it is; never
  // tile-forge-2. The person calls this one something else, and it is made under that.
  assert.equal((await call('/api/begin', { text: 'Another level editor' })).status, 200);
  assert.equal((await call('/api/agent/spec', { text: '# Tile Forge\n' }, credential)).status, 200);
  const takenPlan = await call('/api/agent/plan', { cards: [{ title: 'One' }] }, credential);
  assert.equal(takenPlan.status, 409, JSON.stringify(takenPlan.body));
  assert.match(String(takenPlan.body.error), /taken|already a project/, String(takenPlan.body.error));
  assert.equal((await state()).making.taken, 'tile-forge');
  assert.ok(!mw('project', 'list').projects.some((one: any) => /^tile-forge-\d$/.test(one.id)), 'never numbered');
  assert.equal((await call('/api/project/use', { called: 'Tile Forge Two' })).status, 200);
  assert.equal((await state()).session.state.project, 'tile-forge-two');
  said(`a name taken is refused in Mythwright's words (${String(takenPlan.body.error).slice(0, 120)}), never numbered, and the person names this one`);
  await channelled(factory, scratch, program, said, person, grant, `key:${ours.id}`);
  // Revoked in Mythwright, the key stops at once, and the panel says how to grant another.
  assert.equal(spawnSync(program, ['key', 'revoke', String(ours.id), '--url', factory], { env }).status, 0);
  assert.equal((await call('/api/sessions/open', { id: session.id })).status, 200);
  const stopped = await call('/api/comment', { id: ids.canvas, body: 'Said after the key was revoked' });
  assert.match(JSON.stringify(stopped.body), new RegExp(`no longer takes ${brand.name}'s key \\(.*\\): it was revoked, or this is another installation of it\\. Grant it a new one \\(.* grant --factory http`));
  said('revoked in Mythwright, the key stops at once, and the panel says how to grant another');
  console.log('factory check passed');
} catch (error) {
  console.error(`failed ${(error as Error).stack ?? error}`);
  process.exitCode = 1;
} finally {
  await served?.close();
  spawnSync(program, ['down', '--url', factory], { env, encoding: 'utf8' });
  if (daemon.exitCode === null) daemon.kill();
  rmSync(scratch, { recursive: true, force: true });
}
