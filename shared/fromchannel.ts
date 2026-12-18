// The interview as its channel says it (decision 0030): what was said in the project's Mythwright channel, read as the
// entries a session folds (`shared/session.ts`), so the panel draws the channel as it draws an interview. Pure, and
// tested alone.
//
// - The person's first message is what they want to build (the brief); their later ones are messages to the agent.
// - The agent's message with a `decide` block is a question: the paragraph above the block is the question, what
//   follows it the line of why, the block's choices its options (`many: yes` where several may be chosen), its `name:`
//   its id (q1, q2, …), a `group: <heading>` line the heading of the choices after it. How it reads the block Mythwright
//   says beside the message (`decided`), and that is what is drawn; how many choices it takes is its own setting
//   (`decide.most`), and one past it, it refuses to have answered, in its own words (argofab-14). A `choices` block of
//   the same shape, answered by a reply in its thread ("Chose: A | B", then the person's own words), is still read, as a
//   channel from before says it.
// - Each answer kept beside a question (its history) is the person's answer, the later ones changes of it.
// - Anything else the agent says is a remark.

import { type ChoiceGroup, groupedOf, groupsNamed } from './choices.ts';
import type { Attached, Entry, Said } from './session.ts';

/** A question as Mythwright keeps its answers beside a message (`decided`). */
export interface Decided {
  block: string;
  question?: string;
  choices?: string[];
  /** Its choices under headings, where it has any; those of no name stand in no group. */
  groups?: ChoiceGroup[];
  many?: boolean;
  history?: { nth?: number; choice?: string | null; chosen?: string[] | null; comment?: string | null; by?: string; who?: string; at?: number | string }[];
}

/** A message as Mythwright's channel says it. */
export interface ChannelMessage {
  id: string;
  author: string;
  author_name?: string;
  body: string;
  thread?: string | null;
  reply_to?: string | null;
  created: number | string;
  decided?: Decided[];
  /** Each emoji put on it, with who put it there; left out where there is none. */
  reactions?: { emoji: string; by: { actor: string; name?: string }[] }[];
}

/** An entry read from the channel, with when it was said and the message it was said in: a question also says the
 *  block Mythwright knows it by and how it is answered, an answer kept beside it which answer of it it was (`nth`). */
export type FromChannel = Said & { at: string; message: string; block?: string; by?: 'decide' | 'reply'; nth?: number };

/** What the panel says, as the comment of an answer, for a question the person skipped. */
export const SKIPPED = '(skipped)';

/** When, as an ISO time: Mythwright says milliseconds (or seconds, from an older one). */
export function whenOf(at: number | string | undefined): string {
  if (typeof at === 'string') return Number.isNaN(Date.parse(at)) ? new Date(Number(at) || 0).toISOString() : new Date(at).toISOString();
  const ms = (at ?? 0) < 1e12 ? (at ?? 0) * 1000 : (at ?? 0);
  return new Date(ms).toISOString();
}

/** A question asked in a message: its words, choices, whether several, its name, and the line after it. */
export interface Asked {
  question: string;
  options: string[];
  groups: ChoiceGroup[];
  multi: boolean;
  name: string;
  why: string;
  /** Answered by a decide or by a reply in its thread (a `choices` block). */
  by: 'decide' | 'reply';
}

/** The question a message asks, where it asks one. */
export function askedIn(body: string): Asked | null {
  const found = body.match(/^([\s\S]*?)```(decide|choices)[ \t]*\n([\s\S]*?)\n```[ \t]*(?:\n([\s\S]*))?$/);
  if (!found) return null;
  const before = (found[1] ?? '').trim();
  const question = before.split(/\n\s*\n/).filter((one) => one.trim()).at(-1)?.trim().replace(/^#+\s*/, '') ?? '';
  let name = '';
  let multi = false;
  const choices: string[] = [];
  for (const line of (found[3] ?? '').split('\n')) {
    const key = line.match(/^\s*(name|asks|who|many):\s*(.*)$/);
    if (key) {
      if (key[1] === 'name') name = key[2]!.trim();
      if (key[1] === 'many') multi = /^(yes|true)$/i.test(key[2]!.trim());
      continue;
    }
    // A heading is its whole line; choices are split by |.
    for (const one of /^\s*group\s*:/.test(line) ? [line] : line.split('|')) if (one.trim()) choices.push(one.trim());
  }
  return { question, ...groupedOf(choices), multi, name, why: (found[4] ?? '').trim(), by: found[2] === 'decide' ? 'decide' : 'reply' };
}

/** What a reply in a question's thread chose and said: "Chose: A | B" on its first line, the person's words after. */
export function chosenIn(body: string, options: readonly string[]): { chosen: string[]; text: string } {
  const lines = body.split('\n');
  const head = lines[0]?.match(/^Chose:\s*(.*)$/i);
  if (!head) return { chosen: [], text: body.trim() };
  const chosen = head[1]!.split('|').map((one) => one.trim()).filter((one) => options.includes(one));
  return { chosen, text: lines.slice(1).join('\n').trim() };
}

/** The entries the channel says, in the order they were said; `person` is the person, as Mythwright's actor. */
export function entriesFromChannel(messages: readonly ChannelMessage[], person: string): FromChannel[] {
  const said: FromChannel[] = [];
  const ordered = [...messages].sort((a, b) => Date.parse(whenOf(a.created)) - Date.parse(whenOf(b.created)) || a.id.localeCompare(b.id));
  const questions = new Map<string, { id: string; asked: Asked }>();
  const seen = new Set<string>();
  let says = 0;
  let begun = false;
  for (const message of ordered) {
    const at = whenOf(message.created);
    const mine = message.author === person;
    const agent = message.author.startsWith('agent:');
    const inThread = message.thread ?? message.reply_to ?? null;
    if (mine && inThread && questions.has(inThread)) {
      const { id, asked } = questions.get(inThread)!;
      // Beside an answer kept by a decide: what went with it (its files), said with the answer.
      if (asked.by === 'decide') continue;
      const answered = chosenIn(message.body, asked.options);
      const skipped = answered.text === SKIPPED && !answered.chosen.length;
      const text = answered.text === SKIPPED ? '' : answered.text;
      const before = said.findLast((one) => (one.kind === 'answer' || one.kind === 'revise') && one.question === id);
      const was = before && (before.kind === 'answer' || before.kind === 'revise') ? { chosen: before.chosen, text: before.text, skipped: before.kind === 'answer' && before.skipped } : null;
      said.push(was ? { kind: 'revise', from: 'person', question: id, chosen: answered.chosen, text, was, at, message: message.id } : { kind: 'answer', from: 'person', question: id, chosen: answered.chosen, text, skipped, at, message: message.id });
      continue;
    }
    if (mine) {
      said.push(begun ? { kind: 'message', from: 'person', text: message.body, at, message: message.id } : { kind: 'brief', from: 'person', text: message.body, at, message: message.id });
      begun = true;
      continue;
    }
    if (!agent) continue;
    const asked = askedIn(message.body);
    if (asked) {
      // As Mythwright read its block, where it says: what it takes as an answer is what is drawn.
      const read = asked.by === 'decide' ? message.decided?.[0] : undefined;
      if (read?.choices?.length) Object.assign(asked, { options: read.choices, groups: groupsNamed(read.groups ?? []), multi: read.many ?? asked.multi });
      const groups = asked.groups.length ? { groups: asked.groups } : {};
      const named = /^q\d+$/.test(asked.name) ? asked.name : '';
      const again = named && seen.has(named);
      let free = seen.size + 1;
      while (seen.has(`q${free}`)) free += 1;
      const id = named || `q${free}`;
      const block = message.decided?.[0]?.block ?? asked.name;
      questions.set(message.id, { id, asked });
      if (again) {
        // The same question asked again in a new message: its words changed, or (answered) asked once more.
        const answered = said.some((one) => (one.kind === 'answer' || one.kind === 'revise') && one.question === id);
        said.push(answered ? { kind: 'reask', from: 'agent', question: id, why: asked.why, text: asked.question, options: asked.options, ...groups, multi: asked.multi, was: { chosen: [], text: '', skipped: false }, at, message: message.id, block, by: asked.by } : { kind: 'reword', from: 'agent', question: id, text: asked.question, options: asked.options, ...groups, multi: asked.multi, why: asked.why, at, message: message.id, block, by: asked.by });
      } else said.push({ kind: 'ask', from: 'agent', id, question: asked.question, options: asked.options, ...groups, why: asked.why, multi: asked.multi, at, message: message.id, block, by: asked.by });
      seen.add(id);
      // Its answers, kept beside it: the first the answer, each after a change of it.
      const history = (message.decided ?? []).flatMap((one) => one.history ?? []).filter((one) => one.by === person);
      let was: { chosen: string[]; text: string; skipped: boolean } | null = null;
      for (const one of history) {
        const chosen = one.chosen ?? (one.choice ? String(one.choice).split(' | ') : []);
        const text = one.comment === SKIPPED ? '' : (one.comment ?? '');
        const skipped = one.comment === SKIPPED && !chosen.length;
        const nth = one.nth ?? 0;
        said.push(was ? { kind: 'revise', from: 'person', question: id, chosen, text, was, at: whenOf(one.at), message: message.id, nth } : { kind: 'answer', from: 'person', question: id, chosen, text, skipped, at: whenOf(one.at), message: message.id, nth });
        was = { chosen, text, skipped };
      }
      continue;
    }
    says += 1;
    said.push({ kind: 'say', from: 'agent', text: message.body, id: `m${says}`, at, message: message.id });
  }
  return said.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** The fewest choices a `decide` block offers; a question of fewer is open. */
const DECIDE_FEWEST = 2;

/**
 * A question as the agent posts it in the channel: the question, the line of why, and its choices as a `decide` block,
 * those in no group first and the rest under their headings. Fewer than two (an open question) is a `choices` block,
 * answered in its thread. How many it may offer is Mythwright's to say.
 */
export function questionBody(question: string, options: readonly string[], ask: { name: string; groups?: readonly ChoiceGroup[]; multi?: boolean; why?: string }): string {
  const fence = options.length >= DECIDE_FEWEST ? 'decide' : 'choices';
  const groups = ask.groups ?? [];
  const alone = options.filter((one) => !groups.some((group) => group.choices.includes(one)));
  const choices = [...(alone.length || !groups.length ? [alone.join(' | ')] : []), ...groups.flatMap((one) => [`group: ${one.name}`, one.choices.join(' | ')])];
  const block = [`\`\`\`${fence}`, ...choices, `name: ${ask.name}`, ...(ask.multi ? ['many: yes'] : []), '```'].join('\n');
  return [question, '', block, ...(ask.why ? ['', ask.why] : [])].join('\n');
}

/**
 * The session's own entries and what the channel said, as one: in the order each was said (its own first where two
 * were said in the same moment), numbered again from one, each of its own keeping its number as `own`, and the files
 * the person attached kept with what they went with (by its message, or `<message>#<nth>` for an answer kept beside a
 * question).
 */
export function merged(own: readonly Entry[], heard: readonly FromChannel[], files: Readonly<Record<string, Attached[]>> = {}): Entry[] {
  const both: { at: number; side: 0 | 1; order: number; entry: Said & { at: string } & Record<string, unknown> }[] = [
    ...own.map((entry, order) => ({ at: Date.parse(entry.at), side: 0 as const, order, entry: { ...entry, own: entry.seq } })),
    ...heard.map((entry, order) => {
      const with_ = files[entry.nth ? `${entry.message}#${entry.nth}` : entry.message];
      return { at: Date.parse(entry.at), side: 1 as const, order, entry: { ...entry, ...(with_?.length && 'from' in entry && entry.from === 'person' ? { files: with_ } : {}) } };
    }),
  ];
  both.sort((a, b) => a.at - b.at || a.side - b.side || a.order - b.order);
  return both.map((one, at) => ({ ...one.entry, seq: at + 1 }) as Entry);
}
