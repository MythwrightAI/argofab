// What the command line prints: plain sentences an agent reads easily, each ending with what it may do next. Pure.

import { aboutParts, partsSaid } from '../shared/changes.ts';
import type { Attached, Entry, Folded, Question, Quoted, Spot } from '../shared/session.ts';
import { filesOf } from '../shared/session.ts';
import { stepIndex, stepName } from '../shared/steps.ts';
import type { Board } from '../shared/plan.ts';
import { criticalPath, doneColumn, readyNow } from '../shared/plan.ts';
import type { Program } from '../shared/team.ts';
import { asRows, teamOf, warnings } from '../shared/team.ts';
import { line } from '../shared/setup.ts';
import { profileSaid } from '../shared/profile.ts';
import { paletteSaid, themeSaid } from '../shared/palette.ts';

const quoted = (text: string) => text.split('\n').map((line) => `  > ${line}`).join('\n');

const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** What an agent does first with what the person wrote (argofab-73), said each time it is handed some. */
const ACKNOWLEDGE = 'one short line that shows what you understood and what you will do with it, never "Got it" alone.';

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
  if (question && !question.multi && entry.chosen.length > 1) lines.push(`  (they took ${entry.chosen.length} where you asked for one: do all of them)`);
  if (entry.text) lines.push(`  in their own words:`, quoted(entry.text));
  return lines.join('\n') + attachedOf(entry.files);
}

/** Where a pin is, in words: the prototype's version, its view and what is there, words of the spec with their heading, or a figure of it; an area its box and what is in it. */
function where(pin: { target: string; figure: string; version: number; x: number; y: number; w?: number; h?: number; view: string; spot: Spot | null; inside?: Spot[]; quoted?: Quoted }, state: Folded): string {
  if (pin.quoted) return `"${pin.quoted.quote}"${pin.quoted.under.length ? `, under ${pin.quoted.under.at(-1)}` : ''} (the spec, version ${pin.version}${state.spec && state.spec.version !== pin.version ? `; it is at version ${state.spec.version} now` : ''})`;
  if (pin.target === 'plan') return `card ${pin.figure} of the plan${pin.view ? ` (seen in its ${pin.view})` : ''}${pin.spot?.text ? `, "${pin.spot.text}"` : ''}`;
  const area = pin.w && pin.h ? `; an area ${percent(pin.w)} wide and ${percent(pin.h)} high, from ${percent(pin.x)} across and ${percent(pin.y)} down` : '';
  if (pin.target === 'figure') return `the spec's figure ${pin.figure} (version ${pin.version}${state.spec && state.spec.version !== pin.version ? `; the spec is at version ${state.spec.version} now` : ''}${area})`;
  const named = (one: Spot) => `${one.role}${one.label || one.text ? ` "${one.label || one.text}"` : ''}`;
  const spot = pin.spot && !area ? `; at: ${named(pin.spot)}${pin.spot.path ? `, path ${pin.spot.path}` : ''}` : '';
  const inside = area && pin.inside?.length ? `; in it: ${pin.inside.map(named).join(', ')}` : '';
  return `the prototype (version ${pin.version}${state.prototype && state.prototype.version !== pin.version ? `, not the latest (${state.prototype.version})` : ''}${pin.view ? `; ${pin.view} view` : ''}${area}${spot}${inside})`;
}

/** A fraction of a surface, as a whole percent. */
const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

/** The open pins with their threads, as `pins` prints them. */
export function pinsTable(state: Folded, name: string): string {
  const open = state.pins.filter((one) => !one.resolved);
  if (!open.length) return state.pins.length ? `Every pin is resolved (${state.pins.length}).` : 'The person has pinned no comments yet.';
  return open
    .map((pin) => [`${pin.id} on ${where(pin, state)}:`, ...pin.thread.map((said) => `  ${said.who === 'person' ? 'person' : 'you'}: ${said.text}${attachedOf(said.files).replaceAll('\n', '\n  ')}`), `  (${name} reply ${pin.id} "...")`].join('\n'))
    .join('\n');
}

/** What to do after the person changed an earlier answer (asked at `since`, 0 for what they began with). */
function reconsider(state: Folded, name: string, since: number): string {
  const after = state.questions.filter((one) => one.answer && one.asked > since).map((one) => one.id);
  return [
    `Reconsider what depends on it.`,
    after.length ? ` The answers given after it (${after.join(', ')}): one that still fits needs nothing; ask one that no longer fits again (${name} reask q3 --why "...", reworded with --question where it helps).` : '',
    state.open ? ` The open question ${state.open.id}: it stays open; reword it (${name} reword) or drop it (${name} drop ${state.open.id} --why "...") if it no longer fits.` : '',
    ` Change the objectives to fit (${name} objectives set), and note in a line what changed and why (${name} note, --replaces where a note said otherwise).`,
    state.spec ? ` The spec is out: write it again (${name} spec write).` : '',
    ' Then go on.',
  ].join('');
}

/** What is asked of the agent by what is said about a card: an answer there, and the change where one is asked for. */
const onCard = (pin: string, name: string) => `Answer them there: ${name} reply ${pin} "...". Where they ask for a change, make it first (${name} plan toml, then ${name} plan write) and say in the answer what changed; a question needs only its answer.`;

/** One thing the person said, as `wait` prints it. */
export function describe(entry: Entry, state: Folded, name: string): string {
  switch (entry.kind) {
    case 'answer':
      return answerOf(
        state.questions.find((one) => one.id === entry.question),
        entry,
      );
    case 'pin':
      if (entry.target === 'plan') return `The person said about ${where(entry, state)} (pin ${entry.id}):\n${quoted(entry.text)}${attachedOf(entry.files)}\n${onCard(entry.id, name)}`;
      return `The person commented at pin ${entry.id} on ${where(entry, state)}:\n${quoted(entry.text)}${attachedOf(entry.files)}\nTake it as a change request: answer in its thread (${name} reply ${entry.id} "..."), revise the ${entry.target === 'figure' || entry.target === 'words' ? 'spec' : 'prototype'}, and say in the thread what changed.`;
    case 'played': {
      // Where the simulation was left, by the step's own title, so the agent can ask after it (argofab-49).
      const title = state.simulations[String(entry.version)]?.steps[entry.step]?.title;
      const where = entry.how === 'done' ? `to its end (${entry.of} steps)` : `and left it at step ${entry.step + 1} of ${entry.of}${title ? ` ("${title}")` : ''}`;
      return `The person played the simulation of prototype version ${entry.version} ${where}; they are back where they were.${entry.how === 'left' ? ' If it was left early, ask whether something there was unclear or wrong.' : ''}`;
    }
    case 'layout':
      return `The person changed the prototype's layout (${entry.template}): ${entry.change}.\nThe layout, as JSON: ${JSON.stringify(entry.layout)}\nTake it into the spec where it says how the screen is laid out; ${name} prototype from ${entry.template} keeps it when you make the prototype again. Ask only if a change leaves you unsure what they want.`;
    case 'theme':
      return themeSaid(entry, state.questions.find((one) => one.id === entry.question)?.question);
    case 'palette':
      return paletteSaid(entry, entry.change, name, entry.of === 'prototype' ? state.prototype?.template : undefined);
    case 'pin-reply': {
      const pin = state.pins.find((one) => one.id === entry.pin);
      if (pin?.target === 'plan') return `The person said more about ${where(pin, state)} (pin ${pin.id}):\n${quoted(entry.text)}${attachedOf(entry.files)}\n${onCard(pin.id, name)}`;
      return `The person wrote in the thread of pin ${entry.pin}:\n${quoted(entry.text)}${attachedOf(entry.files)}\nAnswer there: ${name} reply ${entry.pin} "...".`;
    }
    case 'pin-resolve':
      return `The person ${entry.resolved ? 'resolved' : 'reopened'} pin ${entry.pin}.`;
    case 'revise': {
      const asked = state.questions.find((one) => one.id === entry.question);
      const said = (chosen: string[], text: string) => [chosen.length ? `chose ${chosen.join('; ')}` : '', text ? `wrote "${text}"` : ''].filter(Boolean).join(', ') || 'skipped it';
      return `The person changed their answer to ${entry.question}${asked ? ` (${asked.question})` : ''}: they ${said(entry.chosen, entry.text)}, where before they ${entry.was.skipped ? 'skipped it' : said(entry.was.chosen, entry.was.text)}.${attachedOf(entry.files)}\n${reconsider(state, name, asked?.asked ?? 0)}`;
    }
    case 'rebrief':
      return `The person changed what they want to build. Before:\n${quoted(entry.was)}\nNow:\n${quoted(entry.text)}${attachedOf(entry.files)}\nThis may reshape the whole interview: say so in a line (${name} say "..."), ${state.title?.by === 'person' ? '' : `name the project again if what is being made changed (${name} title "..."), `}then ${reconsider(state, name, 0).replace(/^Reconsider/, 'reconsider')}`;
    case 'brief':
      return `${entry.profile ? `${profileSaid(entry.profile)}\n` : ''}The person began with what they want to build:\n${quoted(entry.text)}${attachedOf(entry.files)}\nThat answers the purpose question: do not ask it again. Note it (${name} note "..."), propose a few objectives fitted to it (${name} objectives set < lines), and go on.`;
    case 'title':
      return `The person named the project "${entry.text}" themselves. Call it that from now on, and never rename it.${state.brief === null ? ` They have not written what they want to build yet: ask nothing, and run \`${name} wait\` again and again, without ending your turn, for their first message.` : ''}`;
    case 'steps':
      return `The person changed the objectives: ${entry.change}.\nRun ${name} objectives to see them. Go on over them in their order; one they added is to be worked through like yours.`;
    case 'message': {
      const under = entry.during ? state.questions.find((one) => one.id === entry.during) : undefined;
      if (!under || under.answer) {
        const said = `The person wrote to you${entry.where ? `, looking at ${entry.where}` : ', in the Chat view'}:\n${quoted(entry.text)}${attachedOf(entry.files)}\nAnswer them with ${name} say "..." before anything else, then go on: ${ACKNOWLEDGE}`;
        // With the spec before them, most of what they write is something to change.
        return state.phase === 'spec' ? `${said}\nWhere it asks for a change, make it now and write again what it is about: the spec (${name} spec write < spec.md), the prototype (${name} prototype write <file.html>), the plan (${name} plan write < plan.toml), or more than one. Where it only asks, the answer is enough. Ask if anything is unclear.` : said;
      }
      return [
        `The person wrote to you under ${under.id} (${under.question}), with no choice pressed${entry.where ? `, looking at ${entry.where}` : ''}:`,
        `${quoted(entry.text)}${attachedOf(entry.files)}`,
        `First, before you think it over: ${name} say "...". ${ACKNOWLEDGE}`,
        `Then judge it before ${under.id} moves on. An answer to it: take it (${name} take ${under.id}${under.options.length ? `, --chose "..." where it names a choice` : ''}). A request to change something: do it, show it, then ask ${under.id} again (${name} reword ${under.id} "...", --show what changed) or go on if it answered too. A question: answer it (${name} say "..."); ${under.id} stays open. A change of direction: take it as one (note it, the objectives), then reword or drop ${under.id}.`,
      ].join('\n');
    }
    case 'model':
      if (!entry.model) return `The person asks which models you offer, to choose among them on your line. Say them as your program lists them, never guessed: ${name} model "${entry.was || '<the model you run on>'}" --offers "<a model>|<another>". If your program does not list them for you, say so (${name} say "..."), with how they switch your model in your program themselves.`;
      return `The person asks you to run on ${entry.listed && entry.listed !== entry.model ? `${entry.listed} (${entry.model})` : entry.model}${entry.was ? ` (you said you run on ${entry.was})` : ''}, one of the models ${entry.listed ? 'your program lists on this computer' : 'you said you offer'}. If you can switch your own model, switch, then say it: ${name} model "${entry.model}". If you cannot, say so (${name} say "..."), with how they switch it in your program themselves, and ${name} model "<the one you run on>" to answer the ask.`;
    case 'approved':
      return `The person approved version ${entry.version} of the spec${entry.prototype ? ` and version ${entry.prototype} of the prototype` : ''}. The build is made with Mythwright, and the interview goes on at the agent fleet.${state.plan ? '' : ` First write the plan to the project's board (${name} plan write < plan.toml; ${name} help plan).`} Next: propose the team that builds it (${name} programs, then ${name} team propose < team.toml), draw it (${name} team diagram --out team.svg), and ask about it one question at a time with --show team.svg; then the plan, the workspace's setup and the start, each its objective.`;
    case 'plan':
      return `The person changed the plan on the board: ${entry.change}.\nRun ${name} plan to see it as it is now; take it into account in what you plan next.`;
    case 'team':
      return `The person changed the team: ${entry.change}.\nRun ${name} team to see it; propose again only if they ask you to.`;
    case 'setup':
      return `The person changed what Mythwright sets up: ${entry.change}.\nRun ${name} setup to see it; propose again only if they ask you to.`;
    case 'forgotten':
      return `The person forgot the draft project ${entry.project}: it is in Mythwright's Trash, and the plan with it. Write the plan again only if they ask you to.`;
    case 'building':
      return `The person started the build: the team is in Mythwright, and ${entry.cards.length === 1 ? '1 card' : `${entry.cards.length} cards`} went to Ready, each taken in its turn${entry.waits?.length ? `; it waits for the person at ${entry.waits.join(', then ')}` : ''}. Your part is done: thank them in one line (${name} say "..."), answer what they ask, and end when they are done with you.`;
    case 'went-on':
      return `The person went on from ${entry.gate.startsWith('milestone:') ? `the end of ${entry.name}` : `the checkpoint ${entry.name}`}: what it held back is being built.`;
    case 'changes': {
      const parts = aboutParts(entry);
      const what = partsSaid(parts, { spec: entry.version, prototype: state.prototype?.version ?? null });
      const again = parts.map((one) => ({ spec: `${name} spec write < spec.md`, prototype: `${name} prototype write <file.html>`, plan: `${name} plan write < plan.toml` })[one]).join(' and ');
      const several = (entry.items?.length ?? 0) > 1;
      return `The person asks for changes to ${what}:\n${quoted(entry.text)}${attachedOf(entry.files)}\n${several ? `Do all ${entry.items!.length} of them. ` : ''}Ask if anything is unclear, then write it again with ${again}.`;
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
  if (state.open && entries.some((one) => one.kind === 'message' && one.during === state.open?.id)) return `Question ${state.open.id} is still open: judge what they wrote under it first (${name} take ${state.open.id}, or reword it, or say).`;
  if (state.open) return `Question ${state.open.id} is still open; ${name} wait for its answer.`;
  return '';
}

export interface Seen {
  agent: { name: string; joined: string } | null;
  session: { id: string; entries: Entry[]; state: Folded };
  unread: number;
  /** Where the interview is held in a Mythwright channel (decision 0030), or none. */
  channel?: { project: string; channel: string } | null;
}

/** Where the session stands, as `session` prints it. */
export function standing(seen: Seen, name: string): string {
  const { state, id, entries } = seen.session;
  const lines: string[] = [];
  const phase = { interview: 'interviewing', spec: `spec version ${state.spec?.version} waiting for the person`, changes: 'the person asked for changes to the spec', approved: `spec version ${state.approved} approved${state.project ? `, built in Mythwright project ${state.project}` : ''}${state.plan ? `, plan written (${state.plan.change})` : ', no plan yet'}` }[state.phase];
  const steps = state.steps;
  lines.push(`Session ${id}: ${steps.length ? `objective ${stepName(state.step, steps)} (${stepIndex(state.step, steps) + 1} of ${steps.length})` : 'no objectives yet'}, ${phase}.`);
  if (seen.agent) lines.push(`Connected as ${seen.agent.name}.`);
  if (seen.channel) lines.push(`Held in the Mythwright channel ${seen.channel.channel} of project ${seen.channel.project}: ask and say things there, as yourself (mw read ${seen.channel.channel}; mw post ${seen.channel.channel} "<words>"), as the instructions' *When the interview is held in a channel* says.`);
  lines.push(
    steps.length
      ? `Objectives: ${steps.map((one) => (one.id === state.step ? `[${one.id}]` : one.id)).join(' → ')}  (${name} objectives says what to learn or do at each)`
      : `Objectives: none yet. Right after the person's first answer, propose a few with ${name} objectives set.`,
  );
  const profiled = entries.find((one) => one.kind === 'brief' && one.profile);
  if (profiled?.kind === 'brief' && profiled.profile) lines.push(profileSaid(profiled.profile).replace('\n', ' '));
  if (state.brief) lines.push(`The person began: "${state.brief.length > 200 ? `${state.brief.slice(0, 197)}…` : state.brief}" (the purpose question is answered; do not ask it again).`);
  const answered = state.questions.filter((one) => one.answer).length;
  lines.push(`Questions: ${state.questions.length} asked, ${answered} answered.`);
  if (state.spec) lines.push(`Spec: version ${state.spec.version}. Prototype: ${state.prototype ? `version ${state.prototype.version}` : `none yet (${name} prototype write <file.html>)`}.`);
  if (state.open) lines.push(`Open question ${state.open.id}: ${state.open.question}${state.open.options.length ? ` (${state.open.options.join(' | ')})` : ''}`);
  if (state.open?.words) lines.push(`  Written under it, with no choice pressed, to judge (${name} take ${state.open.id} where it answers it):\n${quoted(state.open.words.text)}`);
  if (state.queue.length) lines.push(`Asked again, waiting their turn: ${state.queue.join(', ')}.`);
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
  if (state.phase === 'approved' && !state.plan) return `Next: the spec is approved; write the build plan to the Mythwright board (${name} plan write < plan.toml; ${name} help plan), then ${name} wait.`;
  if (state.phase === 'approved' && state.building) return `Next: nothing. The build has started in Mythwright project ${state.project}; answer what the person asks.`;
  if (state.phase === 'approved' && !state.setup) return `Next: the plan is on the board (${name} plan), and you and the person are its team already (${name} team): you plan, build and review. Propose others only where more of the plan can go at once, or another program should review (${name} programs, then ${name} team propose < team.toml). Then propose what Mythwright sets up for the application (${name} offers, then ${name} setup propose < setup.toml), then ${name} wait.`;
  if (state.phase === 'approved') return `Next: ${name} wait for the person to change the plan or the team, comment on a card, or start the build.`;
  if (unread) return `Next: ${name} wait.`;
  if (state.open) return `Next: ${name} wait for the answer to ${state.open.id}.`;
  if (state.phase === 'spec' && !state.prototype) return `Next: ${name} prototype write <file.html>, a prototype in which each must-have works, then ${name} wait.`;
  if (state.phase === 'spec' && !state.plan) return `Next: draft the build plan on the Mythwright board (${name} plan write < plan.toml; ${name} help plan), for the person to review beside the spec, then ${name} wait.`;
  if (state.phase === 'spec') return `Next: ${name} wait for the person to approve the spec, the prototype and the plan, or say what should change.`;
  if (state.phase === 'changes') return `Next: make the changes the person asked for, write again what they were about, and ${name} wait.`;
  if (!state.steps.length && state.brief) return `Next: ${name} note what they want to build, then propose a few objectives fitted to it (${name} objectives set < lines), and begin.`;
  if (!state.questions.length && state.brief) return `Next: ask about the first objective that is not yet settled.`;
  if (!state.questions.length) return `Next: ${name} wait until the person writes what they want to build on the panel's front screen.`;
  return `Next: ${name} ask the next question, ${name} step to move on, or ${name} spec write < spec.md when the idea is sharp.`;
}

/** The spec's Extensions section for the extensions chosen, as `extensions` prints it. */
export function extensionsSection(state: Folded): string {
  const lines = ['## Extensions', ''];
  if (!state.extensions.length) lines.push('None for now.');
  for (const one of state.extensions)
    lines.push(`- **${one.name}**: ${one.does || 'what it does in the app is to be said'}. The person supplies ${one.supply || 'what connecting it needs'}, never kept in the repository; it is off until they connect it.`);
  return lines.join('\n');
}

/** The session's objectives, as `objectives` prints them. */
export function stepsTable(state: Folded): string {
  if (!state.steps.length) return 'No objectives yet. Propose a few, fitted to what the person asked for: objectives set < lines ("name | what to learn or do").';
  const at = stepIndex(state.step, state.steps);
  const width = Math.max(...state.steps.map((one) => one.name.length));
  const lines = state.steps.map((one, index) => {
    const where = index === at && state.phase !== 'approved' ? 'current' : state.phase === 'approved' || (state.done ?? []).includes(one.id) ? 'done   ' : 'to do  ';
    return `${String(index + 1).padStart(2)}. ${one.name.padEnd(width)}  ${where}  ${one.learn || '(nothing said; find out what matters here)'}  [${one.id}]`;
  });
  return `The interview's objectives, in order (the person may change them; wait tells you when):\n${lines.join('\n')}`;
}

/** Every file the person attached in a session, as `files` prints them. */
export function filesTable(entries: readonly Entry[]): string {
  const files = filesOf(entries);
  if (!files.length) return 'The person has attached nothing yet.';
  return `What the person attached (read each from disk; you run as them):\n${files.map((one) => `  ${one.id}  ${one.name}  ${size(one.size)}  ${one.type}  with ${one.with}\n      ${one.path}`).join('\n')}`;
}

/** The plan as the board holds it, as `plan` prints it: the cards by column, what each waits on, what can start. */
export function planTable(board: Board, name: string): string {
  if (!board.cards.length) return `The board of Mythwright project ${board.project} has no cards yet: write the plan (${name} plan write < plan.toml).`;
  const ready = new Set(readyNow(board));
  const chain = criticalPath(board.cards);
  const title = (id: string) => board.cards.find((one) => one.id === id)?.title ?? id;
  const lines = [`The plan: Mythwright project ${board.project}'s board, ${board.cards.length} cards.`];
  for (const column of board.columns) {
    const cards = board.cards.filter((one) => one.status === column);
    if (!cards.length) continue;
    lines.push('', `${column} (${cards.length}):`);
    for (const card of cards) {
      const marks = [card.kind || 'card', card.priority, ...(card.labels.length ? [card.labels.join(',')] : []), ...(card.milestone ? [`milestone ${card.milestone}`] : [])].join(', ');
      lines.push(`  ${card.id}  ${card.title}  (${marks})${ready.has(card.id) && column !== doneColumn(board) ? '  can start now' : ''}`);
      if (card.after.length) lines.push(`      waits on ${card.after.map((one) => `${one} "${title(one)}"`).join(', ')}`);
    }
  }
  lines.push('', `The longest chain (${chain.length}): ${chain.map(title).join(' → ')}.`);
  return lines.join('\n');
}

/** The programs an agent may run on, as `programs` prints them. */
export function programsTable(programs: readonly Program[], external: readonly { name: string }[]): string {
  const lines = ['The programs Mythwright can run agents on (a team member\'s program is one of these names):'];
  for (const one of programs) lines.push(`  ${one.name.padEnd(14)} ${one.title}${one.available ? '' : '  (not installed in Mythwright, or its program is not on this machine: an agent on it cannot start)'}`);
  lines.push(external.length ? `Agents the person brought, enrolled in the project: ${external.map((one) => one.name).join(', ')}.` : 'No agent the person brought is enrolled yet: one they bring is a member with brought = true, invited when the build starts.');
  return lines.join('\n');
}

/** The team as it stands, as `team` prints it. */
export function teamTable(state: Folded, board: Board | null): string {
  const team = teamOf(state.team);
  const lines = [state.building ? `The team (the build started; it is in Mythwright project ${state.project} now):` : 'The team (the person may change it; the build starts when they say):'];
  for (const one of team.members)
    lines.push(`  ${(one.interviewer ? 'you' : one.name).padEnd(12)} ${[one.does === 'discuss' && one.interviewer ? 'no part in the build' : one.does, ...one.also].join('+').padEnd(8)} ${one.proposed ? '(proposed: the person has not kept it yet) ' : ''}${one.interviewer && !one.program ? 'as you said you are' : one.brought ? 'brought by the person' : `${one.program}${one.model ? ` ${one.model}` : ''} x${one.count}, may ${one.may}`}${one.workstreams.length ? `, takes ${one.workstreams.join(', ')}` : ''}`);
  lines.push(`  approved by: ${{ milestone: 'the agents that review, and the person at each milestone', card: 'the person, each card', another: 'the agents that only review, and the person at each milestone' }[team.approves]}`);
  const worth = warnings(asRows(team), board, null);
  if (worth.length) lines.push('Worth saying:', ...worth.map((one) => `  ${one}`));
  return lines.join('\n');
}

/** What Mythwright sets up for the application, as `setup` prints it. */
export function setupTable(state: Folded, name: string): string {
  if (!state.setup) return `Nothing proposed yet: ${name} offers, then ${name} setup propose < setup.toml (${name} help setup).`;
  if (!state.setup.length) return 'Nothing is to be set up.';
  return [
    state.building ? 'What Mythwright set up as the build started:' : 'What Mythwright sets up when the person starts the build (they keep or leave each):',
    ...state.setup.map((one) => `  [${state.setUp.includes(one.name) ? 'set up' : one.keep ? 'kept' : 'left'}] ${one.name} (${one.kind}): ${one.gives || 'no line said'}\n      mw ${line(one.run)}`),
  ].join('\n');
}

/** A message to the person longer than this is drawn as two lines with "more"; the command line says so. */
export const LONG_REMARK = 200;

/**
 * What the command line warns of in a message to the person (`say`, `note`): one that is long, or one that names
 * what is behind the panel (its kit, templates, commands, files), which the person never sees. A warning, not a refusal.
 */
export function remarkWarnings(text: string, name: string): string[] {
  const said: string[] = [];
  if (text.length > LONG_REMARK) said.push(`That is ${text.length} characters; the panel shows two lines of it with "more". Keep it to one or two short sentences, and put what matters in the spec as a fact.`);
  const internal = [
    [/moon ?glass/i, 'moon glass'],
    [/\btemplates?\b/i, 'template'],
    [new RegExp(`\\b${name}\\b`, 'i'), name],
    [/\b[\w-]+\.(html|toml|md|json)\b/i, 'a file name'],
  ] as const;
  const named = internal.filter(([pattern]) => pattern.test(text)).map(([, word]) => word);
  if (named.length) said.push(`It names ${named.join(', ')}: the person never sees what is behind the panel. To them it is "the prototype", "the spec", "the plan".`);
  return said;
}

/** What the agent is told of a prototype it wrote that would trip the person up: a warning, not a refusal. */
export function prototypeWarnings(html: string): string[] {
  const said: string[] = [];
  const fetched = [...new Set(html.match(/(?:src|href|action)\s*=\s*["']?(?:https?:)?\/\/[^"'\s>]+|url\(\s*["']?(?:https?:)?\/\/[^)"']+|@import\s+["']?(?:https?:)?\/\/[^"';]+/gi) ?? [])];
  if (fetched.length) said.push(`It names addresses on the network, which the sandbox blocks: ${fetched.slice(0, 5).join(', ')}${fetched.length > 5 ? ', …' : ''}. Put what it needs inside the file.`);
  // A click anywhere is inside the body: a handler that takes [data-view] for a tab runs on each (argofab-53).
  if (/<body\b[^>]*\sdata-view\b/i.test(html) || /\bbody\.dataset\.view\s*=(?!=)/.test(html)) said.push('Its body is marked data-view, and every click is inside the body: a handler that takes [data-view] for a tab runs on each one, and closes an open dropdown. Say the view in its head instead, <meta name="view" content="…">, its content set as the view changes, and write it again.');
  return said;
}
