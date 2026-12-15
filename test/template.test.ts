// A prototype started from a moon glass editor template (`prototype from`), and the layout the person leaves it in:
// heard from its frame, told to the agent's wait in words and as JSON, and kept when the prototype is made again.
// The words for what changed are a pure function, its cases first.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { brand, envName, ROOT } from '../shared/brand.ts';
import type { DockNode, Layout } from '../shared/layout.ts';
import { layoutChange, readLayout } from '../shared/layout.ts';

const group = (id: string, tabs: string[], active = tabs[0]!): DockNode => ({ kind: 'group', id, tabs, active });
const split = (id: string, dir: 'row' | 'column', sizing: Record<string, number>, first: DockNode, second: DockNode): DockNode => ({ kind: 'split', id, dir, sizing, first, second });
const of = (root: DockNode): Layout => ({ template: 'video-editor', version: 1, dock: { root } });
/** The video editor's own layout, as moon glass's template starts it. */
const START = () => split('rows', 'column', { secondPx: 330 }, split('top', 'row', { firstPx: 380 }, group('browser', ['media', 'effects']), split('viewer', 'row', { secondPx: 320 }, group('viewer', ['preview']), group('side', ['inspector']))), split('bottom', 'row', { secondPx: 112 }, group('edit', ['timeline']), group('levels', ['meters'])));

test('what changed in a layout is said in a short line: moved, shown, hidden, put beside, larger or smaller, brought to the front', () => {
  const start = of(START());
  const moved = of(split('rows', 'column', { secondPx: 330 }, split('top', 'row', { firstPx: 380 }, split('left', 'column', { ratio: 0.5 }, group('browser', ['media']), group('side', ['inspector'])), group('viewer', ['preview'])), split('bottom', 'row', { secondPx: 112 }, group('edit', ['timeline']), group('levels', ['meters']))));
  assert.equal(layoutChange(start, moved), 'moved Inspector to the left, hid Effects, made Preview larger, made Media smaller');
  assert.equal(layoutChange(moved, start).startsWith('moved Inspector to the top right, showed Effects at the top left'), true, layoutChange(moved, start));
  const beside = of(split('rows', 'column', { secondPx: 330 }, split('top', 'row', { firstPx: 380 }, group('browser', ['media', 'effects']), group('viewer', ['preview', 'inspector'])), split('bottom', 'row', { secondPx: 112 }, group('edit', ['timeline']), group('levels', ['meters']))));
  assert.match(layoutChange(start, beside), /put Inspector in a tab beside Preview/);
  const front = of(START());
  (((front.dock.root as { first: { first: { active: string } } }).first.first).active = 'effects');
  assert.equal(layoutChange(start, front), 'brought Effects to the front');
  const taller = of(START());
  (taller.dock.root as { sizing: Record<string, number> }).sizing = { secondPx: 600 };
  assert.match(layoutChange(start, taller), /made Timeline, Meters larger|made Timeline and Meters larger/);
  assert.equal(layoutChange(start, of(START())), '', 'nothing that changed is nothing to say');
  assert.match(layoutChange(null, start), /^laid out Media at the top left/);
  assert.throws(() => readLayout({ template: 'video-editor', dock: { root: split('a', 'row', {}, group('b', ['x']), group('c', ['x'])) } }), /in the layout twice/);
  assert.throws(() => readLayout({ template: 'Video Editor!', dock: { root: group('a', ['x']) } }), /by its id/);
});

test('prototype from writes a template as the prototype in under a second; the layout the person leaves reaches wait and is kept', { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'template-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const env = { ...process.env, [envName('CONFIG_DIR')]: join(scratch, 'config') };
  // Run apart, never synchronously: the server answering it runs in this process.
  const cli = (args: string[], input?: string) =>
    new Promise<{ ok: boolean; out: string; err: string }>((done) => {
      const child = spawn(process.execPath, [join(ROOT, brand.id), ...args, '--url', url], { env });
      let out = '';
      let err = '';
      child.stdout.on('data', (part) => (out += part));
      child.stderr.on('data', (part) => (err += part));
      child.once('close', (code) => done({ ok: code === 0, out, err }));
      child.stdin.end(input ?? '');
    });
  const post = async (path: string, body: unknown) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const state = async () => ((await (await fetch(`${url}/api/state`)).json()) as any).session.state;
  try {
    const code = (await post('/api/invitation', {})).body.code;
    assert.ok((await cli(['connect', '--name', 'A'], code)).ok);
    await post('/api/begin', { text: 'A video editor for cutting trailers' });
    await cli(['wait', '--timeout', '0']);

    const found = await cli(['templates', '--find', 'an editor for cutting trailers']);
    assert.ok(found.ok && found.out.startsWith('video-editor:'), `templates --find puts the video editor first: ${found.out}${found.err}`);
    assert.match((await cli(['templates'])).out, /spreadsheet:[\s\S]*panels:/, 'and lists them all with their panels');
    assert.match((await cli(['prototype', 'from', 'no-such'])).err, /there is no template "no-such"/, 'a template that is not there is said so');

    const began = Date.now();
    const made = await cli(['prototype', 'from', 'video-editor', '--title', 'Trailer cut', '--options', '{"tracks":{"video":3},"nonsense":1}']);
    assert.ok(made.ok, made.err);
    assert.ok(Date.now() - began < 5_000, `written and shown in moments (${Date.now() - began} ms, with node starting twice)`);
    assert.match(made.out, /Prototype version 1 is the video-editor template/);
    assert.match(made.out, /Left out: .*nonsense/, 'an option the template does not have is said, and left out');
    let now = await state();
    assert.equal(now.prototype.template, 'video-editor', 'the prototype says which template it is');

    // A question may show the template at one of its panels.
    assert.ok((await cli(['ask', 'Is the inspector where you want it?', '--options', 'Yes|Move it', '--show', 'prototype#inspector'])).ok);
    const page = await (await fetch(`${url}/prototype/${(await (await fetch(`${url}/api/state`)).json() as any).session.id}/1`)).text();
    assert.ok(page.includes('moonglassTemplate') && page.includes('openView'), 'the prototype served opens the panel its anchor names');

    // The person moves the Inspector: the layout is told to the agent's wait, in words and as JSON.
    const start = of(START());
    const moved = of(split('rows', 'column', { secondPx: 330 }, split('top', 'row', { firstPx: 380 }, split('left', 'column', { ratio: 0.5 }, group('browser', ['media', 'effects']), group('side', ['inspector'])), group('viewer', ['preview'])), split('bottom', 'row', { secondPx: 112 }, group('edit', ['timeline']), group('levels', ['meters']))));
    assert.equal((await post('/api/layout', { version: 2, layout: moved, before: start })).status, 409, 'a layout of a prototype not shown is refused');
    assert.equal((await post('/api/layout', { version: 1, layout: start, before: start })).status, 409, 'and one as it was');
    const kept = await post('/api/layout', { version: 1, layout: moved, before: start });
    assert.equal(kept.status, 200, JSON.stringify(kept.body));
    assert.match(kept.body.entry.change, /^moved Inspector to the left/);
    const waited = (await cli(['wait', '--timeout', '1'])).out;
    assert.match(waited, /changed the prototype's layout \(video-editor\): moved Inspector to the left/);
    assert.ok(waited.includes('"template":"video-editor"') && waited.includes('"tabs":["inspector"]'), 'with the layout as JSON');

    // Choices that look different each show their own: a template drawn as each would make it, with no file of the
    // agent's (card argofab-19); a choice with none of its own shows the question's.
    await post('/api/answer', { question: 'q1', chosen: ['Yes'] });
    await cli(['wait', '--timeout', '1']);
    const looks = await cli(['ask', 'Which look?', '--options', 'Dark::template:video-editor{"theme":"moon"}|Light::template:video-editor{"theme":"grid-iron"}|Follow the system', '--show', 'prototype#preview']);
    assert.ok(looks.ok, looks.err);
    assert.match(looks.out, /2 visuals beside them|3 visuals beside them/);
    const asked = (await state()).open;
    const [dark, light, none] = asked.shows as (string | null)[];
    assert.match(String(dark), /^visual:template-video-editor-[0-9a-f]{10}\.html$/);
    assert.match(String(light), /^visual:template-video-editor-[0-9a-f]{10}\.html$/);
    assert.notEqual(dark, light, 'each choice its own picture');
    assert.equal(none, null, 'and one with none of its own shows the question\'s');
    const id = ((await (await fetch(`${url}/api/state`)).json()) as any).session.id;
    const lightPage = await (await fetch(`${url}/visual/${id}/${encodeURIComponent(String(light).slice('visual:'.length))}`)).text();
    assert.ok(lightPage.includes('"theme":"grid-iron"'), 'drawn with that choice\'s options');
    assert.match((await cli(['ask', 'Again?', '--options', 'A::template:no-such|B'])).err, /template:no-such could not be drawn: .*there is no template "no-such"/);
    // A template's look among its options (argofab-24, argofab-28): every look is dark and light, and the template
    // follows the system unless the look is handed to it as the person's kept choice, before its script reads it.
    await post('/api/answer', { question: 'q2', chosen: ['Dark'] });
    await cli(['wait', '--timeout', '1']);
    const lit = await cli(['ask', 'What would you change?', '--options', 'Keep both::template:video-editor{"theme":"moon","look":"dark"}|Change the light look::template:video-editor{"theme":"moon","look":"light"}|Follow the system::template:video-editor{"theme":"moon"}']);
    assert.ok(lit.ok, lit.err);
    const [plain, bright, system] = ((await state()).open.shows as string[]).map((one) => one.slice('visual:'.length));
    const served = async (name: string) => (await fetch(`${url}/visual/${id}/${encodeURIComponent(name)}`)).text();
    const handed = (page: string) => page.match(/new Map\(\[\["moonglass\.look\.appearance","(\w+)"\]\]\)/)?.[1] ?? null;
    assert.equal(handed(await served(bright!)), 'light', 'the light one is handed light, moon included (moon glass 0.159)');
    assert.equal(handed(await served(plain!)), 'dark', 'the dark one dark');
    const follows = await served(system!);
    assert.equal(handed(follows), null, 'and one with no look follows the system, as every template does');
    assert.doesNotMatch((await served(bright!)).match(/id="moonglass-template">([^<]*)</)?.[1] ?? '', /"look"/, "and look is the panel's own, never passed to the template");
    assert.match((await cli(['reword', 'q3', 'Light or dark?', '--options', 'Light::template:video-editor{"theme":"no-such","look":"light"}|Dark'])).err, /the theme "no-such" has no light variant/);
    assert.match((await cli(['reword', 'q3', 'Light or dark?', '--options', 'Light::template:video-editor{"look":"bright"}|Dark'])).err, /"look" is one of dark, light, system, not "bright"/);
    // A template's picture carries the project's title and the prototype's own options, unless its options say
    // otherwise (argofab-35): every picture of the interview reads as the person's editor.
    assert.equal((await post('/api/title', { text: 'Shop Photo Editor' })).status, 200);
    const titled = await cli(['reword', 'q3', 'Light or dark?', '--options', 'Light::template:video-editor{"look":"light"}|Mine::template:video-editor{"title":"Mine"}']);
    assert.ok(titled.ok, titled.err);
    const [ours, theirs] = ((await state()).open.shows as string[]).map((one) => one.slice('visual:'.length));
    const ourPage = await served(ours!);
    assert.match(ourPage, /<title>Shop Photo Editor · /, 'the project\'s title');
    assert.ok(ourPage.includes('"tracks":{"video":3}'), "and the options the prototype was written with");
    assert.match(await served(theirs!), /<title>Mine · /, 'a title its options say still wins');

    // A remark that names the tools behind the panel is said, with a warning.
    const said = await cli(['say', 'It is built from the video-editor template.']);
    assert.ok(said.ok && /Note: It names template/.test(said.out), said.out);

    // Made again, the prototype keeps the person's layout.
    const again = await cli(['prototype', 'from', 'video-editor', '--title', 'Trailer cut']);
    assert.match(again.out, /Prototype version 2 .* in the layout they left it in/);
    now = await state();
    const second = await (await fetch(`${url}/prototype/${(await (await fetch(`${url}/api/state`)).json() as any).session.id}/2`)).text();
    assert.ok(second.includes('"left"'), 'its file starts from the layout the person left');
    assert.equal(now.layout.version, 1);
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
