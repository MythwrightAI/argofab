// The colours of a preview (decision 0040): a page says its palette in one line and is served with moon glass's page's
// side of it (its decision 0157), and what the person sets reaches the agent's wait in words and as JSON, kept when the
// prototype is made again. The reading and the words are pure, their cases first.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { brand, envName, ROOT } from '../shared/brand.ts';
import { fromTemplate, paletteChange, readColours, withColours } from '../shared/palette.ts';
import { KIT_PALETTE, readPalette } from '../../moonglass/src/core/framepalette.ts';

const accent = { name: 'accent', vars: ['--accent'], value: '#ff6b4a', was: '#46e3ff' };
const background = { name: 'background', vars: ['--bg'], value: '#101010', was: '#05070e' };

test("the person's colours are written into a prototype made again, over its own and its look's", () => {
  const page = '<!doctype html><html><head><meta name="generator" content="moon glass 0.158.0, template video-editor"></head><body></body></html>';
  assert.ok(fromTemplate(page));
  const kept = withColours(page, [accent, { ...background, vars: ['--bg', '--bg-2'] }]);
  assert.match(kept, /<style data-palette="kept">:root \{ --accent: #ff6b4a !important; --bg: #101010 !important; --bg-2: #101010 !important; \}<\/style>\n<\/head>/);
  assert.equal(withColours(page, []), page, 'no colours set, nothing written');
});

test('the colours the person sets are held to their shape, and what changed is said in a short line', () => {
  assert.deepEqual(readColours([{ ...accent, value: '#FF6B4A' }]), [accent], 'hex, in small letters');
  assert.deepEqual(readColours([{ ...accent, value: '#ff6b4a80' }])[0]?.value, '#ff6b4a80', 'eight digits say a transparency of their own (alpha, later)');
  assert.throws(() => readColours({}), /a list of/);
  assert.throws(() => readColours([{ ...accent, value: 'red' }]), /set in hex/);
  assert.throws(() => readColours([{ ...accent, vars: ['accent'] }]), /CSS variables/);
  assert.throws(() => readColours([accent, accent]), /set twice/);
  assert.equal(paletteChange([], [accent]), 'accent to #ff6b4a (was #46e3ff)');
  assert.equal(paletteChange([accent], [accent, background]), 'background to #101010 (was #05070e)', 'only what changed');
  assert.equal(paletteChange([accent, background], [accent]), 'background back to its own');
  assert.equal(paletteChange([accent, background], []), 'every colour back to its own');
  assert.equal(paletteChange([accent], [accent]), '', 'nothing changed is nothing to say');
});

test("the person's colours reach the agent's wait in words and as JSON, are kept when the prototype is made again, and Reset puts them back", { timeout: 60_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'palette-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const env = { ...process.env, [envName('CONFIG_DIR')]: join(scratch, 'config') };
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
  const state = async () => ((await (await fetch(`${url}/api/state`)).json()) as any).session;
  const tokens = (name: string) => readPalette(KIT_PALETTE).find((one) => one.name === name)!.vars;
  try {
    assert.ok((await cli(['connect', '--name', 'A'], (await post('/api/invitation', {})).body.code)).ok);
    await post('/api/begin', { text: 'A video editor for cutting trailers' });
    await cli(['wait', '--timeout', '0']);
    assert.ok((await cli(['prototype', 'from', 'video-editor', '--title', 'Trailer cut'])).ok);
    const id = (await state()).id;
    const page = await (await fetch(`${url}/prototype/${id}/1`)).text();
    assert.ok(page.includes('<meta name="palette" content="background: --mg-bg;') && page.includes('function bridgePalette(word') && page.includes(`)(${JSON.stringify(brand.id)});</script>`), "a template's prototype says its palette, and is served with moon glass's page's side of it, in the brand's word");

    const set = (colours: unknown[], version = 1) => post('/api/palette', { of: 'prototype', version, colours });
    const red = { name: 'accent', vars: tokens('accent'), value: '#ff3030', was: '#46e3ff' };
    assert.equal((await set([red], 2)).status, 409, 'colours of a prototype not shown are refused');
    assert.equal((await set([{ ...red, value: '#46e3ff' }])).status, 409, 'and colours as they were');
    assert.equal((await post('/api/palette', { of: 'visual:../x.html', colours: [] })).status, 409, 'and a preview that is neither');
    const kept = await set([red]);
    assert.equal(kept.status, 200, JSON.stringify(kept.body));
    assert.equal(kept.body.entry.change, 'accent to #ff3030 (was #46e3ff)');
    const waited = (await cli(['wait', '--timeout', '1'])).out;
    assert.match(waited, /set the colours of the prototype \(version 1\): accent to #ff3030 \(was #46e3ff\)\./);
    assert.ok(waited.includes('"colours":[{"name":"accent","vars":["--mg-accent"],"value":"#ff3030","was":"#46e3ff"}]'), `with the colours as JSON: ${waited}`);
    assert.match(waited, /look and feel; .* prototype from video-editor keeps them/);

    // Made again, the prototype wears the person's colours as its own.
    const again = await cli(['prototype', 'from', 'video-editor', '--title', 'Trailer cut']);
    assert.match(again.out, /Prototype version 2 .*with the colours they set/);
    assert.ok((await (await fetch(`${url}/prototype/${id}/2`)).text()).includes('--mg-accent: #ff3030 !important;'), 'its file carries them');

    // Reset on the first: the agent hears the colours put back.
    assert.equal((await set([], 2)).status, 409, 'nothing set on the new version is nothing to put back');
    await set([{ ...red, value: '#00ff00', was: '#ff3030' }], 2);
    assert.equal((await set([], 2)).status, 200);
    assert.match((await cli(['wait', '--timeout', '1'])).out, /put the colours of the prototype \(version 2\) back as you made them/);
    assert.deepEqual((await state()).state.palettes.prototype.colours, []);

    // A visual page that says its palette is served with the helper; one that says none, as it was sent.
    writeFileSync(join(scratch, 'light.html'), '<!doctype html><head><meta name="palette" content="paper: --paper"></head><body style="background: var(--paper)"><style>:root { --paper: #fafafa }</style></body>');
    writeFileSync(join(scratch, 'plain.html'), '<!doctype html><p>Plain</p>');
    assert.ok((await cli(['ask', 'Dark or light?', '--options', `Dark::${join(scratch, 'plain.html')}|Light::${join(scratch, 'light.html')}`])).ok);
    assert.ok((await (await fetch(`${url}/visual/${id}/light.html`)).text()).includes('function bridgePalette(word'));
    assert.ok(!(await (await fetch(`${url}/visual/${id}/plain.html`)).text()).includes('bridgePalette'), 'and one that says none is given no palette');
    // A template's file an agent sent with no palette line is given its look's whole palette (argofab-34).
    writeFileSync(join(scratch, 'old.html'), '<!doctype html><head><meta name="generator" content="moon glass 0.157.0, template image-editor"></head><body></body>');
    assert.ok((await cli(['reword', (await state()).state.open.id, 'Dark or light?', '--options', `Dark::${join(scratch, 'old.html')}|Light::${join(scratch, 'light.html')}`])).ok);
    const old = await (await fetch(`${url}/visual/${id}/old.html`)).text();
    assert.ok(old.includes(`<meta name="palette" content="${KIT_PALETTE}">`) && old.includes('function bridgePalette(word'), 'every colour the kit names');
    assert.equal((await (await fetch(`${url}/visual/${id}/light.html`)).text()).match(/name="palette" content/g)?.length, 1, 'one that says its own keeps it alone');
    const paper = await post('/api/palette', { of: 'visual:light.html', colours: [{ name: 'paper', vars: ['--paper'], value: '#eeeeee', was: '#fafafa' }] });
    assert.equal(paper.status, 200, JSON.stringify(paper.body));
    assert.match((await cli(['wait', '--timeout', '1'])).out, /set the colours of the visual light\.html: paper to #eeeeee/);

    // A theme of the person's own, from the prototype's colours as they stand: a choice of the open question, and an
    // answer to the agent at once.
    const stood = readPalette(KIT_PALETTE).map((one) => ({ name: one.name, vars: one.vars, value: one.name === 'accent' ? '#ff3030' : '#101418' }));
    assert.equal((await post('/api/theme', { of: 'prototype', version: 2, name: '  ', colours: stood })).status, 409, 'a theme is named');
    assert.equal((await post('/api/theme', { of: 'prototype', version: 2, name: 'Dark', colours: stood })).status, 409, 'and not as a choice already there');
    const made = await post('/api/theme', { of: 'prototype', version: 2, name: 'Ember', colours: stood });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    const open = (await state()).state.open;
    assert.deepEqual(open.options.slice(-1), ['Ember'], 'the theme is a choice of the question open');
    const heardTheme = (await cli(['wait', '--timeout', '1'])).out;
    assert.match(heardTheme, /made a theme of their own from the colours of the prototype \(version 2\), "Ember": background #101418, .*accent #ff3030\. It is now a choice of q\d+ \(Dark or light\?\)/);
    assert.ok(heardTheme.includes('"name":"Ember"') && heardTheme.includes("beside dark and light"), heardTheme);
    assert.ok((await cli(['reword', open.id, 'Which look?', '--options', 'Dark|Light'])).ok);
    assert.deepEqual((await state()).state.open.options, ['Dark', 'Light', 'Ember'], 'reworded, the question keeps the theme as a choice');
    assert.equal((await post('/api/answer', { question: open.id, chosen: ['Ember'] })).status, 200, 'and it may be chosen');
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
