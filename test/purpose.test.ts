// The purpose is the person's to open: an agent that connected first is refused any question or step until the
// person writes on the front screen. And the model an agent says it runs on, shown beside its name.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { instructions } from '../server/instructions.ts';
import { serve } from '../server/serve.ts';
import { signIn } from './signed.ts';
import { ROOT } from '../shared/brand.ts';

test('an agent cannot ask before the person\'s first message, and asks once it is there; its model is shown', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'purpose-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  const post = async (path: string, body: unknown = {}, credential?: string) => {
    const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: `Bearer ${credential}` } : {}) }, body: JSON.stringify(body) });
    return { status: response.status, body: (await response.json()) as any };
  };
  const state = async () => (await (await fetch(`${url}/api/state`)).json()) as any;
  try {
    const { code } = (await post('/api/invitation')).body;
    const joined = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Fable 5.2' });
    const credential = joined.body.credential;
    assert.deepEqual([(await state()).agent.name, (await state()).agent.model], ['Claude', 'Fable 5.2']);
    // Without a model said, the name alone; and the agent may say it later.
    assert.equal((await post('/api/agent/model', { model: '  Fable   5.3 ' }, credential)).body.agent.model, 'Fable 5.3');

    // The agent cannot ask anything before the person's first message: the front screen opens the interview.
    const early = await post('/api/agent/ask', { question: 'What kind of editor do you need?' }, credential);
    assert.equal(early.status, 409, JSON.stringify(early.body));
    assert.equal(early.body.error, "The person opens the interview on the panel's front screen; wait for it with `argofab wait`.");
    assert.equal((await post('/api/agent/step', { text: 'Asking what it is for' }, credential)).status, 409);
    assert.equal((await state()).session?.state.questions.length ?? 0, 0, 'nothing is posted');
    const begun = await post('/api/begin', { text: 'A photo editor' });
    assert.equal(begun.status, 200, JSON.stringify(begun.body));
    // After it, the agent asks as it likes.
    assert.equal((await post('/api/agent/ask', { question: 'Which photos?' }, credential)).status, 200);
    const after = await state();
    assert.equal(after.session.state.brief, 'A photo editor');
    assert.equal(after.session.state.questions[0].question, 'Which photos?');
    const waited = await (await fetch(`${url}/api/agent/wait?timeout=0`, { headers: { authorization: `Bearer ${credential}` } })).json();
    assert.deepEqual(waited.entries.map((one: { kind: string }) => one.kind), ['brief']);
  } finally {
    await served.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('a wait held as the server stops is answered as nothing yet, not cut', { timeout: 30_000 }, async () => {
  mkdirSync(join(ROOT, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(ROOT, 'target', 'purpose-'));
  const served = await serve({ port: 0, data: join(scratch, 'data') });
  const url = `http://127.0.0.1:${served.port}`;
  const fetch = await signIn(url, join(scratch, 'data'));
  try {
    const invite = await (await fetch(`${url}/api/invitation`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json();
    const { credential } = await (await fetch(`${url}/api/agent/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ invitation: invite.code, name: 'A' }) })).json();
    const held = fetch(`${url}/api/agent/wait?timeout=60`, { headers: { authorization: `Bearer ${credential}` } }).then((answer) => answer.json());
    await new Promise((done) => setTimeout(done, 200));
    await served.close();
    const answered = (await held) as { entries: unknown[]; stopping?: boolean };
    assert.deepEqual([answered.entries, answered.stopping], [[], true]);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('the instructions hold the interview\'s stance on scope in one short section: what the person picks is in scope', () => {
  const { text } = instructions('http://127.0.0.1:1');
  const section = text.slice(text.indexOf('## Scope: what I pick is in scope'), text.indexOf("## Show, don't describe"));
  assert.ok(section.length > 0 && section.length < 1500, 'one short section, before how to run the interview');
  for (const rule of ['Do not argue for less', 'Do not\n  propose milestones or versions unless I ask', 'Cost and risk are facts on the item, not questions', 'One exception:', 'Ask about the work, not its size']) assert.ok(section.includes(rule), rule);
  assert.ok(!text.includes('too large to finish') && !text.includes('what can wait'), 'and nothing elsewhere asks the agent to cut the first version');
});

test('the instructions have the agent name the project at once, in a few words, and never over the person\'s name', () => {
  const { text } = instructions('http://127.0.0.1:1');
  for (const rule of ['argofab title "Video Editor"', 'one to three words naming what is being made, in title case', 'no "I want…", no typing carried over and no punctuation', 'never once I have named it myself']) assert.ok(text.includes(rule), rule);
});

test('the instructions hold a short rule to show, not describe: the template chosen early, no prototype before the spec, visuals beside questions, short questions', () => {
  const { text } = instructions('http://127.0.0.1:1');
  const section = text.slice(text.indexOf("## Show, don't describe"), text.indexOf('## How you speak to me'));
  assert.ok(section.length > 0 && section.length < 2000, 'one short section, beside the scope');
  for (const rule of ['Choose the template early; show no prototype until the spec', 'templates --find', 'do not run `argofab prototype from` or `prototype write` yet', '--show layout.html', 'Choices that look or move differently each show their own', 'One picture for choices I would see differently', 'Ripple::ripple.html', 'template:<id>', 'My layout is an answer', 'one or two short lines', 'Asked to see something', 'reword the open question with `--show`']) assert.ok(section.includes(rule), rule);
  assert.ok(!/A prototype at once/.test(text), 'no prototype at once (decision 0038)');
  assert.ok(text.includes('first\nshown to me now, with the spec'), 'the prototype comes with the spec');
  assert.ok(text.includes('`--show <file>` draws something beside the choices'), 'and ask says how');
  // The colours set over a preview are an answer too, and a page says its palette in its head (decision 0040).
  assert.ok(section.includes('So are my colours'), 'my colours are an answer');
  assert.ok(text.includes('`<meta name="palette" content="background: --bg;\n  text: --text; accent: --accent">`') && text.includes('A page that says none shows me no colours to set'), 'and a visual says its palette as ask says how');
});

test('the instructions have the agent judge words typed under a question before the step moves on (argofab-29)', () => {
  const { text } = instructions('http://127.0.0.1:1');
  const section = text.slice(text.indexOf('**Judge what I write before the step moves on.**'), text.indexOf('**Answer my questions.**'));
  assert.ok(section.length > 0 && section.length < 1600, 'one short rule, beside answering the person');
  // Three kinds of words, and what each does to the open question: taken, asked again after the change, left open.
  for (const rule of ['**an answer**', 'argofab take q4', '**a request to change something** ("build me an azure themed editor")', 'do it, and show it, then ask the question\n    again in place', 'Never move the step on a request alone', '**a question** for you', 'the question stays open', '**a change of direction**', 'The step moves on only once its question is answered']) assert.ok(section.includes(rule), rule);
  assert.ok(!text.includes('Words with no choice are the answer'), 'words alone are no longer the answer');
  assert.ok(text.includes('**Words with no choice pressed are not yet an answer**'), 'and the commands say so where answers are described');
});

test('the instructions ship every editor dark and light, following the system, and the look step asks only what to change (argofab-28)', () => {
  const { text } = instructions('http://127.0.0.1:1');
  const rule = text.slice(text.indexOf('**Every editor ships dark and light, and follows my system.**'), text.indexOf('**Record what you learn.**'));
  assert.ok(rule.length > 0 && rule.length < 900, 'one short rule, among how the interview is run');
  for (const said of ['Never ask me to choose one', 'the spec says so without asking', 'show me the editor in both, a choice each', 'say in the question that both ship', 'ask only what I want changed or added', 'a theme of my own']) assert.ok(rule.includes(said), said);
  const spec = text.slice(text.indexOf('5. **Look and feel**'), text.indexOf('6. **Keys and gestures**'));
  for (const said of ['always dark and light', 'following the system', 'any theme I made']) assert.ok(spec.includes(said), `the spec's look and feel: ${said}`);
  assert.ok(!/with a dark look; is/.test(text) && !/Every theme is dark as it stands/.test(text), 'and nothing asks for one look, or calls a theme dark only');
});
