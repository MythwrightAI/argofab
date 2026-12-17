// What the person may look under (argofab-116, decision 0049), against the stand-in for the panel's own engine: how a card
// is built, for everyone, its ids and whole answers only with Developer tools on; every Developer tools route refused while
// the switch is off; the project's channels read and posted to as the person, its pages, tables and what runs read; and
// the agent told where its plan has another number of blocks at its top than the setting, the plan kept.

import './hermetic.ts';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { serve } from '../server/serve.ts';
import { Store } from '../server/store.ts';
import { envName, ROOT } from '../shared/brand.ts';
import { signIn } from './signed.ts';

mkdirSync(join(ROOT, 'target'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, 'target', 'hood-'));
process.env[envName('ENGINE')] = join(ROOT, 'test', 'standin-engine.mjs');
process.env[envName('CONFIG_DIR')] = join(scratch, 'config');
process.env.STANDIN_MW_STATE = join(scratch, 'mw-ran.json');
after(() => rmSync(scratch, { recursive: true, force: true }));

test('a card’s build is everyone’s, the rest refused while Developer tools is off, and all of it there once it is on', { timeout: 60_000 }, async () => {
  const data = join(scratch, 'one');
  const store = new Store(data);
  const session = store.create('person');
  store.write(session, { kind: 'brief', from: 'person', text: 'A level editor' });
  store.write(session, { kind: 'spec', from: 'agent', version: 1, text: '# Tile Forge\n' });
  store.write(session, { kind: 'approved', from: 'person', version: 1, prototype: null });
  const served = await serve({ port: 0, data, engine: true });
  try {
    const url = `http://127.0.0.1:${served.port}`;
    const fetch = await signIn(url, data);
    const call = async (method: string, path: string, body?: unknown, credential?: string) => {
      const response = await fetch(url + path, { method, headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: response.status, body: (await response.json()) as any };
    };
    const { code } = (await call('POST', '/api/invitation', {})).body;
    const { credential } = (await call('POST', '/api/agent/join', { invitation: code, name: 'Check' })).body;
    // Fourteen cards and none part of another: kept, and the agent told to group them.
    const cards = Array.from({ length: 14 }, (_, at) => ({ id: `c${at}`, title: `Card ${at}`, labels: [at % 2 ? 'canvas' : 'export'] }));
    const planned = await call('POST', '/api/agent/plan', { cards, project: { name: 'lumen', title: 'Lumen' } }, credential);
    assert.equal(planned.status, 200, JSON.stringify(planned.body));
    assert.match(planned.body.note, /^The plan has 14 cards at its top; the person's setting asks for 3 to 9 building blocks there/);
    assert.equal(planned.body.board.cards.length, 14, 'the plan is kept all the same');
    assert.deepEqual((await call('GET', '/api/state')).body.planBlocks, { least: 3, most: 9 });
    // The setting is the person's: off, nothing is said.
    const file = join(data, 'settings.toml');
    writeFileSync(file, readFileSync(file, 'utf8').replace('plan_blocks = "3-9"', 'plan_blocks = "off"'));
    assert.equal((await call('POST', '/api/agent/plan', { cards: cards.slice(0, 1), project: { name: 'lumen', title: 'Lumen' } }, credential)).body.note, null);

    const first = planned.body.board.cards[0].id as string;
    const built = await call('GET', `/api/card/${first}/built`);
    assert.equal(built.status, 200, JSON.stringify(built.body));
    assert.deepEqual([built.body.branch, built.body.rounds, built.body.unread, built.body.raw], [null, [], [], undefined]);
    assert.match(built.body.noBranch, /has no branch of its own/);
    assert.equal(built.body.review.says, 'one reviewer, who must approve');
    assert.equal((await call('GET', '/api/card/elsewhere-1/built')).status, 404, 'a card of another project is not read');

    // A card at work has its branch and its round.
    assert.equal((await call('POST', '/api/plan', { id: first, status: 'doing' })).status, 200);
    const working = (await call('GET', `/api/card/${first}/built`)).body;
    assert.deepEqual([working.branch.name, working.branch.commits[0].subject, working.rounds[0].turns[0].agent, working.spent.costUsd], [`lane/${first}`, 'Begin Card 0', 'tile-forge-worker', 0.42]);

    for (const path of ['/api/devtools', '/api/devtools/project', '/api/devtools/channel/x', '/api/devtools/page/x', '/api/devtools/table/x', '/api/devtools/agent/x/turns']) {
      const refused = await call('GET', path);
      assert.deepEqual([refused.status, refused.body.error], [403, 'Developer tools is off: turn it on in Help and settings, Profile.'], path);
    }
    assert.equal((await call('POST', '/api/devtools/channel/x', { text: 'hi' })).status, 403);

    assert.equal((await call('POST', '/api/profile', { developer: true })).status, 200);
    const raw = (await call('GET', `/api/card/${first}/built`)).body.raw;
    assert.deepEqual([raw.id, raw.address.endsWith(`/card/${first}`), Object.keys(raw.answers)], [first, true, ['diff', 'review', 'cost', 'history']]);
    // A channel of the project's, made in Mythwright as its fleet's would be, read and posted to as the person.
    const engineAt = `http://127.0.0.1:${readFileSync(join(data, 'engine', 'port'), 'utf8').trim()}`;
    const key = readFileSync(join(data, 'engine', 'key'), 'utf8').trim();
    const made = await (await globalThis.fetch(`${engineAt}/api/channels`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'lumen', project: 'lumen' }) })).json();
    await globalThis.fetch(`${engineAt}/api/channels`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'elsewhere' }) });
    const project = (await call('GET', '/api/devtools/project')).body;
    assert.deepEqual([project.project, project.channels.map((one: any) => one.name)], ['lumen', ['lumen']], 'its own channels alone');
    for (const part of ['pages', 'tables', 'processes', 'agents']) assert.ok(Array.isArray(project[part]), part);
    const posted = await call('POST', `/api/devtools/channel/${made.id}`, { text: 'Which card is first?' });
    assert.equal(posted.status, 200, JSON.stringify(posted.body));
    assert.ok(posted.body.messages.some((one: any) => one.body === 'Which card is first?'), JSON.stringify(posted.body.messages));
    assert.equal((await call('POST', `/api/devtools/channel/${made.id}`, { text: ' ' })).body.error, 'Say something to post.');
    const other = ((await (await globalThis.fetch(`${engineAt}/api/channels`, { headers: { authorization: `Bearer ${key}` } })).json()).channels as any[]).find((one) => one.name === 'elsewhere');
    assert.equal((await call('GET', `/api/devtools/channel/${other.id}`)).status, 404, 'no channel of another project');
    assert.equal((await call('GET', '/api/devtools')).status, 200);
  } finally {
    await served.close();
  }
});
