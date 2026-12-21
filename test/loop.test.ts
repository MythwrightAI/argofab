// The whole loop with no real agent program and no browser: the server, the stand-in agent driving the real command
// line, and a person played here through the panel's own API, who reacts to the events the page would get.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Told } from '../server/serve.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { brand, envName, ROOT } from '../shared/brand.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';

const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(600, 7)]);

test('a stand-in agent connects, interviews the person, answers their question and has its spec and prototype approved', { timeout: 120_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'loop-'));
  // The build is made with Mythwright from approval on: here a stand-in mw, its board a file of the scratch folder.
  // A stand-in factory over HTTP (its state in mw.json), signed in to as the person would be (MW_TOKEN), and a
  // stand-in mw for what the API has no door for (what it ran in mw-ran.json).
  process.env.STANDIN_MW_STATE = join(scratch, 'mw-ran.json');
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const served = await serve({ port: 0, data: join(scratch, 'data'), mw: join(ROOT, 'test', 'standin-mw.mjs'), mwUrl: factory.url, mwToken: 'standin-token' });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const post = async (path: string, body: unknown = {}) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const answer = await response.json();
    assert.ok(response.ok, `${path}: ${JSON.stringify(answer)}`);
    return answer;
  };
  const events = new AbortController();
  let circleSaid = '';
  let startedWith: { invitations: { name: string; invitation: string }[] } = { invitations: [] };
  let agent: ReturnType<typeof spawn> | null = null;
  try {
    // Requests that do not name this server as their host are refused; those that do are answered only for a page
    // signed in (its cookie and page key), and the person's routes take JSON alone. (fetch will not send another host,
    // so node's own client asks.)
    const asHost = (host: string, signed = true) =>
      new Promise<number>((resolve, reject) => request({ port: served.port, host: '127.0.0.1', path: '/api/state', headers: { host, ...(signed ? { cookie: fetch.cookie, 'x-page-key': fetch.key } : {}) } }, (answer) => resolve(answer.resume().statusCode ?? 0)).on('error', reject).end());
    assert.equal(await asHost(`evil.example:${served.port}`), 421);
    assert.equal(await asHost(`127.0.0.1:${served.port}`), 200);
    assert.equal(await asHost(`localhost:${served.port}`), 421, 'localhost is for a prototype that runs by itself');
    assert.equal(await asHost(`127.0.0.1:${served.port}`, false), 401, 'the right host with no cookie or page key, as any local process may send');
    assert.equal((await fetch(`${url}/api/answer`, { method: 'POST', body: 'question=q1' })).status, 415);
    assert.equal((await fetch(`${url}/api/agent/session`)).status, 401);

    // The person begins on the front screen, before any agent is connected: that answers the purpose. Beginning
    // again, once an interview has begun, starts a new one and keeps the first.
    const first = await post('/api/begin', { text: 'A photo browser' });
    const second = await post('/api/begin', { text: 'A level editor for a 2D platformer' });
    assert.notEqual(second.session, first.session);
    // With the interview in files there is no factory at it: nothing to run for the person.
    assert.deepEqual(await post('/api/programs'), { interview: 'files', programs: [], addable: [] });
    const { code, instructions } = await post('/api/invitation');
    assert.ok(instructions.includes(code) && instructions.includes(url) && !instructions.includes('{{'), 'the lines to paste carry the invitation and the address');
    assert.ok(instructions.split('\n').length <= 5 && /do not build any of it/.test(instructions) && /MCP connection to this panel/.test(instructions) && /wait` again and again without ending your turn/.test(instructions) && /wait --forever` running in the background instead only if your program wakes you/.test(instructions), 'and are a few lines: interview me, build nothing, an MCP connection where there is one, the connect command, and to wait again and again in the same turn, in the background only for a program woken by it');
    const everything = (await (await fetch(`${url}/api/instructions`)).json()) as { version: string; text: string };
    assert.ok(everything.text.startsWith(`${brand.name}'s instructions, version ${everything.version}`) && everything.text.includes('## The commands') && !everything.text.includes('{{'), 'everything the agent is told, with its version at the top');
    assert.ok(instructions.includes(`version ${everything.version}`), 'the lines pasted name the version the agent is told');

    // The person, following the page's events.
    const done = new Promise<Told>((resolve, reject) => {
      const answered = new Set<string>();
      const answeredSpecs = new Set<number>();
      let asked = false;
      let planned = false;
      let started = false;
      const react = async (told: Told) => {
        const state = told.session?.state;
        if (!state) return;
        if (state.open && !answered.has(state.open.id)) {
          const open = state.open;
          answered.add(open.id);
          if (!asked) {
            asked = true;
            await post('/api/message', { text: 'Can it run offline?' });
            // The person adds a step of their own mid-interview, after the users.
            const steps = state.steps.map(({ id, name, learn }) => ({ id, name, learn }));
            steps.splice(2, 0, { id: '', name: 'Budget', learn: 'How much it may cost to make and run' });
            await post('/api/steps', { steps });
          }
          // Where several may be chosen, the person picks every one: what they pick is in scope.
          const chosen = open.multi ? open.options : open.options.slice(0, 1);
          // With the first answer, a mockup attached: uploaded as it is, then named by the answer.
          const files: string[] = [];
          if (open.id === 'q1') {
            const uploaded = await fetch(`${url}/api/files?name=${encodeURIComponent('mockup one.png')}&type=image/png`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: PNG });
            assert.ok(uploaded.ok, await uploaded.clone().text());
            files.push((await uploaded.json()).file.id);
          }
          await post('/api/answer', { question: open.id, chosen, text: open.id === 'q1' ? 'and later my team' : '', files });
        }
        // The person answers once the spec and a prototype written after it are both there.
        if (state.phase === 'spec' && state.spec && state.prototype && state.prototype.seq > state.spec.seq && !answeredSpecs.has(state.spec.version)) {
          answeredSpecs.add(state.spec.version);
          if (state.spec.version === 1) {
            await post('/api/changes', { version: 1, text: 'Add a minimap', about: 'both' });
          } else {
            const stale = await fetch(`${url}/api/approve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ version: state.spec.version, prototype: 1 }) });
            assert.equal(stale.status, 409, 'an approval names the prototype shown');
            await post('/api/approve', { version: state.spec.version, prototype: state.prototype.version });
          }
        }
        // The plan on the board: the person makes a circle (refused), adds a dependency, moves a card, pins a comment.
        const board = told.making?.board;
        if (board && board.cards.length >= 9 && (state.plan?.version ?? 0) >= 2 && !planned) {
          planned = true;
          const id = (title: string) => board.cards.find((one) => one.title.startsWith(title))!.id;
          const circle = await fetch(`${url}/api/plan`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: id('Tile canvas'), after: [id('Save levels')] }) });
          assert.equal(circle.status, 409);
          circleSaid = (await circle.json()).error;
          await post('/api/plan', { id: id('Keys for'), after: [id('Tile canvas')] });
          await post('/api/plan', { id: id('Tile canvas'), status: 'ready' });
          await post('/api/plan', { id: id('Tile canvas'), status: 'backlog' });
          await post('/api/plan', { title: 'Tile palette', kind: 'feature', priority: 'high', labels: ['panels'], after: [id('Tile canvas')], milestone: 'First playable', done: 'Pick a tile to place.' });
          await post('/api/pin', { target: 'plan', figure: id('Undo and redo'), version: told.session!.state.plan!.version, x: 0.5, y: 0.5, view: 'graph', spot: { role: 'card', text: 'Undo and redo' }, text: 'Split undo from redo' });
        }
        // The team proposed and the pin answered: the person brings an agent of their own, and starts the build.
        if (state.team && state.setup && state.pins.at(-1)?.thread.length === 2 && !started) {
          started = true;
          // The person leaves the design library out of the setup.
          await post('/api/setup', { items: state.setup.map((one) => (one.name === 'Design library' ? { ...one, keep: false } : one)) });
          const members = [...state.team.members.map((one) => ({ ...one, proposed: false })), { name: 'gemini', does: 'discuss', workstreams: [], brought: true }];
          await post('/api/team', { members, review: { approves: 'another' } });
          startedWith = await post('/api/start');
        }
        if (state.building && told.session!.entries.some((one) => one.kind === 'say' && one.text.startsWith('Thank you. The build'))) resolve(told);
      };
      fetch(`${url}/api/events`, { signal: events.signal })
        .then(async (response) => {
          let kept = '';
          for await (const part of response.body!) {
            kept += Buffer.from(part).toString('utf8');
            let end: number;
            while ((end = kept.indexOf('\n\n')) >= 0) {
              const event = kept.slice(0, end);
              kept = kept.slice(end + 2);
              const data = event.split('\n').find((line) => line.startsWith('data: '));
              if (data) await react(JSON.parse(data.slice(6)) as Told).catch(reject);
            }
          }
        })
        .catch((error: Error) => error.name !== 'AbortError' && reject(error));
    });

    let printed = '';
    agent = spawn(process.execPath, [join(ROOT, 'test', 'standin.mjs'), '--url', url], { env: { ...process.env, [envName('CONFIG_DIR')]: join(scratch, 'config') }, stdio: ['pipe', 'pipe', 'pipe'] });
    agent.stdout!.on('data', (part: Buffer) => (printed += part.toString()));
    agent.stderr!.on('data', (part: Buffer) => (printed += part.toString()));
    agent.stdin!.end(code);
    const ended = new Promise<number>((resolve) => agent!.once('exit', (exit) => resolve(exit ?? -1)));

    const told = await done;
    assert.equal(await ended, 0, printed);
    const session = told.session!;
    const state = session.state;
    assert.equal(state.phase, 'approved');
    assert.equal(state.approved, 2);
    assert.equal(state.brief, 'A level editor for a 2D platformer');
    assert.equal(state.questions.filter((one) => one.step !== 'fleet').length, 5, 'the purpose was not asked: the person had answered it');
    assert.deepEqual(state.questions.filter((one) => one.step === 'fleet').map((one) => one.question), ['Who should review the work?'], 'and after approval the agent fleet was asked about');
    assert.ok(state.questions.every((one) => one.answer), 'every question answered');
    assert.equal(state.questions[1]!.answer?.chosen.length, 12, 'every must-have picked');
    // Picked many, the agent does not ask to cut, phase or rank them: it notes them and goes on to the next question.
    const picked = session.entries.findIndex((one) => one.kind === 'answer' && one.question === 'q2');
    const after = session.entries.slice(picked + 1).filter((one) => one.from === 'agent');
    const scoping = /milestone|phase|version|cut|trim|rank|too many|a lot|split|fewer|prioriti/i;
    const asks = after.findIndex((one) => one.kind === 'ask');
    assert.ok(asks > 0 && after.slice(0, asks).every((one) => one.kind === 'note' || one.kind === 'step'), `a note, and on to the next question: ${after.slice(0, asks + 1).map((one) => one.kind).join(', ')}`);
    const next = after[asks]!;
    assert.ok(next.kind === 'ask' && !scoping.test(next.question) && !next.options.some((one) => scoping.test(one)), `the next question is not about scope: ${next.kind === 'ask' ? next.question : ''}`);
    assert.ok(!after.some((one) => one.kind === 'say' && scoping.test(one.text) && /\?/.test(one.text)), 'and nothing it says asks to cut them');
    assert.equal(state.notes.length, 7, 'six from the interview, and the fleet');
    assert.match(state.notes.at(-1)!.text, /^Fleet: /);
    assert.equal(state.notes[0]!.text, 'For: A level editor for a 2D platformer');

    // The mockup: kept in the session's files/, recorded with the answer, told to the agent with its path, listed.
    const mockup = state.questions[0]!.answer && session.entries.find((one) => one.kind === 'answer' && one.question === 'q1');
    assert.ok(mockup && mockup.kind === 'answer' && mockup.files?.[0]?.name === 'mockup one.png');
    const kept = (mockup as { files: { path: string }[] }).files[0]!.path;
    assert.deepEqual(readFileSync(kept), PNG);
    assert.ok(kept.startsWith(join(scratch, 'data', 'sessions', session.id, 'files')));
    assert.match(printed, new RegExp(`attached \\(read them from disk[^\\n]*\\n\\s+f1 mockup one\\.png \\(1 KB, image/png\\): ${kept.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    assert.match(printed, /argofab files → What the person attached/);
    assert.match(printed, /argofab connect → Connected to/);
    const picture = await fetch(`${url}/api/files/${session.id}/f1`);
    assert.equal(picture.headers.get('content-type'), 'image/png');
    assert.match(picture.headers.get('content-security-policy') ?? '', /sandbox/);
    assert.equal((await fetch(`${url}/api/files/${session.id}/f9`)).status, 404);
    // A file larger than the setting allows is refused, with where to change it.
    writeFileSync(join(scratch, 'data', 'settings.toml'), 'max_file_mb = 1\n');
    const big = await fetch(`${url}/api/files?name=big.bin`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: Buffer.alloc(1024 * 1024 + 10) });
    assert.equal(big.status, 413);
    assert.match((await big.json()).error, /more than 1 MB.*max_file_mb/);
    assert.equal(state.notes[1]!.text, 'Used by: Just me; and later my team');
    assert.ok(session.entries.some((one) => one.kind === 'say' && one.text.includes('no network')), 'the person was answered');
    assert.match(state.spec!.text, /Changed as asked: Add a minimap/);
    assert.deepEqual(state.steps.map((one) => one.id).slice(0, 4), ['purpose', 'users', 'budget', 'must-haves']);
    assert.match(printed, /The person changed the objectives: added "Budget" \(to learn: How much it may cost to make and run\)/, 'the agent was told of the objective added');
    assert.match(printed, /argofab objectives → The objectives are shown to the person: proposed "Purpose", "Users"/, 'the agent proposed objectives after the first answer');
    assert.ok(!printed.includes('started a new interview'), 'an agent joining is not told the interview it joins was started');
    assert.match(printed, /argofab objectives → The interview's objectives, in order/, 'and listed them');
    assert.equal(state.approvedPrototype, 2, 'the prototype was approved with the spec');
    assert.equal(state.prototype!.html, '', 'the page is not sent the prototype itself');

    // The prototype is served as a page of no origin, held to what it carries, and cannot reach the panel's API.
    const shown = await fetch(`${url}/prototype/${session.id}/2`);
    assert.equal(shown.status, 200);
    const policy = shown.headers.get('content-security-policy') ?? '';
    assert.match(policy, /sandbox allow-scripts(;|$)/);
    assert.match(policy, /default-src 'none'/);
    assert.ok(!policy.includes('allow-same-origin'));
    assert.match(await shown.text(), /Changed as asked: Add a minimap/);
    assert.equal((await fetch(`${url}/prototype/${session.id}/9`)).status, 404);
    const fromNowhere = await new Promise<number>((resolve, reject) =>
      request({ port: served.port, host: '127.0.0.1', path: '/api/message', method: 'POST', headers: { origin: 'null', 'content-type': 'application/json' } }, (answer) => resolve(answer.resume().statusCode ?? 0))
        .on('error', reject)
        .end('{"text":"from the prototype"}'),
    );
    assert.equal(fromNowhere, 403, 'a page of no origin is refused');

    const folder = join(scratch, 'data', 'sessions', session.id);
    await ranAlone(scratch, folder, session.id, post);
    // Developer tools (argofab-36), on its own: the session's entries, the agent's commands as they came, its files. Off,
    // it answers nothing (argofab-116, decision 0049).
    assert.equal((await fetch(`${url}/api/devtools`)).status, 403, 'nothing while the switch is off');
    await fetch(`${url}/api/profile`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ developer: true }) });
    const hood = (await (await fetch(`${url}/api/devtools`)).json()) as { lines: { kind: string; title: string; data: any }[] };
    assert.ok(hood.lines.some((one) => one.kind === 'entry' && one.data.kind === 'spec'), 'its entries');
    assert.ok(hood.lines.some((one) => one.kind === 'command' && /^POST spec/.test(one.title)) && hood.lines.some((one) => one.kind === 'command' && /^GET wait/.test(one.title)), "the agent's commands");
    assert.ok(hood.lines.some((one) => one.kind === 'file' && one.title === 'spec.md' && one.data.path === join(folder, 'spec.md')), 'its files, by their paths');
    assert.match(readFileSync(join(folder, 'brief.md'), 'utf8'), /## Platform\n\n- Platform: Desktop/);
    assert.match(readFileSync(join(folder, 'spec.md'), 'utf8'), /^# Tile Forge/);
    assert.match(readFileSync(join(folder, 'prototype.html'), 'utf8'), /Prototype, version 2: not the application/);

    // The spec's figures: two handed with it and kept with its version, a third it names reported missing.
    assert.deepEqual(state.spec!.figures, ['level.svg', 'tiles.png']);
    assert.ok(existsSync(join(folder, 'spec', '2', 'level.svg')) && existsSync(join(folder, 'spec', '2', 'tiles.png')));
    assert.match(printed, /Spec version 1 is shown to the person, with Approve, and 2 figures\./);
    assert.match(printed, /Missing figures \(the spec shows a marked gap for each\): layers\.png \(not in /);
    const figure = await fetch(`${url}/api/figures/${session.id}/2/level.svg`);
    assert.equal(figure.headers.get('content-type'), 'image/svg+xml');
    assert.match(figure.headers.get('content-security-policy') ?? '', /sandbox/);
    assert.equal((await fetch(`${url}/api/figures/${session.id}/2/layers.png`)).status, 404);

    // Two extensions chosen: in the spec's Extensions section, and in the brief with a card each for the building agent.
    assert.deepEqual(state.extensions.map((one) => one.name), ['Google Drive', 'itch.io']);
    assert.match(state.spec!.text, /## Extensions\n\n- \*\*Google Drive\*\*[\s\S]*- \*\*itch\.io\*\*/);
    const brief = readFileSync(join(folder, 'brief.toml'), 'utf8');
    assert.equal(brief.match(/\[\[extension\]\]/g)?.length, 2);
    assert.equal(brief.match(/\[\[card\]\]/g)?.length, 2);
    assert.match(brief, /title = "Add the Google Drive extension"/);
    assert.match(brief, /title = "Add the itch\.io extension"/);
    assert.match(brief, /guide = "moonglass\/docs\/extensions\.md"/);
    assert.match(brief, /supply = "their own OAuth client id"\n# Off until[^\n]*\nconnected = false/);
    assert.match(printed, /argofab extensions → Recorded Google Drive, itch\.io; each is in the brief/);
    assert.equal(JSON.parse(readFileSync(join(folder, 'session.json'), 'utf8')).phase, 'approved');
    assert.equal(readFileSync(join(folder, 'transcript.jsonl'), 'utf8').trim().split('\n').length, session.entries.length);
    // The plan: made in the Mythwright project the approval made, its cards there and drawn from there.
    assert.equal(state.project, 'tile-forge');
    assert.match(printed, /plan \(refused\) → The cards would wait on each other in a circle, so none could start: "Tile canvas with pan and zoom" waits on "Save levels as JSON"/);
    assert.match(printed, /argofab plan → The plan is on the board of Mythwright project tile-forge: added the kind epic; added 10 cards\./);
    assert.match(printed, /argofab plan → The plan is on the board of Mythwright project [a-z0-9-]+: changed "Minimap"\./);
    assert.match(circleSaid, /"Tile canvas with pan and zoom" cannot wait on "Save levels as JSON"/);
    assert.match(printed, /The person changed the plan on the board: changed what it waits on of "Keys for every command and the \? sheet"/);
    const mw = JSON.parse(readFileSync(join(scratch, 'mw.json'), 'utf8')).projects['tile-forge'];
    const by = (title: string) => mw.items.find((one: { title: string }) => one.title.startsWith(title));
    assert.equal(mw.items.length, 11);
    // The epic: a kind the plan added to the board, and a card whose parts are the cards that make it.
    assert.deepEqual(mw.kinds.at(-1), { title: 'Epic', colour: 'accent', description: 'A larger piece of the editor, made of cards' });
    assert.equal(by('Place and move').more.part_of, by('Editing levels').id);
    assert.equal(by('Editing levels').more.kind, `tile-forge-kinds-5`);
    assert.deepEqual(by('Save levels').more.after, [by('Place and move').id, by('Layers panel').id]);
    assert.equal(by('Minimap').more.priority, 'normal');
    // Build: the team made first, then the whole plan set going (argofab-130), Mythwright holding each card where it waits:
    // every card of the first milestone and the one of none, never the epic, and the next milestone held for the person,
    // since the agents review and the person approves each milestone.
    const going = ['Tile canvas', 'Place and move', 'Layers panel', 'Undo and redo', 'Save levels', 'Zoom jumps', 'Tile palette'];
    assert.deepEqual(state.building!.cards.map((one) => mw.items.find((each: { id: string }) => each.id === one).title.split(' ')[0]).sort(), going.map((one) => one.split(' ')[0]).sort());
    assert.ok(going.every((one) => by(one).status === 'ready'), 'each in Ready');
    assert.deepEqual(['Minimap', 'Keys for', 'Google Drive', 'Editing levels'].map((one) => by(one).status), ['backlog', 'backlog', 'backlog', 'backlog'], 'the next milestone and the epic stay in Backlog');
    const fleet = JSON.parse(readFileSync(join(scratch, 'mw.json'), 'utf8')).agents.filter((one: { project: string; active: boolean }) => one.project === 'tile-forge' && one.active).map((one: { name: string }) => one.name);
    const p = 'tile-forge';
    assert.deepEqual(fleet.sort(), [`${p}-canvas-1`, `${p}-files-1`, `${p}-gemini`, `${p}-lead-1`, `${p}-panels-1`, `${p}-panels-2`, `${p}-review-1`].sort());
    assert.deepEqual(mw.stages[0].data.gives_to, ['label:canvas=role:canvas', 'label:panels=role:panels', 'label:core=role:panels', 'label:files=role:files', 'label:extensions=role:files']);
    assert.equal(mw.applied.find((one: { title: string }) => one.title === 'lead').role, 'architect');
    assert.deepEqual(startedWith.invitations, [{ name: `${p}-gemini`, invitation: `enrol_standin_${p}-gemini` }]);
    assert.ok(!readFileSync(join(folder, 'transcript.jsonl'), 'utf8').includes('enrol_standin'), 'an invitation is kept nowhere');
    assert.match(printed, /argofab team → The person sees who is on the team, and these as proposed until they keep them: the agent of the interview now takes no part in the build; proposed lead \(lead\)/);
    assert.match(printed, /The person changed the team: kept lead; kept canvas; kept panels; kept files; kept review; added gemini \(discuss, brought\)/);
    // What Mythwright set up, as the person kept it, before any card moved: through the API where the request is known
    // (an environment, a page), and only the rest by mw (a pipeline set from its contract).
    const ran = JSON.parse(readFileSync(join(scratch, 'mw-ran.json'), 'utf8')).ran as string[];
    assert.deepEqual(ran.map((one) => one.split(' ').slice(0, 2).join(' ')), ['pipeline set']);
    assert.deepEqual(mw.environments, ['dev']);
    const factoryState = JSON.parse(readFileSync(join(scratch, 'mw.json'), 'utf8'));
    assert.ok(factoryState.pages.some((one: { title: string; project: string }) => one.title === 'Tile Forge: how it is built' && one.project === p), 'the page is made, in the project');
    assert.deepEqual(state.setUp, ['dev', 'Build times', 'How it is built']);
    assert.match(printed, /argofab offers → What Mythwright offers, as its help says it now/);
    assert.match(printed, /argofab setup → The setup is shown to the person as a list they keep, leave or change: proposed dev, Build times, How it is built, Design library/);
    assert.match(printed, /The person changed what Mythwright sets up: left out Design library/);
    assert.match(printed, /The person started the build: the team is in Mythwright, and 7 cards went to Ready, each taken in its turn; it waits for the person at the end of First playable/);
    assert.deepEqual(by('Keys for').more.after, [by('Tile canvas').id]);
    assert.equal(by('Zoom jumps').more.kind, 'tile-forge-kinds-3', 'a bug is the board\'s Bug');
    assert.deepEqual(mw.releases.map((one: { data: { title: string } }) => one.data.title), ['First playable', 'Polish']);
    const drawn = told.making!.board!;
    assert.equal(drawn.cards.length, 11, 'the page is told the board as Mythwright says it is');
    assert.equal(drawn.cards.find((one) => one.title === 'Undo and redo')?.partOf, by('Editing levels').id);
    assert.ok(!state.building!.cards.includes(by('Editing levels').id), 'an epic is never sent to be worked');
    assert.equal(drawn.cards.find((one) => one.title === 'Tile palette')?.milestone, 'First playable');
    assert.equal(state.pins.at(-1)!.thread.at(-1)!.text, 'I will split it into two cards: undo first, then redo.');
    assert.ok(!existsSync(join(folder, 'plan.toml')), 'no copy of the plan is kept beside the session');
    // The credential is in the person's config folder, readable by them alone, and nowhere in what the server keeps.
    const credential = readFileSync(join(scratch, 'config', `agent-127.0.0.1-${served.port}.token`), 'utf8').trim();
    assert.ok(!readFileSync(join(scratch, 'data', 'agent.json'), 'utf8').includes(credential));
    assert.ok(!printed.includes(credential), 'the credential is never printed');
  } finally {
    events.abort();
    if (agent && agent.exitCode === null) agent.kill();
    await served.close();
    await factory.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});

/**
 * ▶ Run (argofab-44): an earlier version written out as its own folder, its page held to the prototype's policy in its
 * own head, and started in the window (stood in) at an address that opens that version alone, as a page of no origin;
 * run again, the same address; with no window found, said in a sentence, the folder saved all the same.
 */
async function ranAlone(scratch: string, folder: string, id: string, post: (path: string, body?: unknown) => Promise<Record<string, unknown>>) {
  const log = join(scratch, 'window.jsonl');
  process.env[envName('WINDOW')] = join(ROOT, 'test', 'standin-window.mjs');
  process.env.STANDIN_WINDOW_LOG = log;
  const lines = async (count: number) => {
    for (let wait = 0; wait < 200 && (!existsSync(log) || readFileSync(log, 'utf8').trim().split('\n').length < count); wait += 1) await new Promise((done) => setTimeout(done, 50));
    return readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as { args: string[]; id: string; title: string; status: number; policy: string; named: string; inside: { status: number; policy: string } });
  };
  try {
    const ran = await post('/api/run', { version: 1 });
    assert.equal(ran.ran, true);
    const page = readFileSync(join(String(ran.folder), 'index.html'), 'utf8');
    assert.ok(String(ran.folder).startsWith(join(folder, 'run')) && String(ran.folder).endsWith('-v1'), String(ran.folder));
    assert.match(page, /^(<!doctype html>)?<script>\(function locks\([\s\S]*<head[^>]*><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval';[^"]*form-action 'none'; base-uri 'none'">/);
    assert.match(page, /<title>[^<]*, prototype v1<\/title>/);
    assert.ok(!page.includes('Add a minimap'), 'version 1, not the latest');
    const [first] = await lines(1);
    assert.equal(first!.status, 200, 'the window is shown the page');
    assert.match(first!.policy, /default-src 'none'.*frame-src 'self'/, 'a page of ours around it, whose frame goes nowhere else');
    assert.equal(first!.inside.status, 200);
    assert.match(first!.inside.policy, /default-src 'none'.*sandbox allow-scripts$/);
    assert.match(first!.id, new RegExp(`^${brand.id}-[a-z0-9-]+-v1$`));
    assert.match(first!.title, /, prototype v1$/);
    assert.equal(first!.named, first!.title);
    const address = first!.args[first!.args.indexOf('--url') + 1]!;
    assert.match(address, new RegExp(`^http://localhost:\\d+/run/${id}/1/[A-Za-z0-9_-]{16,}$`));
    assert.equal((await fetch(address.replace(/\/1\/([^/]+)$/, '/2/$1'))).status, 404, 'its address opens no other version');
    assert.equal((await fetch(address.replace(/.$/, (last) => (last === 'a' ? 'b' : 'a')))).status, 404, 'nor with another secret');
    // Its page holds one line open to the server while it is served, so it can say when the server has gone
    // (argofab-99): by its key alone, as what it keeps is written.
    const alive = address.replace(/\/([^/]+)$/, '/alive');
    assert.equal((await fetch(alive)).status, 401, 'no key, no line');
    const secret = address.split('/').at(-1)!;
    const held = new AbortController();
    const line = await fetch(alive, { headers: { 'x-run-key': secret }, signal: held.signal });
    assert.equal(line.status, 200, 'held open for its own window');
    const ended = await Promise.race([line.body!.getReader().read().then(() => 'ended'), new Promise((done) => setTimeout(() => done('held'), 300))]);
    assert.equal(ended, 'held', 'and kept open while the server runs');
    held.abort();
    await post('/api/run', { version: 1 });
    const again = await lines(2);
    assert.equal(again[1]!.args[again[1]!.args.indexOf('--url') + 1], address, 'run again, the same address, so a window still open goes on showing it');
    process.env[envName('WINDOW')] = join(scratch, 'no-window-here');
    const missing = await post('/api/run', { version: 2 });
    assert.match(String(missing.missing), /^No window to run it in was found \(.*\)\. It is saved in .*-v2; it opens here meanwhile\.$/);
    assert.ok(existsSync(join(String(missing.folder), 'index.html')));
  } finally {
    delete process.env[envName('WINDOW')];
    delete process.env.STANDIN_WINDOW_LOG;
  }
}
