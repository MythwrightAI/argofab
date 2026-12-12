// What the command line prints: plain sentences an agent reads easily, each ending with what it may do next. Pure.

import type { Attached, Entry, Folded, Question } from '../shared/session.ts';
import { filesOf } from '../shared/session.ts';
import { DEFAULT_STEPS, STEP_SECTIONS, stepIndex, stepName } from '../shared/steps.ts';

const quoted = (text: string) => text.split('\n').map((line) => `  > ${line}`).join('\n');

const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** The files that came with something, one a line, with where to read each. */
function attachedOf(files: Attached[] | undefined): string {
  if (!files?.length) return '';
  return `\n  attached (read them from disk: look at pictures, read documents):\n${files.map((one) => `    ${one.id} ${one.name} (${size(one.size)}, ${one.type}): ${one.path}`).join('\n')}`;
}

function answerOf(question: Question | undefined, entry: Extract<Entry, { kind: 'answer' }>): string {
  const title = question ? `${entry.question} (${question.question})` : entry.question;
  if (entry.skipped) return `The person skipped ${title}. Decide by your own judgment, say so if it matters, and go on.`;
  const lines = [`The person answered ${title}:`];
  if (entry.chosen.length) lines.push(`  chose: ${entry.chosen.join('; ')}`);
  if (entry.text) lines.push(`  in their own words:`, quoted(entry.text));
  return lines.join('\n') + attachedOf(entry.files);
}

/** One thing the person said, as `wait` prints it. */
export function describe(entry: Entry, state: Folded, name: string): string {
  switch (entry.kind) {
    case 'answer':
      return answerOf(
        state.questions.find((one) => one.id === entry.question),
        entry,
      );
    case 'brief':
      return `The person began with what they want to build:\n${quoted(entry.text)}${attachedOf(entry.files)}\nThat answers the purpose question: do not ask it again. Note it (${name} note "..."), ask once about anything in it that is unclear, and go on to who it is for (${name} step users).`;
    case 'steps':
      return `The person changed the interview's steps: ${entry.change}.\nRun ${name} steps to see them. Go on over them in their order; a step they added is to be asked about, and given a section of its own in the spec.`;
    case 'message':
      return `The person wrote to you:\n${quoted(entry.text)}${attachedOf(entry.files)}\nAnswer them with ${name} say "...", then go on.`;
    case 'approved':
      return `The person approved version ${entry.version} of the spec${entry.prototype ? ` and version ${entry.prototype} of the prototype` : ''}. Stop here: this version of the wizard builds nothing. Thank them in one line with ${name} say "...", and end.`;
    case 'changes': {
      const about = entry.about ?? 'spec';
      const what = { spec: `version ${entry.version} of the spec`, prototype: `the prototype (version ${state.prototype?.version ?? '?'})`, both: `the spec (version ${entry.version}) and the prototype` }[about];
      const again = { spec: `${name} spec write < spec.md`, prototype: `${name} prototype write <file.html>`, both: `${name} spec write < spec.md and ${name} prototype write <file.html>` }[about];
      return `The person asks for changes to ${what}:\n${quoted(entry.text)}\nAsk if anything is unclear, then write it again with ${again}.`;
    }
    case 'started':
      return `The person started a new interview (the earlier one is kept). Begin again from its purpose.`;
    default:
      return `The person: ${entry.kind}.`;
  }
}

/** What to do after what `wait` printed. */
export function next(entries: readonly Entry[], state: Folded, name: string): string {
  if (state.phase === 'approved') return '';
  if (state.phase === 'changes') return '';
  if (entries.some((one) => one.kind === 'answer') && !state.open) return `Next: note what you understood (${name} note "..."), then ask the next question, or move the step.`;
  if (state.open) return `Question ${state.open.id} is still open; ${name} wait for its answer.`;
  return '';
}

export interface Seen {
  agent: { name: string; joined: string } | null;
  session: { id: string; entries: Entry[]; state: Folded };
  unread: number;
}

/** Where the session stands, as `session` prints it. */
export function standing(seen: Seen, name: string): string {
  const { state, id, entries } = seen.session;
  const lines: string[] = [];
  const phase = { interview: 'interviewing', spec: `spec version ${state.spec?.version} waiting for the person`, changes: 'the person asked for changes to the spec', approved: `spec version ${state.approved} approved: this version stops here` }[state.phase];
  const steps = state.steps;
  lines.push(`Session ${id}: step ${stepName(state.step, steps)} (${stepIndex(state.step, steps) + 1} of ${steps.length}), ${phase}.`);
  if (seen.agent) lines.push(`Connected as ${seen.agent.name}.`);
  lines.push(`Steps: ${steps.map((one) => (one.id === state.step ? `[${one.id}]` : one.id)).join(' → ')}  (${name} steps says what to learn at each)`);
  if (state.brief) lines.push(`The person began: "${state.brief.length > 200 ? `${state.brief.slice(0, 197)}…` : state.brief}" (the purpose question is answered; do not ask it again).`);
  const answered = state.questions.filter((one) => one.answer).length;
  lines.push(`Questions: ${state.questions.length} asked, ${answered} answered.`);
  if (state.spec) lines.push(`Spec: version ${state.spec.version}. Prototype: ${state.prototype ? `version ${state.prototype.version}` : `none yet (${name} prototype write <file.html>)`}.`);
  if (state.open) lines.push(`Open question ${state.open.id}: ${state.open.question}${state.open.options.length ? ` (${state.open.options.join(' | ')})` : ''}`);
  if (state.notes.length) {
    lines.push(`What we know so far (${state.notes.length}):`);
    for (const step of steps) for (const note of state.notes.filter((one) => one.step === step.id)) lines.push(`  ${note.id} [${step.id}] ${note.text}`);
  } else lines.push('What we know so far: nothing yet.');
  const last = [...entries].reverse().find((one) => one.from === 'person' && one.kind !== 'started' && one.kind !== 'brief');
  if (last) lines.push(`Last from the person: ${describe(last, state, name).split('\n')[0]}`);
  if (seen.unread) lines.push(`${seen.unread} thing${seen.unread === 1 ? '' : 's'} the person said you have not read: ${name} wait prints ${seen.unread === 1 ? 'it' : 'them'}.`);
  lines.push(nextFor(state, seen.unread, name));
  return lines.join('\n');
}

function nextFor(state: Folded, unread: number, name: string): string {
  if (state.phase === 'approved') return 'Next: nothing. The spec is approved; building it is the second half, not in this version.';
  if (unread) return `Next: ${name} wait.`;
  if (state.open) return `Next: ${name} wait for the answer to ${state.open.id}.`;
  if (state.phase === 'spec' && !state.prototype) return `Next: ${name} prototype write <file.html>, a clickable prototype of the main screen, then ${name} wait.`;
  if (state.phase === 'spec') return `Next: ${name} wait for the person to approve the spec and prototype, or ask for changes.`;
  if (state.phase === 'changes') return `Next: make the changes the person asked for, write again what they were about, and ${name} wait.`;
  if (!state.questions.length && state.brief) return `Next: ${name} note what they want to build, then ${name} step users and ask who it is for.`;
  if (!state.questions.length) return `Next: ${name} wait until the person writes what they want to build on the panel's front screen (or ${name} step purpose and ask it yourself).`;
  return `Next: ${name} ask the next question, ${name} step to move on, or ${name} spec write < spec.md when the idea is sharp.`;
}

/** The session's steps, as `steps` prints them. */
export function stepsTable(state: Folded): string {
  const at = stepIndex(state.step, state.steps);
  const width = Math.max(...state.steps.map((one) => one.name.length));
  const lines = state.steps.map((one, index) => {
    const where = state.phase === 'approved' || index < at ? 'done   ' : index === at ? 'current' : 'to do  ';
    const added = !STEP_SECTIONS[one.id] && !DEFAULT_STEPS.some((d) => d.id === one.id) ? ' (added by the person: give it a section in the spec)' : '';
    return `${String(index + 1).padStart(2)}. ${one.name.padEnd(width)}  ${where}  ${one.learn || '(nothing said; ask what matters here)'}${added}  [${one.id}]`;
  });
  return `The interview's steps, in the person's order (they may change them; wait tells you when):\n${lines.join('\n')}`;
}

/** Every file the person attached in a session, as `files` prints them. */
export function filesTable(entries: readonly Entry[]): string {
  const files = filesOf(entries);
  if (!files.length) return 'The person has attached nothing yet.';
  return `What the person attached (read each from disk; you run as them):\n${files.map((one) => `  ${one.id}  ${one.name}  ${size(one.size)}  ${one.type}  with ${one.with}\n      ${one.path}`).join('\n')}`;
}
