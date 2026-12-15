// What an interview held in a channel makes is the project's (decision 0030, A4; decision 0032), against the stand-in
// factory, never one in use: the objectives and the pins are the project's tables, made with it; the spec its page
// "Spec", each revision a version and Approve a decide block on it for people; the prototype its file. The agent
// writes each with its own sign-in; the person's presses in the panel are said there as them; the panel reads each
// back as the factory says it changed; and the panel's old verbs for them are refused to the agent with what to do.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { APPROVE_BLOCK, specText } from '../server/projected.ts';
import { settings } from '../server/uploads.ts';
import { ROOT } from '../shared/brand.ts';
// @ts-expect-error: a plain module of the checks, with no types of its own
import { standinFactory } from './standin-factory.mjs';

test('the spec’s text is the page’s body without its Approve block', () => {
  assert.equal(specText(`${APPROVE_BLOCK}\n\n# Tile Forge\n\nA map editor.`), '# Tile Forge\n\nA map editor.');
  assert.equal(specText('# Plain\n\n```decide\nA | B\nname: q1\n```'), '# Plain\n\n```decide\nA | B\nname: q1\n```', 'another decide block stays');
});

test('the spec, the prototype, the objectives and the pins are the project’s', { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'parts-'));
  const factory = await standinFactory({ file: join(scratch, 'mw.json'), token: 'standin-token' });
  const data = join(scratch, 'data');
  mkdirSync(data, { recursive: true });
  settings(data);
  const file = join(data, 'settings.toml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('interview = "files"', 'interview = "channel"'));
  const served = await serve({ port: 0, data, mw: join(ROOT, 'test', 'standin-mw.mjs'), mwUrl: factory.url, mwToken: 'standin-token' });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, data);
  const post = async (path: string, body: unknown = {}, authorization?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const told = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
  const until = async (what: string, holds: (one: any) => boolean) => {
    for (let tries = 0; tries < 400; tries++) {
      const now = await told();
      if (holds(now)) return now;
      await new Promise((done) => setTimeout(done, 5));
    }
    throw new Error(`The panel was never told ${what}: ${JSON.stringify((await told()).session?.state ?? null).slice(0, 600)}`);
  };
  const mw = () => factory.state as any;
  let stream: AbortController | null = null;
  try {
    assert.equal((await post('/api/begin', { text: 'A tile map editor' })).status, 200);
    const { project } = (await told()).channel;
    assert.deepEqual(Object.keys(mw().tables).sort(), [`${project}/objectives`, `${project}/pins`], 'its tables are made with the project');
    assert.deepEqual(mw().tables[`${project}/objectives`].fields, ['title', 'step', 'learn', 'order', 'fixed', 'notes']);

    // The agent, invited and listening, writes as itself with its own sign-in.
    const invited = await post('/api/invitation');
    const name = invited.body.agent;
    const agent = factory.agentToken(name);
    stream = new AbortController();
    await fetch(`${factory.url}/api/events`, { headers: { authorization: `Bearer ${agent}` }, signal: stream.signal });
    assert.match(mw().templates['argofab-interviewer'], /"projects:write"/, 'the prototype’s file is the agent’s to write');
    const as = async (method: string, path: string, body?: unknown, token = agent) => {
      const response = await fetch(factory.url + path, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, body: (await response.json()) as any };
    };

    // The project's own look.toml, laid over the data folder's as the factory says it changed; one that cannot be read
    // keeps the last good, with why.
    assert.equal((await as('PUT', `/api/projects/${project}/file`, { path: 'argofab/look.toml', content: 'wide = 900\n' })).status, 200);
    let looked = await until('the project\'s look', (one) => one.look.set.wide === 900);
    assert.equal(looked.look.file, `${project}: argofab/look.toml`);
    await as('PUT', `/api/projects/${project}/file`, { path: 'argofab/look.toml', content: 'wide = "very"\n' });
    looked = await until('why the project\'s look cannot be read', (one) => Boolean(one.look.problem));
    assert.equal(looked.look.set.wide, 900, 'the last good kept');
    assert.match(looked.look.problem, /argofab\/look\.toml: wide is a number of pixels from 480 to 2400 \(by default 1080\), not "very"\. The last good argofab\/look\.toml is kept/);
    await as('PUT', `/api/projects/${project}/file`, { path: 'argofab/look.toml', content: '# nothing set\n' });
    await until('the project\'s look taken away', (one) => one.look.set.wide === undefined && !one.look.problem);

    // The objectives, a row each; what the agent learnt there its notes.
    await as('POST', `/api/collections/${project}/objectives/records`, { fields: { title: 'Who uses it', step: 'users', learn: 'Who it is for', order: 1 } });
    const second = await as('POST', `/api/collections/${project}/objectives/records`, { fields: { title: 'The maps', step: 'maps', learn: 'What a map holds', order: 2 } });
    await as('PATCH', `/api/records/${second.body.id}`, { fields: { notes: 'Tiles of 16 px, layers.' } });
    let now = await until('the objectives', (one) => one.session.state.steps.map((step: any) => step.id).join() === 'users,maps');
    now = await until('the notes', (one) => one.session.state.notes.some((note: any) => note.step === 'maps' && note.text === 'Tiles of 16 px, layers.'));
    // The person changes them in the panel: said in the table as them.
    const steps = [{ id: 'maps', name: 'The maps', learn: 'What a map holds' }];
    assert.equal((await post('/api/steps', { steps })).status, 200);
    const rows = mw().tables[`${project}/objectives`].records;
    assert.deepEqual(rows.map((one: any) => [one.data.step, one.edited_by]), [['maps', 'user:standin']], 'one taken away, the other set by the person');
    await until('the objectives the person left', (one) => one.session.state.steps.map((step: any) => step.id).join() === 'maps');

    // The spec: the project's page, each revision a version, its Approve block not part of its text.
    const made = await as('POST', '/api/pages', { title: 'Spec', project, body: `${APPROVE_BLOCK}\n\n# Tile Forge\n\nVersion one.` });
    now = await until('the spec', (one) => one.session.state.spec?.version === 1);
    assert.equal(now.session.state.spec.text, '# Tile Forge\n\nVersion one.');
    await as('PATCH', `/api/records/${made.body.id}`, { fields: { body: `${APPROVE_BLOCK}\n\n# Tile Forge\n\nVersion two.` } });
    now = await until('the spec revised', (one) => one.session.state.spec?.version === 2);
    assert.match(now.session.state.spec.text, /Version two/);
    // A figure is the page's own picture: attached to it, named in its body, kept with the version that names it.
    const picture = await fetch(`${factory.url}/api/records/${made.body.id}/attachments?name=map.png`, { method: 'POST', headers: { authorization: `Bearer ${agent}`, 'content-type': 'image/png' }, body: new Uint8Array([137, 80, 78, 71]) });
    const { id: figure } = (await picture.json()) as any;
    await as('PATCH', `/api/records/${made.body.id}`, { fields: { body: `${APPROVE_BLOCK}\n\n# Tile Forge\n\nVersion two.\n\n![The map](attachment:${figure})` } });
    now = await until('the spec with its figure', (one) => one.session.state.spec?.version === 3);
    assert.deepEqual([now.session.state.spec.figures, /!\[The map\]\(map\.png\)/.test(now.session.state.spec.text) || now.session.state.spec.text === ''], [['map.png'], true]);
    const shownFigure = await fetch(`${url}/api/figures/${now.session.id}/3/map.png`);
    assert.equal(shownFigure.status, 200);
    assert.deepEqual([...new Uint8Array(await shownFigure.arrayBuffer())], [137, 80, 78, 71]);

    // The prototype: the project's file, each change a version.
    await as('PUT', `/api/projects/${project}/file`, { path: 'prototype/index.html', content: '<p>one</p>' });
    now = await until('the prototype', (one) => one.session.state.prototype?.version === 1);
    await as('PUT', `/api/projects/${project}/file`, { path: 'prototype/index.html', content: '<p>two</p>' });
    await until('the prototype again', (one) => one.session.state.prototype?.version === 2);
    assert.match(await (await fetch(`${url}/prototype/${(await told()).session.id}/2`)).text(), /<p>two<\/p>/, 'served as the file says it now');
    // Its simulation, the file beside it (argofab-49): the version's when written; one that is not a tour is not played.
    await as('PUT', `/api/projects/${project}/file`, { path: 'prototype/simulation.json', content: 'not a tour' });
    await as('PUT', `/api/projects/${project}/file`, { path: 'prototype/simulation.json', content: JSON.stringify({ steps: [{ target: '#grid', title: 'Place a tile' }] }) });
    now = await until('the simulation', (one) => Boolean(one.session.state.simulations?.['2']));
    assert.deepEqual(now.session.state.simulations, { '2': { steps: [{ target: '#grid', title: 'Place a tile' }] } });

    // A pin: a row the person puts, its thread the row's comments, resolved by the person.
    assert.equal((await post('/api/pin', { target: 'prototype', x: 0.5, y: 0.25, view: 'main', text: 'Bigger here' })).status, 200);
    const pin = mw().tables[`${project}/pins`].records[0];
    assert.deepEqual([pin.data.pin, pin.data.title, pin.created_by], ['p1', 'Bigger here', 'user:standin']);
    await as('POST', `/api/records/${pin.id}/comments`, { body: 'Made it twice as large.' });
    now = await until('the agent’s reply on the pin', (one) => one.session.state.pins[0]?.thread.length === 2);
    assert.deepEqual(now.session.state.pins[0].thread.map((one: any) => one.who), ['person', 'agent']);
    assert.equal((await post('/api/pin-reply', { pin: 'p1', text: 'Thanks' })).status, 200);
    // While the agent's turn on that comment runs its ⏳ is on it, and the panel says so; taken off, it stops
    // (argofab-31). Somebody else's, or another emoji, says nothing of the agent.
    const comment = `/api/records/${pin.id}/comments/${pin.history.at(-1).seq}/reactions`;
    const thanks = (await until("the person's comment", (one) => one.session.state.pins[0]?.thread.length === 3)).session.state.pins[0].thread[2].seq;
    await as('POST', comment, { emoji: '👍' });
    await as('POST', comment, { emoji: '⏳' }, 'standin-token');
    assert.deepEqual((await told()).atWork, null, "the person's own agent, with no ⏳ of its own: nothing is claimed");
    await as('POST', comment, { emoji: '⏳' });
    await until('the agent at work on the comment', (one) => one.atWork?.length === 1 && one.atWork[0] === thanks);
    await as('DELETE', comment, { emoji: '⏳' });
    await until("the agent's turn over", (one) => one.atWork === null);
    assert.equal((await post('/api/pin-resolve', { pin: 'p1', resolved: true })).status, 200);
    now = await until('the pin resolved', (one) => one.session.state.pins[0]?.resolved === true);
    assert.equal(now.session.state.pins[0].thread.length, 3);

    // Files sent with a comment and a reply are attached to the pin's row, its words naming them for the agent; the panel
    // shows the words as written and the files with them (argofab-51).
    const attach = async (name: string) => ((await (await fetch(`${url}/api/files?name=${name}&type=image/png`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: new Uint8Array([137, 80, 78, 71]) })).json()) as any).file.id;
    assert.equal((await post('/api/pin', { target: 'prototype', x: 0.1, y: 0.1, view: 'main', text: 'These colours', files: [await attach('palette.png')] })).status, 200);
    assert.equal((await post('/api/pin-reply', { pin: 'p2', text: 'And this', files: [await attach('logo.png')] })).status, 200);
    const coloured = mw().tables[`${project}/pins`].records[1];
    assert.deepEqual([coloured.data.title, coloured.history.at(-1).data.body], ['These colours [attached to this row: palette.png]', 'And this [attached to this row: logo.png]']);
    assert.deepEqual(coloured.attached.map((one: any) => [one.name, one.by]), [['palette.png', 'user:standin'], ['logo.png', 'user:standin']]);
    now = await until('the files with the comments', (one) => one.session.state.pins[1]?.thread.length === 2 && one.session.state.pins[1].thread.every((each: any) => each.files?.length));
    assert.deepEqual(now.session.state.pins[1].thread.map((one: any) => [one.text, one.files.map((each: any) => each.name)]), [['These colours', ['palette.png']], ['And this', ['logo.png']]]);

    // A comment on an area (argofab-46): its size and what lies in it are the row's too, where the agent reads them.
    const inside = [{ role: 'button', label: 'Crop', text: 'Crop', path: 'button#crop' }];
    assert.equal((await post('/api/pin', { target: 'prototype', x: 0.1, y: 0.2, w: 0.3, h: 0.25, inside, view: 'main', text: 'Taller' })).status, 200);
    const boxed = mw().tables[`${project}/pins`].records[2];
    assert.deepEqual([boxed.data.w, boxed.data.h, JSON.parse(boxed.data.inside)], [0.3, 0.25, inside]);
    now = await until('the area', (one) => one.session.state.pins[2]?.w === 0.3);
    assert.deepEqual([now.session.state.pins[2].h, now.session.state.pins[2].inside], [0.25, inside]);

    // The panel's old verbs are the project's here: refused to the agent, with what to do.
    for (const [verb, says] of [['spec', /mw page make Spec/], ['prototype', /mw file write/], ['objectives', /objectives/], ['note', /notes=/], ['reply', /mw record comment/]] as const) {
      const refused = await post(`/api/agent/${verb}`, { text: 'x', html: '<p/>', steps: [] }, `Mythwright ${agent}`);
      assert.equal(refused.status, 409, `${verb}: ${JSON.stringify(refused.body)}`);
      assert.match(refused.body.error, says);
    }
    // A prototype from an editor template is the project's file, written as the agent.
    assert.equal((await post('/api/agent/prototype', { html: '<p>template</p>', template: 'tile-map' }, `Mythwright ${agent}`)).status, 200);
    now = await until('the template’s prototype', (one) => one.session.state.prototype?.version === 3);
    assert.equal(now.session.state.prototype.template, 'tile-map');

    // Approve is for people: the agent cannot press it; the person's press approves version two.
    assert.equal((await as('POST', `/api/pages/${made.body.id}/decide`, { block: 'approve', choice: 'Approve' })).status, 403);
    const approved = await post('/api/approve', { version: 3, prototype: 3 });
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    assert.equal(mw().pages.find((one: any) => one.id === made.body.id).decided.approve[0].by, 'user:standin');
    now = await until('the approval', (one) => one.session.state.phase === 'approved');
    assert.deepEqual([now.session.state.approved, now.session.state.approvedPrototype], [3, 3]);

    // An agent the factory starts is another of the project's, beside the one invited.
    const started = await post('/api/agent-start', { adapter: 'claude' });
    assert.equal(started.status, 200, JSON.stringify(started.body));
    assert.equal(started.body.name, `${project}-claude-interviewer`);
    assert.deepEqual(mw().agents.filter((one: any) => one.project === project).map((one: any) => one.name).sort(), [name, started.body.name].sort());
    const page = mw().pages.find((one: any) => one.title === 'Interviewer instructions' && one.project === project);
    assert.ok(page.body.includes(`The interview's agents: \`${name}\`, \`${started.body.name}\`.`), 'the instructions page names both');
  } finally {
    stream?.abort();
    await served.close().catch(() => undefined);
    await factory.close().catch(() => undefined);
    rmSync(scratch, { recursive: true, force: true });
  }
});
