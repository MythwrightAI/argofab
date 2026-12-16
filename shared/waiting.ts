// What the stage says while the agent works on what the person sent (argofab-76): what was heard, what it is at, how long
// that has been and usually is, and what is known so far. Plain values and pure functions; server/progress.ts keeps what
// the agent does and says it is doing, ui/waiting.tsx draws it. Nothing here is guessed: what the agent last did is what
// came to the panel's door, and how long it usually takes is this session's own waits.

import type { Entry, Folded } from './said.ts';

/** A line of the agent's to-do list, in the shape Mythwright says one (`agent.planned`), so that its own replaces this. */
export interface Task {
  words: string;
  state: 'pending' | 'doing' | 'done';
}

/** What the agent did last since it took what the person sent: which, how many of them in a row, and when. */
export interface Did {
  what: string;
  count: number;
  at: string;
}

export class TasksRefused extends Error {}

const STATES: Record<string, Task['state']> = { waiting: 'pending', pending: 'pending', doing: 'doing', done: 'done' };
export const MOST_TASKS = 12;

/** A list as the command takes it, a line a task: "done | Read your answer". */
export function tasksIn(text: string): Task[] {
  return tasksOf(
    text
      .split('\n')
      .map((one) => one.trim())
      .filter(Boolean)
      .map((line) => {
        const at = line.indexOf('|');
        return { state: line.slice(0, Math.max(0, at)).trim().toLowerCase(), words: line.slice(at + 1).trim() };
      }),
  );
}

/** A list held to its shape: short lines, each waiting, doing or done. */
export function tasksOf(rows: unknown): Task[] {
  if (!Array.isArray(rows)) throw new TasksRefused('A list is its lines, each "waiting | …", "doing | …" or "done | …".');
  if (rows.length > MOST_TASKS) throw new TasksRefused(`That is ${rows.length} lines; keep it to ${MOST_TASKS}, what the person would want to follow.`);
  return rows.map((row) => {
    const { words, state } = (row ?? {}) as { words?: unknown; state?: unknown };
    const said = String(words ?? '').replace(/\s+/g, ' ').trim();
    const stands = STATES[String(state ?? '').toLowerCase()];
    if (!said || !stands) throw new TasksRefused(`"${said || String(state ?? '')}" is not a line of it: say "waiting | …", "doing | …" or "done | …", in plain words.`);
    if (said.length > 100) throw new TasksRefused(`"${said.slice(0, 40)}…" is ${said.length} characters long; keep a line under 100.`);
    return { words: said, state: stands };
  });
}

/** The list as moon glass's Doing draws it (argofab-73): each line by its words, the one being done since the list changed. */
export const stepsOf = (tasks: readonly Task[], tasksAt: string | null) => tasks.map((one, at) => ({ id: `${at} ${one.words}`, text: one.words, state: one.state === 'pending' ? ('waiting' as const) : one.state, since: one.state === 'doing' && tasksAt ? Date.parse(tasksAt) : null }));

/** The line at hand and how far along it is ("2 of 4"); none where nothing is being done. */
export function atHand(tasks: readonly Task[]): { words: string; nth: number; of: number } | null {
  const at = tasks.findIndex((one) => one.state === 'doing');
  return at < 0 ? null : { words: tasks[at]!.words, nth: at + 1, of: tasks.length };
}

const DID: Record<string, (count: number) => string> = {
  read: () => 'Read what you sent',
  note: () => 'Noted what it understood',
  say: () => 'Wrote to you',
  objectives: () => 'Went over the objectives',
  step: () => 'Went on to the next objective',
  title: () => 'Named the project',
  visual: (count) => (count === 1 ? 'Drew a picture for the next question' : `Drew ${count} pictures for the next question`),
  'spec-draft': (count) => (count === 1 ? 'Wrote a part of the spec' : `Wrote ${count} parts of the spec`),
  spec: () => 'Wrote the spec',
  figure: (count) => (count === 1 ? 'Drew a figure of the spec' : `Drew ${count} figures of the spec`),
  prototype: () => 'Made the prototype',
  simulation: () => 'Made the simulation of the prototype',
  extensions: () => 'Recorded what it connects to',
  plan: () => 'Wrote the plan',
  team: () => 'Proposed the team',
  setup: () => 'Proposed the setup',
  session: () => 'Looked over the interview so far',
  files: () => 'Looked at what you attached',
  reply: () => 'Answered a comment',
};
/** What the agent did, in words; null for what says nothing to a person. */
export const didSaid = (did: Pick<Did, 'what' | 'count'>): string | null => DID[did.what]?.(did.count) ?? null;
export const tells = (what: string) => what in DID;

const SENT = new Set(['answer', 'brief', 'rebrief', 'changes', 'revise', 'message']);
const CAME = new Set(['ask', 'reask', 'spec']);

/** How long each wait of this session was, in milliseconds: from what the person sent last to the next question or spec. */
export function waits(entries: readonly Pick<Entry, 'kind' | 'at' | 'seq'>[]): number[] {
  const all: number[] = [];
  let since: string | null = null;
  for (const one of entries) {
    if (SENT.has(one.kind)) since ??= one.at;
    else if (CAME.has(one.kind) && since) {
      const ms = Date.parse(one.at) - Date.parse(since);
      if (ms >= 0) all.push(ms);
      since = null;
    }
  }
  return all;
}

/** What is usual here: the middle of the waits so far; null before there are three, when nothing is. */
export function usual(all: readonly number[]): number | null {
  if (all.length < 3) return null;
  const sorted = [...all].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

/** A while as it is said beside a clock that runs: "38 s", "2 min 10 s". */
export function clockSaid(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 && s < 600 ? ` ${s % 60} s` : ''}`;
}

/** A while as it is said of what is usual: "a few seconds", "about 20 seconds", "about a minute", "about 4 minutes". */
export function aboutSaid(ms: number): string {
  if (ms < 10_000) return 'a few seconds';
  if (ms < 50_000) return `about ${Math.round(ms / 10_000) * 10} seconds`;
  const minutes = Math.round(ms / 60_000);
  return minutes <= 1 ? 'about a minute' : `about ${minutes} minutes`;
}

/** Whether a wait is well past what is usual, or past three minutes where nothing is known of the usual. */
export const isLong = (ms: number, usually: number | null): boolean => ms > Math.max(90_000, usually === null ? 180_000 : usually * 2.5);

/** Something settled: the objective it was under, in a few words, and the slide it is on. */
export interface Settled {
  seq: number;
  step: string;
  words: string;
  slide: string | null;
}

/** What has been settled so far, the newest first: what the agent noted, and what the person answered where no note of it
 *  came after, before the next answer: the two say one thing, and the note says what it came to. */
export function settledIn(state: Pick<Folded, 'questions' | 'notes' | 'steps'>): Settled[] {
  const named = (id: string) => state.steps.find((one) => one.id === id)?.name ?? '';
  const given = state.questions.flatMap((one) => (one.answer ? [one.answer.seq] : []));
  const noted = (seq: number, step: string) => state.notes.some((one) => one.step === step && one.seq > seq && !given.some((other) => other > seq && other < one.seq));
  const answers = state.questions.flatMap((one) => (one.answer && !one.answer.skipped && !noted(one.answer.seq, one.step) ? [{ seq: one.answer.seq, step: named(one.step), words: [one.answer.chosen.join(', '), one.answer.text].filter(Boolean).join('; '), slide: `q-${one.id}` }] : []));
  const notes = state.notes.map((one) => ({ seq: one.seq, step: named(one.step), words: one.text, slide: state.steps.some((step) => step.id === one.step) ? one.step : null }));
  return [...answers, ...notes].map((one) => ({ ...one, words: one.words.replace(/\s+/g, ' ').trim() })).filter((one) => one.words).sort((a, b) => b.seq - a.seq);
}
