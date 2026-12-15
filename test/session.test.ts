// What a session's entries come to, and what each new entry is held to.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../shared/brand.ts';
import { describe, pinsTable } from '../cli/print.ts';
import type { Asked, Entry } from '../shared/session.ts';
import { admit, briefOf, filesOf, fold, Refused, titleOf } from '../shared/session.ts';
import { missingSections, SPEC_SECTIONS, stepOf } from '../shared/steps.ts';
import type { Step } from '../shared/steps.ts';

/** Entries from what was asked, each admitted against what came before, as the store adds them: from a fresh session. */
function bare(...asked: Asked[]): Entry[] {
  const entries: Entry[] = [{ kind: 'started', from: 'system', seq: 1, at: 't' }];
  for (const one of asked) entries.push({ ...admit(fold(entries), one), seq: entries.length + 1, at: 't' } as Entry);
  return entries;
}

/** The same from a session the person has opened with their first message, as the agent works in it. */
function play(...asked: Asked[]): Entry[] {
  const entries: Entry[] = [
    { kind: 'started', from: 'system', seq: 0, at: 't' },
    { kind: 'brief', from: 'person', text: 'An editor', seq: 1, at: 't' },
  ];
  for (const one of asked) entries.push({ ...admit(fold(entries), one), seq: entries.length, at: 't' } as Entry);
  return entries;
}

const refused = (entries: Entry[], asked: Asked, says: RegExp) => assert.throws(() => admit(fold(entries), asked), (error: unknown) => error instanceof Refused && says.test(error.message));

test('a new session begins at the purpose, interviewing, with nothing known', () => {
  const state = fold(bare());
  assert.equal(state.step, 'purpose');
  assert.equal(state.phase, 'interview');
  assert.equal(state.open, null);
  assert.deepEqual(state.notes, []);
  assert.equal(titleOf(state), 'Untitled project');
});

test('a question asked is open until it is answered, and numbered in order', () => {
  const asked = play({ kind: 'ask', question: 'What is it for?', options: ['A', 'B'] });
  assert.equal(fold(asked).open?.id, 'q1');
  const answered = play({ kind: 'ask', question: 'What is it for?', options: ['A', 'B'] }, { kind: 'answer', question: 'q1', chosen: ['B'], text: 'mostly' });
  const state = fold(answered);
  assert.equal(state.open, null);
  assert.deepEqual(state.questions[0]!.answer, { chosen: ['B'], text: 'mostly', skipped: false, seq: 3 });
  assert.equal(admit(state, { kind: 'ask', question: 'Next?' }).kind === 'ask' && (admit(state, { kind: 'ask', question: 'Next?' }) as { id: string }).id, 'q2');
});

test('a second question is refused while one is open, saying to wait', () => {
  refused(play({ kind: 'ask', question: 'One?' }), { kind: 'ask', question: 'Two?' }, /q1 is still open.*wait/);
});

test('an answer must fit its question: open, and among its choices, one or several (argofab-75)', () => {
  const entries = play({ kind: 'ask', question: 'Which?', options: ['A', 'B'] });
  refused(entries, { kind: 'answer', question: 'q9', chosen: ['A'] }, /not open/);
  refused(entries, { kind: 'answer', question: 'q1', chosen: ['C'] }, /not one of the question's choices/);
  assert.deepEqual((admit(fold(entries), { kind: 'answer', question: 'q1', chosen: ['A', 'B'] }) as { chosen: string[] }).chosen, ['A', 'B']);
  refused(entries, { kind: 'answer', question: 'q1' }, /Choose an answer/);
  const several = play({ kind: 'ask', question: 'Which?', options: ['A', 'B'], multi: true }, { kind: 'answer', question: 'q1', chosen: ['A', 'B'] });
  assert.deepEqual(fold(several).questions[0]!.answer?.chosen, ['A', 'B']);
});

test('a skipped question is answered with nothing chosen', () => {
  const state = fold(play({ kind: 'ask', question: 'Which?', options: ['A'] }, { kind: 'answer', question: 'q1', chosen: ['A'], skipped: true }));
  assert.deepEqual(state.questions[0]!.answer, { chosen: [], text: '', skipped: true, seq: 3 });
});

test('a question with several to choose needs two choices, and choices are not repeated', () => {
  refused(play(), { kind: 'ask', question: 'Which?', options: ['A'], multi: true }, /at least two/);
  refused(play(), { kind: 'ask', question: 'Which?', options: ['A', 'A'] }, /same thing/);
  refused(play(), { kind: 'ask', question: '   ' }, /empty/);
});

test('notes go under the step the interview is at, or the one named, and one may replace another', () => {
  const entries = play({ kind: 'note', text: 'A level editor' }, { kind: 'step', step: 'Look and feel' }, { kind: 'note', text: 'Dark' }, { kind: 'note', text: 'Just me', step: 'users' }, { kind: 'note', text: 'A level editor for a platformer', replaces: 'n1' });
  const state = fold(entries);
  assert.equal(state.step, 'look-and-feel');
  assert.deepEqual(
    state.notes.map((one) => [one.id, one.step, one.text]),
    [
      ['n4', 'purpose', 'A level editor for a platformer'],
      ['n2', 'look-and-feel', 'Dark'],
      ['n3', 'users', 'Just me'],
    ],
  );
  assert.equal(titleOf(state), 'Untitled project', 'never a title made of what the person began with');
  assert.match(briefOf(state), /## Purpose\n\n- A level editor for a platformer\n\n## Users\n\n- Just me\n\n## Look and feel\n\n- Dark/);
  refused(entries, { kind: 'note', text: 'x', replaces: 'n1' }, /no note n1/);
  refused(entries, { kind: 'note', text: 'x', step: 'nowhere' }, /not an objective/);
});

test('steps are known by id, name or a start no other shares', () => {
  assert.equal(stepOf('Data and files')?.id, 'data-and-files');
  assert.equal(stepOf('data & files')?.id, 'data-and-files');
  assert.equal(stepOf('MUST_HAVES')?.id, 'must-haves');
  assert.equal(stepOf('plat')?.id, 'platform');
  assert.equal(stepOf('p'), null);
  assert.equal(stepOf(''), null);
});

test('a spec is versioned, answered by the person for the version they read, and approval ends the interview', () => {
  const written = play({ kind: 'spec', text: '# One' }, { kind: 'changes', version: 1, text: 'Add layers' }, { kind: 'spec', text: '# Two' });
  const state = fold(written);
  assert.equal(state.spec?.version, 2);
  assert.equal(state.phase, 'spec');
  refused(written, { kind: 'approved', version: 1 }, /Version 2 .* has arrived/);
  const approved = play({ kind: 'spec', text: '# One' }, { kind: 'approved', version: 1 });
  assert.equal(fold(approved).phase, 'approved');
  refused(approved, { kind: 'ask', question: 'More?' }, /approved the spec: the interview is over/);
  refused(approved, { kind: 'spec', text: '# Again' }, /the interview is over/);
  refused(approved, { kind: 'approved', version: 1 }, /approved already/);
  assert.equal(admit(fold(approved), { kind: 'say', text: 'Thank you' }).kind, 'say');
  refused(play(), { kind: 'approved', version: 1 }, /no spec/);
});

test('a spec is read for the sections it has no heading for', () => {
  const whole = SPEC_SECTIONS.map((one) => `## ${one}\n\ntext`).join('\n\n');
  assert.deepEqual(missingSections(`# App\n\n${whole}`), []);
  assert.deepEqual(missingSections('# App\n\n## What it is\n\n## Recommended stack, with reasons\n'), SPEC_SECTIONS.filter((one) => one !== 'What it is' && one !== 'Recommended stack'));
});

test('a prototype is versioned beside the spec, approved with it, and changes may be asked of either', () => {
  const written = play({ kind: 'spec', text: '# One' }, { kind: 'prototype', html: '<p>one</p>' });
  let state = fold(written);
  assert.equal(state.prototype?.version, 1);
  assert.equal(state.phase, 'spec');
  refused(written, { kind: 'approved', version: 1 }, /prototype has arrived/);
  refused(written, { kind: 'changes', version: 1, text: 'x', about: 'everything' }, /spec, the prototype or both/);
  refused(play({ kind: 'spec', text: '# One' }), { kind: 'changes', version: 1, text: 'x', about: 'prototype' }, /no prototype/);
  refused(play(), { kind: 'prototype', html: 'just words' }, /not HTML/);

  const changed = play({ kind: 'spec', text: '# One' }, { kind: 'prototype', html: '<p>one</p>' }, { kind: 'changes', version: 1, text: 'Bigger', about: 'prototype' }, { kind: 'prototype', html: '<p>two</p>' });
  state = fold(changed);
  assert.equal(state.phase, 'spec', 'a new prototype answers changes asked of it');
  assert.equal(state.prototype?.version, 2);
  const approved = fold([...changed, { ...admit(state, { kind: 'approved', version: 1, prototype: 2 }), seq: 99, at: 't' } as Entry]);
  assert.equal(approved.approvedPrototype, 2);
  assert.equal(approved.phase, 'approved');
  refused(play({ kind: 'spec', text: '# One' }, { kind: 'approved', version: 1 }), { kind: 'prototype', html: '<p>late</p>' }, /the interview is over/);
});

test('a session from before prototypes still folds: an approval names none, changes are to the spec', () => {
  const entries: Entry[] = [
    { kind: 'started', from: 'system', seq: 1, at: 't' },
    { kind: 'spec', from: 'agent', version: 1, text: '# One', seq: 2, at: 't' },
    { kind: 'changes', from: 'person', version: 1, text: 'x', seq: 3, at: 't' } as Entry,
    { kind: 'spec', from: 'agent', version: 2, text: '# Two', seq: 4, at: 't' },
    { kind: 'approved', from: 'person', version: 2, seq: 5, at: 't' } as Entry,
  ];
  const state = fold(entries);
  assert.equal(state.approved, 2);
  assert.equal(state.approvedPrototype, null);
  assert.equal(state.prototype, null);
});

test('the spec has a Keys and gestures section, and the instructions require it, the navigation set and the ? sheet', () => {
  assert.ok(SPEC_SECTIONS.includes('Keys and gestures'));
  const instructions = readFileSync(join(ROOT, 'AGENT-INSTRUCTIONS.md'), 'utf8');
  for (const section of SPEC_SECTIONS) assert.match(instructions, new RegExp(`\\*\\*${section}\\*\\*`), `the instructions name the section ${section}`);
  for (const said of ['palette-only', 'Space-drag', 'middle-drag', 'frame the selection', '`?` sheet', 'do not ask it again']) assert.ok(instructions.includes(said), `the instructions say ${said}`);
});

test('a session may begin with what the person wants to build, which answers the purpose, once', () => {
  const entries = bare({ kind: 'brief', text: 'A level editor' });
  const state = fold(entries);
  assert.equal(state.brief, 'A level editor');
  refused(entries, { kind: 'brief', text: 'Again' }, /begun already/);
  // The agent asks nothing before the person's first message; an interview from before this whose agent asked the
  // purpose itself takes the first message as its answer, and one with an answer given has begun.
  refused(bare(), { kind: 'ask', question: 'What kind of editor do you need?' }, /The person opens the interview on the panel's front screen; wait for it with `argofab wait`\./);
  refused(bare(), { kind: 'step', step: 'purpose' }, /opens the interview/);
  refused(bare(), { kind: 'steps', by: 'agent', steps: [{ name: 'Purpose' }] }, /opens the interview/);
  const asked = bare({ kind: 'brief', text: 'A level editor' }, { kind: 'ask', question: 'Who uses it?' });
  assert.equal(fold(asked).questions.length, 1, 'after the first message, the agent asks');
  refused(asked, { kind: 'brief', text: 'Late' }, /begun already/);
});

test('the person adds, renames, reorders and removes steps; ids stay with renamed steps and the agent is told what changed', () => {
  const start = fold(play()).steps;
  const added = [...start.slice(0, 2), { name: 'Budget', learn: 'How much it may cost' }, ...start.slice(2)];
  let entries = play({ kind: 'steps', steps: added });
  let state = fold(entries);
  assert.equal(state.steps.length, 8);
  assert.deepEqual(state.steps[2], { id: 'budget', name: 'Budget', learn: 'How much it may cost' });
  const last = entries.at(-1)!;
  assert.ok(last.kind === 'steps' && last.from === 'person' && last.change === 'added "Budget" (to learn: How much it may cost)');

  const renamed = state.steps.map((one) => (one.id === 'users' ? { ...one, name: 'Audience' } : one));
  const reordered = [renamed[2]!, ...renamed.filter((_, at) => at !== 2)];
  const removed = reordered.filter((one) => one.id !== 'platform');
  entries = play({ kind: 'steps', steps: added }, { kind: 'step', step: 'platform' }, { kind: 'steps', steps: removed });
  state = fold(entries);
  assert.deepEqual(state.steps.map((one) => one.id), ['budget', 'purpose', 'users', 'must-haves', 'look-and-feel', 'data-and-files', 'confirm']);
  assert.equal(state.steps[2]!.name, 'Audience', 'renamed, the step keeps its id');
  assert.equal(state.step, 'budget', 'the step taken away while the interview was at it leaves it at the first');
  const change = entries.at(-1)!;
  assert.ok(change.kind === 'steps' && /renamed "Users" to "Audience"/.test(change.change) && /removed "Platform"/.test(change.change) && /put them in the order Budget, Purpose/.test(change.change));
  assert.equal(admit(state, { kind: 'step', step: 'Audience' }).kind, 'step', 'the agent may move to any step in the table');
  assert.equal(admit(state, { kind: 'step', step: 'budget' }).kind, 'step');
  refused(entries, { kind: 'step', step: 'platform' }, /not an objective; they are budget, purpose/);
  refused(entries, { kind: 'steps', steps: [] }, /at least one objective/);
  refused(entries, { kind: 'steps', steps: [{ name: 'A' }, { name: 'a' }] }, /Two objectives are called/);
  assert.ok(!missingSections('# App\n', state.steps).includes('Budget'), 'objectives want no section of their own: the spec keeps its shape');
});

test('the agent may take one of its messages back: the panel stops showing it and the transcript keeps both', () => {
  const entries = play({ kind: 'say', text: 'Fresh start!' }, { kind: 'say', text: 'Good question: yes.' }, { kind: 'unsay', id: 'm1' });
  const state = fold(entries);
  assert.deepEqual(state.says.map((one) => one.id), ['m1', 'm2']);
  assert.deepEqual(state.unsaid, ['m1']);
  refused(entries, { kind: 'unsay', id: 'm1' }, /taken back already/);
  refused(entries, { kind: 'unsay', id: 'm9' }, /no message m9 of yours; yours are m1, m2/);
  const old: Entry[] = [{ kind: 'started', from: 'system', seq: 1, at: 't' }, { kind: 'say', from: 'agent', text: 'From before ids', seq: 2, at: 't' }];
  assert.equal(fold(old).says[0]!.id, 'm1', 'a message from before ids is numbered by its place');
});

test('the open question may be reworded in place: it keeps its number; its line under it may be taken away', () => {
  const entries = play({ kind: 'ask', question: 'In a sentence, what is the application for?', options: ['A', 'B'], why: 'Everything else follows.' }, { kind: 'reword', question: 'q1', text: 'What do you want to build?', why: '' });
  const state = fold(entries);
  assert.equal(state.open?.id, 'q1');
  assert.equal(state.open?.question, 'What do you want to build?');
  assert.equal(state.open?.why, '');
  assert.deepEqual(state.open?.options, ['A', 'B'], 'choices stay unless new ones are given');
  refused(play({ kind: 'ask', question: 'One?' }, { kind: 'answer', question: 'q1', text: 'x' }), { kind: 'reword', question: 'q1', text: 'Again?' }, /Only the open question/);
});

test('the agent may clear its objectives; the person may not leave none', () => {
  const entries = play({ kind: 'steps', steps: [{ name: 'Gather more information' }], by: 'agent' }, { kind: 'steps', steps: [], by: 'agent', clear: true });
  const state = fold(entries);
  assert.deepEqual(state.steps, []);
  assert.equal(state.step, '');
  refused(entries, { kind: 'steps', steps: [] }, /at least one objective/);
});

test('a revision of the objectives keeps those it names, by name or id, with their ids and what was done or current', () => {
  const four = ['Kind of editing', 'Who and where', 'First version', 'Files'].map((name) => ({ name }));
  const entries = play({ kind: 'steps', steps: four, by: 'agent' }, { kind: 'step', step: 'who and where' }, { kind: 'step', step: 'first version' }, { kind: 'step', step: 'files' });
  const before = fold(entries);
  assert.deepEqual(before.done, ['kind-of-editing', 'who-and-where', 'first-version']);
  const eight = [...four, ...['Look', 'Budget', 'Deadline', 'Confirm'].map((name) => ({ name }))];
  const revised = fold([...entries, { ...admit(before, { kind: 'steps', steps: eight, by: 'agent' }), seq: 99, at: 't' } as Entry]);
  assert.deepEqual(revised.steps.filter((one) => !one.fixed).map((one) => one.id), ['kind-of-editing', 'who-and-where', 'first-version', 'files', 'look', 'budget', 'deadline', 'confirm'], 'no -2 ids');
  assert.deepEqual(revised.steps.filter((one) => one.fixed).map((one) => one.id), ['fleet', 'plan-review', 'workspace-setup', 'start-building'], 'and those every interview ends with, after them');
  assert.equal(revised.step, 'files', 'the current one stays current');
  assert.deepEqual(revised.done, ['kind-of-editing', 'who-and-where', 'first-version'], 'what was done stays done');
  const moved = [eight[4]!, ...eight.slice(0, 4), ...eight.slice(5)].map((one) => ({ ...one }));
  const reordered = fold([...entries, { ...admit(before, { kind: 'steps', steps: moved, by: 'agent' }), seq: 99, at: 't' } as Entry]);
  assert.equal(reordered.step, 'files');
  assert.ok(!reordered.done.includes('look'), 'a new one put before the current is still to do');
  const renamed = fold([...entries, { ...admit(before, { kind: 'steps', steps: [{ id: 'files', name: 'Data and files' }, ...four.slice(0, 3)], by: 'agent' }), seq: 99, at: 't' } as Entry]);
  assert.equal(renamed.steps[0]!.id, 'files', 'renamed by its id, it keeps it');
  assert.equal(renamed.step, 'files');
});

test('what was done under an id a revision later changed stays done, by the objective name it had', () => {
  const named = (ids: string[], names: string[]) => ids.map((id, at) => ({ id, name: names[at]!, learn: '' }));
  const names = ['Kind of editing', 'Who and where', 'First version', 'Files'];
  const entries: Entry[] = [
    { kind: 'started', from: 'system', seq: 1, at: 't' },
    { kind: 'steps', from: 'agent', steps: named(['kind-of-editing-2', 'who-and-where-2', 'first-version-2', 'files-2'], names), change: '', seq: 2, at: 't' },
    { kind: 'ask', from: 'agent', id: 'q1', question: 'Which?', options: [], why: '', multi: false, seq: 3, at: 't' },
    { kind: 'answer', from: 'person', question: 'q1', chosen: [], text: 'Drawing', skipped: false, seq: 4, at: 't' },
    { kind: 'step', from: 'agent', step: 'who-and-where-2', seq: 5, at: 't' },
    { kind: 'steps', from: 'agent', steps: named(['kind-of-editing', 'who-and-where', 'first-version', 'files'], names), change: '', seq: 6, at: 't' },
    { kind: 'step', from: 'agent', step: 'files', seq: 7, at: 't' },
  ];
  const state = fold(entries);
  assert.equal(state.step, 'files');
  assert.ok(state.done.includes('kind-of-editing'), 'answered under its earlier id, it is done');
  assert.ok(state.done.includes('who-and-where'), 'moved on from under its earlier id, it is done');
});

test('a comment pinned to the prototype keeps its spot, view and what is there, and gathers a thread until resolved', () => {
  const entries = play({ kind: 'spec', text: '# One', figures: ['level.png'] }, { kind: 'prototype', html: '<p>one</p>' }, { kind: 'pin', target: 'prototype', version: 1, x: 0.4, y: 1.7, view: 'Develop', spot: { role: 'button', label: '', text: 'Export', path: 'main > button.export' }, text: 'Bigger, please' }, { kind: 'pin-reply', pin: 'p1', text: 'Will do.', by: 'agent' }, { kind: 'pin', target: 'figure', figure: 'level.png', version: 1, x: 0.1, y: 0.2, text: 'Darker here' });
  const state = fold(entries);
  assert.equal(state.pins.length, 2);
  const [first, second] = state.pins;
  assert.deepEqual([first!.id, first!.number, first!.x, first!.y, first!.view, first!.spot?.text], ['p1', 1, 0.4, 1, 'Develop', 'Export'], 'the spot is held inside the surface');
  assert.deepEqual(first!.thread.map((one) => [one.who, one.text]), [['person', 'Bigger, please'], ['agent', 'Will do.']]);
  assert.equal(second!.figure, 'level.png');
  const resolved = fold([...entries, { ...admit(state, { kind: 'pin-resolve', pin: 'p1' }), seq: 99, at: 't' } as Entry]);
  assert.ok(resolved.pins[0]!.resolved);
  refused(entries, { kind: 'pin', target: 'figure', figure: 'nope.png', version: 1, x: 0, y: 0, text: 'x' }, /no figure "nope.png"/);
  refused(play(), { kind: 'pin', target: 'prototype', version: 1, x: 0, y: 0, text: 'x' }, /no prototype yet/);
  refused(entries, { kind: 'pin-reply', pin: 'p9', text: 'x' }, /no pin p9/);
});

test('a comment on a pin and a reply carry the files sent with them, which the agent is told of with their paths', () => {
  const palette = { id: 'f1', name: 'palette.png', size: 2048, type: 'image/png', path: '/data/files/f1-palette.png' };
  const notes = { id: 'f2', name: 'notes.txt', size: 10, type: 'text/plain', path: '/data/files/f2-notes.txt' };
  const entries = play({ kind: 'spec', text: '# One' }, { kind: 'prototype', html: '<p>one</p>' }, { kind: 'pin', target: 'prototype', version: 1, x: 0.4, y: 0.7, text: 'Use these colours', files: [palette] }, { kind: 'pin-reply', pin: 'p1', text: '', files: [notes] });
  const state = fold(entries);
  assert.deepEqual(state.pins[0]!.thread.map((one) => [one.text, one.files?.map((file) => file.name)]), [['Use these colours', ['palette.png']], ['(see what is attached)', ['notes.txt']]], 'a file alone is enough said');
  const [pin, reply] = entries.slice(-2) as [Entry, Entry];
  assert.match(describe(pin, state, 'argofab'), /> Use these colours\n {2}attached \(read them from disk: look at pictures, read documents\):\n {4}f1 palette\.png \(.*image\/png\): \/data\/files\/f1-palette\.png\nTake it as a change request/);
  assert.match(describe(reply, state, 'argofab'), /f2 notes\.txt .*: \/data\/files\/f2-notes\.txt\nAnswer there/);
  assert.match(pinsTable(state, 'argofab'), /person: Use these colours\n.*\n.*\/data\/files\/f1-palette\.png/);
  assert.deepEqual(filesOf(entries).map((one) => [one.id, one.with]), [['f1', 'pin p1'], ['f2', 'pin p1']]);
  // Only the person attaches: files an agent names are not taken.
  assert.ok(!('files' in admit(state, { kind: 'pin-reply', pin: 'p1', text: 'Done', by: 'agent', files: [palette] })));
  refused(entries, { kind: 'pin-reply', pin: 'p1', text: ' ' }, /empty/);
});

test('the plan is drafted with the spec, in the project made for it, and comments are pinned on its cards; the team waits for approval', () => {
  refused(play(), { kind: 'project', project: 'tile-forge', name: 'Tile Forge' }, /no spec yet: the plan is drafted with the spec/);
  const spec = play({ kind: 'spec', text: '# Tile Forge' });
  refused(spec, { kind: 'plan', change: 'added 3 cards', cards: [] }, /no Mythwright project yet/);
  const drafted = play({ kind: 'spec', text: '# Tile Forge' }, { kind: 'project', project: 'tile-forge', name: 'Tile Forge' }, { kind: 'plan', by: 'agent', change: 'added 1 card', cards: ['tile-forge-1'] });
  assert.equal(fold(drafted).plan!.version, 1);
  refused(drafted, { kind: 'team', members: [{ name: 'w', program: 'claude' }] }, /once the person approves the spec, the prototype and the plan/);
  const approved = play({ kind: 'spec', text: '# Tile Forge' }, { kind: 'approved', version: 1, prototype: null });
  refused(approved, { kind: 'plan', change: 'added 3 cards', cards: [] }, /no Mythwright project yet/);
  const made = play({ kind: 'spec', text: '# Tile Forge' }, { kind: 'approved', version: 1, prototype: null }, { kind: 'project', project: 'tile-forge', name: 'Tile Forge' });
  refused(made, { kind: 'project', project: 'again', name: 'Again' }, /built in Mythwright project tile-forge already/);
  refused(made, { kind: 'pin', target: 'plan', figure: 'tile-forge-1', version: 1, x: 0.5, y: 0.5, text: 'Split it' }, /no plan yet/);
  const planned = play(
    { kind: 'spec', text: '# Tile Forge' },
    { kind: 'approved', version: 1, prototype: null },
    { kind: 'project', project: 'tile-forge', name: 'Tile Forge' },
    { kind: 'plan', by: 'agent', change: 'added 2 cards', cards: ['tile-forge-1', 'tile-forge-2'] },
    { kind: 'pin', target: 'plan', figure: 'tile-forge-1', version: 1, x: 0.5, y: 0.5, view: 'graph', text: 'Split it' },
    { kind: 'pin-reply', pin: 'p1', text: 'Will do', by: 'agent' },
  );
  const state = fold(planned);
  assert.equal(state.project, 'tile-forge');
  assert.deepEqual(state.plan, { version: 1, seq: 5, from: 'agent', change: 'added 2 cards' });
  assert.deepEqual(state.pins[0]!.thread.map((one) => one.who), ['person', 'agent']);
  // Everything else stays stopped after approval: no comment on the prototype, no new question.
  refused(planned, { kind: 'ask', question: 'More?' }, /approved the spec/);
});

test('the project is named by the agent in a few words, and a name the person gives wins and is never overwritten', () => {
  let entries = play();
  const add = (asked: Parameters<typeof admit>[1]) => {
    const said = admit(fold(entries), asked);
    entries = [...entries, { ...said, seq: entries.length, at: 'now' } as never];
  };
  assert.equal(titleOf(fold(entries)), 'Untitled project');
  assert.throws(() => add({ kind: 'title', text: 'I want to make a video editor for my clips', by: 'agent' }), Refused, 'a title, not a sentence');
  add({ kind: 'title', text: 'Video Editor', by: 'agent' });
  assert.deepEqual(fold(entries).title, { text: 'Video Editor', by: 'agent' });
  add({ kind: 'title', text: 'Clip Studio' });
  assert.deepEqual(fold(entries).title, { text: 'Clip Studio', by: 'person' });
  assert.throws(() => add({ kind: 'title', text: 'Video Editor', by: 'agent' }), (error: Error) => error instanceof Refused && /their name stands/.test(error.message));
  assert.equal(titleOf(fold(entries)), 'Clip Studio');
});

test('every interview ends with the agent fleet, the plan, the workspace\'s setup and the start: after the agent\'s own, kept from the agent, the person\'s to take away, and lit by approval', () => {
  const own = ['Purpose', 'Users'].map((name) => ({ name }));
  let entries = play({ kind: 'steps', steps: own, by: 'agent' });
  let state = fold(entries);
  assert.deepEqual(state.steps.map((one) => one.name), ['Purpose', 'Users', 'Agent fleet', 'Plan', 'Workspace setup', 'Start building']);
  // The agent's list without them, or naming one among its own, keeps them after its own, once each.
  const again = admit(state, { kind: 'steps', steps: [{ name: 'Purpose' }, { name: 'Agent fleet' }, { name: 'Users' }], by: 'agent' });
  assert.deepEqual((again as { steps: Step[] }).steps.map((one) => one.name), ['Purpose', 'Users', 'Agent fleet', 'Plan', 'Workspace setup', 'Start building']);
  // Before approval no question is asked under them, and the agent may not go to one.
  assert.throws(() => admit(state, { kind: 'step', step: 'agent fleet' }), /comes once the person approves/);
  // The person takes "Workspace setup" away: it stays away when the agent writes its own again.
  const kept = state.steps.filter((one) => one.id !== 'workspace-setup');
  entries = [...entries, { ...admit(state, { kind: 'steps', steps: kept, by: 'person' }), seq: 50, at: 't' } as Entry];
  state = fold(entries);
  assert.deepEqual(state.removedFixed, ['workspace-setup']);
  const later = admit(state, { kind: 'steps', steps: own, by: 'agent' }) as { steps: Step[] };
  assert.ok(!later.steps.some((one) => one.id === 'workspace-setup'), 'taken away by the person, it stays away');
  // Approved, the interview goes on at the agent fleet, its own objectives done; a question may be asked there.
  entries = [...entries, { kind: 'spec', from: 'agent', version: 1, text: '# An editor', seq: 60, at: 't' }, { kind: 'approved', from: 'person', version: 1, prototype: null, seq: 61, at: 't' }];
  state = fold(entries);
  assert.equal(state.step, 'fleet', 'approval lights the agent fleet');
  const fleetAsk = admit(state, { kind: 'ask', question: 'Who reviews the work?', options: ['A reviewer on another program', 'A council of two'] });
  assert.equal(fleetAsk.kind, 'ask');
  assert.throws(() => admit(state, { kind: 'step', step: 'users' }), /the objectives left are Agent fleet, Plan, Start building/);
});

test('a comment on an earlier version of the prototype keeps that version, and the agent is told it is not the latest', () => {
  const entries = play({ kind: 'spec', text: '# One' }, { kind: 'prototype', html: '<p>one</p>' }, { kind: 'prototype', html: '<p>two</p>' }, { kind: 'pin', target: 'prototype', version: 1, x: 0.2, y: 0.3, text: 'This was better' });
  const state = fold(entries);
  assert.equal(state.prototype!.version, 2);
  assert.equal(state.pins[0]!.version, 1, 'the version it was made on, not the latest');
  assert.match(describe(entries.at(-1)!, state, 'argofab'), /pin p1 on the prototype \(version 1, not the latest \(2\)\)/);
  assert.match(pinsTable(state, 'argofab'), /p1 on the prototype \(version 1, not the latest \(2\)\)/);
  refused(entries, { kind: 'pin', target: 'prototype', version: 3, x: 0, y: 0, text: 'x' }, /no version 3 of the prototype to comment on: it has versions 1 to 2/);
  refused(entries, { kind: 'pin', target: 'prototype', version: 0, x: 0, y: 0, text: 'x' }, /no version 0/);
  assert.equal(fold(play({ kind: 'spec', text: '# One' }, { kind: 'prototype', html: '<p>one</p>' }, { kind: 'prototype', html: '<p>two</p>' }, { kind: 'pin', target: 'prototype', version: 2, x: 0, y: 0, text: 'Latest' })).pins[0]!.version, 2);
});

test("a simulation is kept as the prototype version's, held to moon glass's tour, and where the person left it is told to the agent", () => {
  const tour = { steps: [{ target: '#roof', do: 'press', title: 'Draw the roof', says: 'Press the roof tool.' }, { title: 'Read the quote' }, { target: '#send', title: 'Send it' }] };
  refused(play({ kind: 'spec', text: '# One' }), { kind: 'simulation', tour }, /no prototype yet to play a simulation of/);
  const entries = play({ kind: 'spec', text: '# One' }, { kind: 'prototype', html: '<p>one</p>' }, { kind: 'prototype', html: '<p>two</p>' }, { kind: 'simulation', tour });
  const state = fold(entries);
  const kept = entries.at(-1)!;
  assert.equal(kept.kind === 'simulation' ? kept.version : null, 2, "the latest version's");
  assert.deepEqual(state.simulations['2']!.steps.map((one) => one.title), ['Draw the roof', 'Read the quote', 'Send it']);
  refused(entries, { kind: 'simulation', tour: { steps: [{ do: 'press', title: 'Press' }] } }, /^Step 1 presses its target, and has none\.$/);
  refused(entries, { kind: 'simulation', tour: { steps: [] } }, /at least one step/);
  refused(entries, { kind: 'played', version: 1, how: 'left', step: 0 }, /Version 1 of the prototype has no simulation/);
  const left = [...entries, { ...admit(state, { kind: 'played', version: 2, how: 'left', step: 1 }), seq: 99, at: 't' } as Entry];
  const after = fold(left);
  assert.deepEqual(after.played.map(({ version, how, step, of }) => [version, how, step, of]), [[2, 'left', 1, 3]]);
  assert.match(describe(left.at(-1)!, after, 'argofab'), /^The person played the simulation of prototype version 2 and left it at step 2 of 3 \("Read the quote"\); they are back where they were\. If it was left early, ask/);
  const done = { ...admit(after, { kind: 'played', version: 2, how: 'done', step: 9 }), seq: 100, at: 't' } as Entry;
  assert.match(describe(done, fold([...left, done]), 'argofab'), /played the simulation of prototype version 2 to its end \(3 steps\); they are back where they were/);
});

test('a comment on an area keeps its box and what lies in it, a spot none, and the agent is told the area', () => {
  const entries = play(
    { kind: 'spec', text: '# One', figures: ['level.png'] },
    { kind: 'prototype', html: '<p>one</p>' },
    { kind: 'pin', target: 'prototype', version: 1, x: 0.1, y: 0.4, w: 0.3, h: 0.2, view: 'Level', spot: { role: 'aside', label: '', text: 'Tiles', path: 'aside' }, inside: [{ role: 'button', label: 'Export', text: '', path: 'main > button' }, { role: 'region', label: 'Layers', text: '', path: 'aside > section' }], text: 'All of this' },
    { kind: 'pin', target: 'figure', figure: 'level.png', version: 1, x: 0.8, y: 0.9, w: 0.5, h: 0.5, text: 'This corner' },
    { kind: 'pin', target: 'prototype', version: 1, x: 0.5, y: 0.5, w: 0.004, h: 0.3, text: 'Too thin' },
  );
  const state = fold(entries);
  const [area, figure, thin] = state.pins;
  assert.deepEqual([area!.w, area!.h, area!.inside!.map((one) => one.label)], [0.3, 0.2, ['Export', 'Layers']]);
  assert.deepEqual([figure!.w, figure!.h], [1 - 0.8, 1 - 0.9], 'held to what is left of the surface');
  assert.ok(!('w' in thin!) && !('inside' in thin!), 'too small to see: a spot');
  const pinned = entries.filter((one) => one.kind === 'pin');
  const told = describe(pinned[0]!, state, 'argofab');
  assert.match(told, /pin p1 on the prototype \(version 1; Level view; an area 30% wide and 20% high, from 10% across and 40% down; in it: button "Export", region "Layers"\)/);
  assert.ok(!told.includes('at: aside'), 'an area is said by its box and what is in it, not by the element at its corner');
  assert.match(describe(pinned[1]!, state, 'argofab'), /figure level\.png \(version 1; an area 20% wide and 10% high, from 80% across and 90% down\)/);
});
