// An interview session as plain values: what is said in it (entries, kept in order in its transcript) and what it
// comes to (`fold`), with the checks each new entry is held to. Pure, so the store, the server, the command line and
// the panel share it, and its cases are tested with no files and no server.

import { besidePicture, choicesKept, MOST_CHOICES } from './choices.ts';
import { choicesOfServices, servicesOf } from './services.ts';
import { deadOf, triesOf } from './tries.ts';
import { changesText, MOST_CHANGES, PARTS } from './changes.ts';
import { apart } from './several.ts';
import type { Step } from './steps.ts';
import { DEFAULT_STEPS, FIXED_STEPS, isFixed, newStepId, stepName, stepOf, stepsChange, withFixed } from './steps.ts';
import { checkTeam, proposed, teamChange, TeamRefused, settled, teamOf } from './team.ts';
import { checkSetup, setupChange, SetupRefused } from './setup.ts';
import type { Layout } from './layout.ts';
import { layoutChange, readLayout } from './layout.ts';
import { paletteAsked, themeAsked } from './palette.ts';
import { checkedProfile, saysAnything } from './profile.ts';
import type { About, Attached, Entry, Extension, Folded, Question, Quoted, Said, Spot } from './said.ts';
import { readTour } from '../../moonglass/src/core/tour.ts';

export type * from './said.ts';

/** What a person's changes may be about. */
export const ABOUTS: readonly About[] = ['spec', 'prototype', 'both'];

/** The next question asked again, in the order the questions were first asked, taken from the queue; none if none. */
function nextAsked(state: Folded): Question | null {
  const next = state.questions.filter((one) => state.queue.includes(one.id)).sort((a, b) => a.asked - b.asked)[0];
  state.queue = state.queue.filter((one) => one !== next?.id);
  return next ?? null;
}

/** What a session's entries come to. */
export function fold(entries: readonly Entry[]): Folded {
  const state: Folded = { steps: [...DEFAULT_STEPS], step: DEFAULT_STEPS[0]!.id, done: [], aliases: {}, phase: 'interview', questions: [], open: null, notes: [], spec: null, brief: null, briefBefore: [], queue: [], reopened: [], prototype: null, simulations: {}, tries: {}, pressed: {}, played: [], removedFixed: [], layout: null, palettes: {}, approved: null, approvedPrototype: null, extensions: [], pins: [], project: null, naming: null, plan: null, team: null, setup: null, setUp: [], building: null, passed: [], says: [], unsaid: [], last: 0 };
  // Every name an objective's id has had, so what was done under an id a revision later changed still counts.
  const names = new Map<string, string>(DEFAULT_STEPS.map((one) => [one.id, one.name.toLowerCase()]));
  const left: string[] = [];
  for (const entry of entries) {
    state.last = entry.seq;
    switch (entry.kind) {
      case 'ask': {
        const asked: Question = { id: entry.id, question: entry.question, options: entry.options, groups: entry.groups ?? null, why: entry.why, multi: entry.multi, alone: entry.alone ?? [], step: state.step, asked: entry.seq, answer: null, before: [], reasked: null, show: entry.show ?? null, shows: entry.shows ?? null, services: entry.services ?? null };
        state.questions.push(asked);
        state.open = asked;
        break;
      }
      case 'reword': {
        const asked = state.questions.find((one) => one.id === entry.question);
        if (asked) {
          asked.question = entry.text;
          // Other choices let go of the visuals the old ones had; the question's own stays, unless new ones are said.
          if (entry.options && entry.options.join('|') !== asked.options.join('|')) asked.shows = asked.services = null;
          if (entry.options) asked.groups = entry.groups ?? null;
          if (entry.options) asked.options = [...entry.options, ...(asked.themes ?? []).filter((one) => !entry.options!.includes(one))];
          if (entry.why !== null) asked.why = entry.why;
          if (entry.multi !== undefined) asked.multi = entry.multi;
          asked.alone = (entry.alone ?? asked.alone ?? []).filter((one) => asked.options.includes(one));
          if (entry.show) asked.show = entry.show;
          if (entry.shows) asked.shows = entry.shows;
        }
        break;
      }
      case 'revise': {
        const asked = state.questions.find((one) => one.id === entry.question);
        if (asked?.answer) (asked.before ??= []).push({ ...asked.answer, by: 'person', why: '' });
        if (asked) asked.answer = { chosen: entry.chosen, text: entry.text, skipped: false, seq: entry.seq };
        break;
      }
      case 'reask': {
        const asked = state.questions.find((one) => one.id === entry.question);
        if (!asked) break;
        if (asked.answer) (asked.before ??= []).push({ ...asked.answer, by: 'agent', why: entry.why });
        asked.answer = null;
        asked.reasked = entry.why;
        if (entry.text) asked.question = entry.text;
        if (entry.options && entry.options.join('|') !== asked.options.join('|')) asked.shows = asked.services = null;
        if (entry.options) [asked.options, asked.groups] = [entry.options, entry.groups ?? null];
        if (entry.multi !== undefined) asked.multi = entry.multi;
        if (entry.show) asked.show = entry.show;
        if (entry.shows) asked.shows = entry.shows;
        if (!state.open) state.open = asked;
        else if (state.open.id !== asked.id && !state.queue.includes(asked.id)) state.queue.push(asked.id);
        break;
      }
      case 'drop': {
        const asked = state.questions.find((one) => one.id === entry.question);
        if (asked) {
          asked.dropped = entry.why;
          asked.reasked = null;
        }
        state.queue = state.queue.filter((one) => one !== entry.question);
        if (state.open?.id === entry.question) state.open = nextAsked(state);
        break;
      }
      case 'answer': {
        const asked = state.questions.find((one) => one.id === entry.question);
        if (asked) {
          asked.answer = { chosen: entry.chosen, text: entry.text, skipped: entry.skipped, seq: entry.seq };
          asked.reasked = null;
          asked.words = null;
        }
        if (state.open?.id === entry.question) state.open = nextAsked(state);
        break;
      }
      case 'taken': {
        const asked = state.questions.find((one) => one.id === entry.question);
        if (asked) {
          asked.answer = { chosen: entry.chosen, text: entry.text, skipped: false, seq: entry.seq };
          asked.reasked = null;
          asked.words = null;
        }
        if (state.open?.id === entry.question) state.open = nextAsked(state);
        break;
      }
      case 'message':
        if (entry.during && state.open?.id === entry.during) state.open.words = { text: entry.text, seq: entry.seq };
        break;
      case 'brief':
        state.brief = entry.text;
        break;
      case 'rebrief':
        if (state.brief !== null) state.briefBefore.push({ text: state.brief, seq: entry.seq });
        state.brief = entry.text;
        break;
      case 'say':
        state.says.push({ id: entry.id ?? `m${state.says.length + 1}`, seq: entry.seq, text: entry.text });
        break;
      case 'unsay':
        state.unsaid.push(entry.id);
        break;
      case 'extensions':
        state.extensions = entry.extensions;
        break;
      case 'pin':
        state.pins.push({ id: entry.id, number: state.pins.length + 1, target: entry.target, figure: entry.figure, version: entry.version, x: entry.x, y: entry.y, ...(entry.w && entry.h ? { w: entry.w, h: entry.h } : {}), view: entry.view, spot: entry.spot, ...(entry.inside?.length ? { inside: entry.inside } : {}), ...(entry.quoted ? { quoted: entry.quoted } : {}), resolved: false, thread: [{ who: 'person', text: entry.text, at: entry.at, seq: entry.seq, ...(entry.files ? { files: entry.files } : {}) }] });
        break;
      case 'pin-reply': {
        const pin = state.pins.find((one) => one.id === entry.pin);
        if (pin) {
          pin.thread.push({ who: entry.from, text: entry.text, at: entry.at, seq: entry.seq, ...(entry.files ? { files: entry.files } : {}) });
          pin.resolved = false;
        }
        break;
      }
      case 'pin-resolve': {
        const pin = state.pins.find((one) => one.id === entry.pin);
        if (pin) pin.resolved = entry.resolved;
        break;
      }
      case 'steps':
        // The person taking one of the objectives every interview ends with away: it stays away.
        if (entry.from === 'person' && entry.steps.some((one) => !one.fixed)) state.removedFixed = FIXED_STEPS.filter((one) => !entry.steps.some((kept) => kept.id === one.id)).map((one) => one.id);
        state.steps = entry.steps;
        // An objective taken away while the interview was at it leaves it at the first of those left (none: none).
        // Where the current one's id is gone but its name is still there (an id a revision changed), it stays current.
        if (!state.steps.some((one) => one.id === state.step)) {
          const was = names.get(state.step);
          state.step = state.steps.find((one) => one.name.toLowerCase() === was)?.id ?? state.steps.find((one) => !left.includes(one.id))?.id ?? state.steps[0]?.id ?? '';
        }
        for (const one of entry.steps) names.set(one.id, one.name.toLowerCase());
        break;
      case 'note': {
        const kept = { id: entry.id, step: entry.step, text: entry.text, seq: entry.seq };
        const at = entry.replaces ? state.notes.findIndex((one) => one.id === entry.replaces) : -1;
        if (at >= 0) state.notes[at] = kept;
        else state.notes.push(kept);
        break;
      }
      case 'step':
        // Moving on marks the objective left as done; coming back to one makes it current again.
        if (state.step && state.step !== entry.step && !left.includes(state.step)) left.push(state.step);
        if (left.includes(entry.step)) left.splice(left.indexOf(entry.step), 1);
        state.step = entry.step;
        break;
      case 'spec':
        state.spec = { version: entry.version, text: entry.text, seq: entry.seq, figures: entry.figures ?? [] };
        state.phase = 'spec';
        break;
      case 'prototype':
        state.prototype = { version: entry.version, html: entry.html, seq: entry.seq, ...(entry.template ? { template: entry.template } : {}), ...(entry.options ? { options: entry.options } : {}) };
        // A new prototype answers changes asked of it: the spec and it wait on the person again.
        if (state.spec) state.phase = 'spec';
        break;
      case 'simulation':
        state.simulations[String(entry.version)] = entry.tour;
        break;
      case 'tries':
        state.tries[String(entry.version)] = entry.tries;
        break;
      case 'pressed':
        state.pressed[String(entry.version)] = { pressed: entry.pressed, dead: entry.dead };
        break;
      case 'played':
        state.played.push({ version: entry.version, how: entry.how, step: entry.step, of: entry.of, seq: entry.seq });
        break;
      case 'changes':
        state.phase = 'changes';
        break;
      case 'layout':
        state.layout = { version: entry.version, template: entry.template, layout: entry.layout, change: entry.change, seq: entry.seq };
        break;
      case 'theme': {
        const asked = entry.question ? state.questions.find((one) => one.id === entry.question) : undefined;
        if (asked && !asked.options.includes(entry.name)) {
          asked.themes = [...(asked.themes ?? []), entry.name];
          asked.options = [...asked.options, entry.name];
        }
        break;
      }
      case 'palette':
        state.palettes = { ...state.palettes, [entry.of]: { version: entry.version, colours: entry.colours, seq: entry.seq } };
        break;
      case 'project':
        state.project = entry.project;
        break;
      case 'naming':
        state.naming = { name: entry.name, title: entry.title };
        break;
      case 'title':
        state.title = { text: entry.text, by: entry.from };
        break;
      case 'renamed':
        state.project = entry.project;
        break;
      case 'forgotten':
        state.project = null;
        state.plan = null;
        break;
      case 'plan':
        state.plan = { version: entry.version, seq: entry.seq, from: entry.from, change: entry.change };
        break;
      case 'team':
        state.team = entry.team;
        break;
      case 'setup':
        state.setup = entry.items;
        break;
      case 'set-up':
        state.setUp.push(entry.name);
        break;
      case 'building':
        state.building = { seq: entry.seq, at: entry.at, agents: entry.agents, cards: entry.cards };
        break;
      case 'went-on':
        state.passed.push(entry.gate);
        break;
      case 'approved': {
        state.approved = entry.version;
        state.approvedPrototype = entry.prototype ?? null;
        state.phase = 'approved';
        // The interview moves on to the first of the objectives it ends with: the agent fleet.
        const next = state.steps.find((one) => one.fixed);
        if (next) {
          if (state.step && !left.includes(state.step)) left.push(state.step);
          state.step = next.id;
        }
        break;
      }
      default:
        break;
    }
  }
  // Done: an objective moved on from, or one a question was answered or a note written under, by its id or by any
  // name its id ever had (so a revision that changed ids keeps what was done); never the current one.
  const worked = new Set([...left, ...state.questions.filter((one) => one.answer).map((one) => one.step), ...state.notes.map((one) => one.step)].filter(Boolean));
  const workedNames = new Set([...worked].map((id) => names.get(id)).filter(Boolean));
  // Reopened: an objective with a question asked again and not yet answered; it is not done until that is answered.
  const reopened = new Set(state.questions.filter((one) => one.reasked && !one.answer).map((one) => one.step));
  state.reopened = state.steps.filter((one) => reopened.has(one.id) || [...reopened].some((id) => names.get(id) === one.name.toLowerCase())).map((one) => one.id);
  state.done = state.steps.filter((one) => one.id !== state.step && !state.reopened.includes(one.id) && (worked.has(one.id) || workedNames.has(one.name.toLowerCase()))).map((one) => one.id);
  state.aliases = Object.fromEntries(names);
  return state;
}

/** What may be asked to be added, before the store gives it its number, time and id. */
export type Asked =
  | { kind: 'ask'; question: string; services?: unknown; options?: string[]; groups?: unknown; why?: string; multi?: boolean; alone?: string[]; show?: string; shows?: (string | null)[] }
  | { kind: 'reword'; question: string; text: string; options?: string[]; groups?: unknown; why?: string; multi?: boolean; alone?: string[]; show?: string; shows?: (string | null)[] }
  | { kind: 'answer'; question: string; chosen?: string[]; text?: string; skipped?: boolean; files?: Attached[] }
  | { kind: 'revise'; question: string; chosen?: string[]; text?: string; files?: Attached[] }
  | { kind: 'brief'; text: string; files?: Attached[]; profile?: { name?: unknown; about?: unknown } }
  | { kind: 'rebrief'; text: string; files?: Attached[] }
  | { kind: 'reask'; question: string; why: string; text?: string; options?: string[]; groups?: unknown; show?: string; shows?: (string | null)[] }
  | { kind: 'drop'; question: string; why: string }
  | { kind: 'steps'; steps: { id?: string; name: string; learn?: string; group?: string }[]; by?: 'person' | 'agent'; clear?: boolean }
  | { kind: 'message'; text: string; files?: Attached[]; during?: string; where?: string }
  | { kind: 'taken'; question: string; chosen?: string[] }
  | { kind: 'say'; text: string }
  | { kind: 'unsay'; id: string }
  | { kind: 'extensions'; extensions: { name: string; does?: string; supply?: string }[] }
  | { kind: 'pin'; target: string; figure?: string; version: number; x: number; y: number; w?: number; h?: number; view?: string; spot?: Partial<Spot> | null; inside?: Partial<Spot>[]; quoted?: Partial<Quoted>; text: string; files?: Attached[] }
  | { kind: 'pin-reply'; pin: string; text: string; by?: 'person' | 'agent'; files?: Attached[] }
  | { kind: 'pin-resolve'; pin: string; resolved?: boolean }
  | { kind: 'note'; text: string; step?: string; replaces?: string }
  | { kind: 'step'; step: string }
  | { kind: 'spec'; text: string; figures?: string[] }
  | { kind: 'prototype'; html: string; template?: string; options?: string }
  | { kind: 'simulation'; tour: unknown }
  | { kind: 'tries'; tries: unknown }
  | { kind: 'pressed'; version?: unknown; pressed?: unknown; dead?: unknown; took?: unknown }
  | { kind: 'played'; version: number; how: string; step: number }
  | { kind: 'layout'; version: number; layout: unknown; before?: unknown }
  | { kind: 'palette'; of: string; version?: number; colours: unknown }
  | { kind: 'theme'; of: string; version?: number; name: string; colours: unknown }
  | { kind: 'project'; project: string; name: string }
  | { kind: 'naming'; name: string; title?: string }
  | { kind: 'title'; text: string; by?: 'person' | 'agent' }
  | { kind: 'model'; model: string; was?: string; listed?: string }
  | { kind: 'renamed'; was: string; project: string }
  | { kind: 'forgotten' }
  | { kind: 'plan'; change: string; cards: string[]; by?: 'person' | 'agent' }
  | { kind: 'team'; members: unknown[]; review?: Record<string, unknown>; by?: 'person' | 'agent' }
  | { kind: 'building'; agents: string[]; cards: string[]; waits?: string[] }
  | { kind: 'released'; cards: string[]; done?: string[] }
  | { kind: 'went-on'; gate: string; name: string }
  | { kind: 'setup'; items: unknown[]; by?: 'person' | 'agent' }
  | { kind: 'set-up'; name: string }
  | { kind: 'approved'; version: number; prototype?: number | null }
  | { kind: 'changes'; version: number; text?: string; about?: string; parts?: string[]; items?: string[]; files?: Attached[] };

/** The most elements an area of the prototype names to the agent, the largest first (argofab-46). */
export const MOST_INSIDE = 12;

/** A refusal said as a sentence for whoever asked, with what to do next. */
export class Refused extends Error {}

/** What a check outside this file throws, said as a refusal. */
function refusing<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw new Refused((error as Error).message);
  }
}

/** The most extensions an editor connects to. */
const MAX_EXTENSIONS = 12;
const MAX_TEXT = 4_000;
const MAX_SPEC = 200_000;
/** A figure's name: a plain file name of a picture the panel draws. */
export const FIGURE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.(png|jpe?g|webp|svg)$/i;
const MAX_STEPS = 30;
const MAX_PROTOTYPE = 900_000;

/** A visual the agent sent, by its file's name: a page, a picture or an SVG. */
export const VISUAL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.(html?|svg|png|jpe?g|webp|gif)$/i;

/** What a question or a choice shows, as said: `visual:<name>`, `prototype` or `prototype#<anchor>`; none for none. */
function shown(said: string | undefined): string | null {
  const text = (said ?? '').trim();
  if (!text) return null;
  if (/^prototype(#[A-Za-z0-9._:-]{1,80})?$/.test(text)) return text;
  const visual = text.match(/^visual:(.+)$/)?.[1];
  if (visual && VISUAL_NAME.test(visual)) return text;
  throw new Refused(`"${text}" is not something a question can show: send a file (an HTML page, an SVG or a picture) with --show, or say prototype, or prototype#<anchor>.`);
}

/** What a reworded or re-asked question shows, where it says: the question's own and one for each choice. */
function visualsOf(show: string | undefined, shows: (string | null)[] | undefined, count: number): { show?: string; shows?: (string | null)[] } {
  const own = shown(show);
  const each = shows?.length ? shows.map((one) => shown(one ?? undefined)) : null;
  if (each && each.length !== count) throw new Refused(`${each.length} visuals for ${count} choices: give one for each choice, or none.`);
  return { ...(own ? { show: own } : {}), ...(each && each.some(Boolean) ? { shows: each } : {}) };
}

function words(text: unknown, what: string, most = MAX_TEXT): string {
  const said = typeof text === 'string' ? text.trim() : '';
  if (!said) throw new Refused(`${what} is empty; say it in words.`);
  if (said.length > most) throw new Refused(`${what} is ${said.length} characters long; keep it under ${most}.`);
  return said;
}

/** The choices that stand alone, each one of the question's. */
function aloneOf(alone: readonly string[] | undefined, options: readonly string[]): { alone?: string[] } {
  const said = (alone ?? []).map((one) => one.trim()).filter(Boolean);
  const unknown = said.find((one) => !options.includes(one));
  if (unknown !== undefined) throw new Refused(`"${unknown}" (--alone) is not one of the choices; name it as it stands among them.`);
  return said.length ? { alone: said } : {};
}

/** Several may be taken, whatever the agent asked for (argofab-75), but not with one that stands alone. */
function together(chosen: readonly string[], question: Question): void {
  const why = apart(chosen, question.alone);
  if (why) throw new Refused(why);
}

/**
 * The entry an ask comes to in a session that has folded to `state`, with its id given, or a refusal saying why it
 * cannot be added and what to do instead. `most` is how many choices a question offers.
 */
export function admit(state: Folded, asked: Asked, most = MOST_CHOICES): Said {
  const stopped = () => {
    if (state.phase === 'approved') throw new Refused('The person approved the spec: the interview is over and nothing more is asked of it. What comes next is the build plan, on the Mythwright board (plan write).');
  };
  // After approval the interview goes on over the objectives every interview ends with (the agent fleet, the plan, the
  // workspace's setup, the start): questions, notes and steps are taken there, and nowhere else.
  const asking = () => {
    if (state.phase === 'approved' && !isFixed(state.step)) stopped();
  };
  // The person opens the interview on the panel's front screen: until their first message has come, the agent asks,
  // notes and moves nothing (an interview from before this, whose agent asked the purpose itself, goes on as it was).
  const opened = state.brief !== null || state.questions.length > 0 || state.spec !== null;
  const agentWaits = asked.kind === 'ask' || asked.kind === 'reword' || asked.kind === 'reask' || asked.kind === 'drop' || asked.kind === 'note' || asked.kind === 'step' || asked.kind === 'spec' || asked.kind === 'prototype' || (asked.kind === 'steps' && asked.by === 'agent');
  if (agentWaits && !opened) throw new Refused('The person opens the interview on the panel\'s front screen; wait for it with `argofab wait`.');
  switch (asked.kind) {
    case 'ask': {
      asking();
      if (state.open) throw new Refused(`Question ${state.open.id} is still open; run wait for the person's answer before asking another.`);
      const question = words(asked.question, 'The question');
      if (asked.services !== undefined) {
        const services = refusing(() => servicesOf(asked.services));
        return { kind: 'ask', from: 'agent', id: `q${state.questions.length + 1}`, question, options: choicesOfServices(services), why: (asked.why ?? '').trim(), multi: true, services };
      }
      const offered = refusing(() => choicesKept(asked.options ?? [], asked.groups, most));
      const options = offered.options;
      if (asked.multi && options.length < 2) throw new Refused('A question where several may be chosen needs at least two choices.');
      const show = shown(asked.show);
      const shows = asked.shows?.length ? asked.shows.map((one) => shown(one ?? undefined)) : null;
      if (shows && shows.length !== options.length) throw new Refused(`${shows.length} visuals for ${options.length} choices: give one for each choice, or none.`);
      refusing(() => besidePicture({ ...offered, show, shows }));
      return { kind: 'ask', from: 'agent', id: `q${state.questions.length + 1}`, question, ...offered, why: (asked.why ?? '').trim(), multi: Boolean(asked.multi), ...aloneOf(asked.alone, options), ...(show ? { show } : {}), ...(shows && shows.some(Boolean) ? { shows } : {}) };
    }
    case 'reword': {
      asking();
      const open = state.open;
      if (!open || open.id !== String(asked.question ?? '').trim()) throw new Refused(`Only the open question can be reworded${open ? `, which is ${open.id}` : '; none is open'}.`);
      const text = words(asked.text, 'The question');
      const offered = asked.options?.length ? refusing(() => choicesKept(asked.options!, asked.groups, most)) : null;
      const options = offered?.options ?? null;
      if (options && open.multi && options.length < 2) throw new Refused('A question where several may be chosen needs at least two choices.');
      const visuals = visualsOf(asked.show, asked.shows, (options ?? open.options).length);
      if (offered || visuals.show || visuals.shows) refusing(() => besidePicture({ ...(offered ?? open), show: visuals.show ?? open.show, shows: visuals.shows }));
      return { kind: 'reword', from: 'agent', question: open.id, text, options, ...(offered?.groups ? { groups: offered.groups } : {}), why: asked.why === undefined ? null : asked.why.trim(), ...(asked.multi ? { multi: true } : {}), ...aloneOf(asked.alone, options ?? open.options), ...visuals };
    }
    case 'revise': {
      const given = asked;
      const question = state.questions.find((one) => one.id === String(given.question ?? '').trim());
      // After approval, only an answer given under the objectives it ends with may change.
      if (state.phase === 'approved' && !isFixed(question?.step)) stopped();
      if (!question?.answer) throw new Refused('Only an answered question can have its answer changed; answer the open one as usual.');
      const chosen = given.chosen ?? [];
      const unknown = chosen.find((one) => !question.options.includes(one));
      if (unknown !== undefined) throw new Refused(`"${unknown}" is not one of the question's choices.`);
      together(chosen, question);
      const text = String(given.text ?? '').trim();
      if (text.length > MAX_TEXT) throw new Refused(`The answer is ${text.length} characters long; keep it under ${MAX_TEXT}.`);
      const files = attachments(given.files);
      if (!chosen.length && !text && !files) throw new Refused('Choose an answer or write one.');
      const was = { chosen: question.answer.chosen, text: question.answer.text, skipped: question.answer.skipped };
      return { kind: 'revise', from: 'person', question: question.id, chosen, text, ...(files ? { files } : {}), was };
    }
    case 'rebrief': {
      stopped();
      if (state.brief === null) throw new Refused('There is nothing begun with to change yet: write it on the front screen.');
      return { kind: 'rebrief', from: 'person', ...sent(asked.text, asked.files, 'What you want to build'), was: state.brief };
    }
    case 'reask': {
      asking();
      const given = asked;
      const question = state.questions.find((one) => one.id === String(given.question ?? '').trim());
      if (!question) throw new Refused(`There is no question ${String(given.question ?? '')}; ${state.questions.length ? `they are q1 to q${state.questions.length}` : 'none has been asked'}.`);
      if (!question.answer) throw new Refused(`${question.id} has no answer to ask again: ${state.open?.id === question.id ? 'it is the open question' : 'it is waiting to be asked again'}.`);
      const why = words(given.why, 'Why it no longer fits (--why)', 300);
      const text = String(given.text ?? '').trim() || null;
      if (text && text.length > MAX_TEXT) throw new Refused(`The question is ${text.length} characters long; keep it under ${MAX_TEXT}.`);
      const offered = given.options?.length ? refusing(() => choicesKept(given.options!, given.groups, most)) : null;
      const options = offered?.options ?? null;
      if (options && question.multi && options.length < 2) throw new Refused('A question where several may be chosen needs at least two choices.');
      const was = { chosen: question.answer.chosen, text: question.answer.text, skipped: question.answer.skipped };
      const visuals = visualsOf(given.show, given.shows, (options ?? question.options).length);
      if (offered || visuals.show || visuals.shows) refusing(() => besidePicture({ ...(offered ?? question), show: visuals.show ?? question.show, shows: visuals.shows }));
      return { kind: 'reask', from: 'agent', question: question.id, why, text, options, ...(offered?.groups ? { groups: offered.groups } : {}), was, ...visuals };
    }
    case 'drop': {
      asking();
      const id = String(asked.question ?? '').trim();
      if (state.open?.id !== id && !state.queue.includes(id)) throw new Refused(`Only the open question${state.queue.length ? ' or one waiting to be asked again' : ''} can be dropped${state.open ? `; the open one is ${state.open.id}` : '; none is open'}.`);
      return { kind: 'drop', from: 'agent', question: id, why: words(asked.why, 'Why it is dropped (--why)', 300) };
    }
    case 'answer': {
      const open = state.open;
      if (!open || open.id !== asked.question) throw new Refused('That question is not open any more: it was answered, or another took its place.');
      const chosen = asked.chosen ?? [];
      const unknown = chosen.find((one) => !open.options.includes(one));
      if (unknown !== undefined) throw new Refused(`"${unknown}" is not one of the question's choices.`);
      together(chosen, open);
      const text = (asked.text ?? '').trim();
      if (text.length > MAX_TEXT) throw new Refused(`The answer is ${text.length} characters long; keep it under ${MAX_TEXT}.`);
      const skipped = Boolean(asked.skipped);
      const files = attachments(asked.files);
      if (!skipped && !chosen.length && !text && !files) throw new Refused('Choose an answer or write one, attach something, or skip the question.');
      return { kind: 'answer', from: 'person', question: open.id, chosen: skipped ? [] : chosen, text: skipped ? '' : text, skipped, ...(files && !skipped ? { files } : {}) };
    }
    case 'brief':
      if (!begun(state) || purposeAsked(state)) {
        // The person's profile as it was when they began: what the agent reads first, kept with what they wrote.
        const profile = asked.profile ? checkedProfile(asked.profile) : null;
        return { kind: 'brief', from: 'person', ...sent(asked.text, asked.files, 'What you want to build'), ...(profile && saysAnything(profile) ? { profile } : {}) };
      }
      throw new Refused('This interview has begun already; start a new one to begin again.');
    case 'steps': {
      stopped();
      if (asked.clear && asked.by === 'agent') return { kind: 'steps', from: 'agent', steps: [], change: 'cleared the objectives' };
      if (!Array.isArray(asked.steps) || !asked.steps.length) throw new Refused('Give at least one objective: it may be as small as "Gather more information".');
      if (asked.steps.length > MAX_STEPS) throw new Refused(`That is ${asked.steps.length} objectives; keep them to ${MAX_STEPS}, and fewer is better.`);
      const steps: Step[] = [];
      for (const one of asked.steps) {
        const name = words(one.name, 'An objective\'s name', 60);
        const learn = (one.learn ?? '').trim();
        if (learn.length > 500) throw new Refused(`What to learn in "${name}" is ${learn.length} characters long; keep it under 500.`);
        if (steps.some((other) => other.name.toLowerCase() === name.toLowerCase())) throw new Refused(`Two objectives are called "${name}"; give each its own name.`);
        // A revision keeps an objective it names: by its id where one is given, else by its name; only what is new
        // is given a new id, so what was done or current stays so.
        const free = (id: string) => !steps.some((other) => other.id === id);
        const byId = one.id ? state.steps.find((old) => old.id === one.id && free(old.id)) : undefined;
        const byName = byId ?? state.steps.find((old) => old.name.toLowerCase() === name.toLowerCase() && free(old.id));
        const group = String(one.group ?? '').trim().slice(0, 40) || byName?.group;
        steps.push({ id: byName ? byName.id : newStepId(name, [...state.steps, ...steps]), name, learn: learn || (byName?.learn ?? ''), ...(isFixed(byName?.id) ? { fixed: true } : {}), ...(group ? { group } : {}) });
      }
      // The objectives every interview ends with stay after the agent's own, whatever it writes (one it names among
      // its own is the same one); the person may take one away, and it stays away.
      // The person's list as they ordered it, but those it ends with stay at its end.
      const listed = asked.by === 'agent' ? withFixed(steps.filter((one) => !one.fixed && !FIXED_STEPS.some((fixed) => fixed.name.toLowerCase() === one.name.toLowerCase())), state.removedFixed) : [...steps.filter((one) => !one.fixed), ...steps.filter((one) => one.fixed)];
      return { kind: 'steps', from: asked.by ?? 'person', steps: listed, change: state.steps.length ? stepsChange(state.steps, listed) : `proposed ${listed.filter((one) => !one.fixed).map((one) => `"${one.name}"`).join(', ')}` };
    }
    case 'message': {
      // Words under a question that is no longer open are words all the same: they go, with no question named.
      const during = typeof asked.during === 'string' && state.open?.id === asked.during.trim() ? state.open.id : null;
      return { kind: 'message', from: 'person', ...sent(asked.text, asked.files, 'The message'), ...(during ? { during } : {}), ...(asked.where?.trim() ? { where: asked.where.trim().replace(/\s+/g, ' ').slice(0, 200) } : {}) };
    }
    case 'taken': {
      asking();
      const open = state.open;
      const id = String(asked.question ?? '').trim();
      if (!open || open.id !== id) throw new Refused(`Only the open question's answer can be taken from what the person wrote${open ? `; the open one is ${open.id}` : '; none is open'}.`);
      if (!open.words) throw new Refused(`The person has written nothing under ${open.id} since it was asked: wait for their answer.`);
      const chosen = (asked.chosen ?? []).map((one) => one.trim()).filter(Boolean);
      const unknown = chosen.find((one) => !open.options.includes(one));
      if (unknown !== undefined) throw new Refused(`"${unknown}" is not one of ${open.id}'s choices, which are: ${open.options.join('; ')}.`);
      together(chosen, open);
      return { kind: 'taken', from: 'agent', question: open.id, message: open.words.seq, text: open.words.text, chosen };
    }
    case 'say':
      return { kind: 'say', from: 'agent', text: words(asked.text, 'What you say'), id: `m${state.says.length + 1}` };
    case 'pin': {
      const target = asked.target === 'figure' || asked.target === 'words' || asked.target === 'prototype' || asked.target === 'plan' ? asked.target : null;
      if (!target) throw new Refused('A comment is pinned to the prototype, to a figure or words of the spec, or to a card of the plan.');
      // The plan comes after the spec is approved: comments on it are taken then, and only on it.
      if (target !== 'plan') stopped();
      const latest = target === 'prototype' ? state.prototype?.version : target === 'plan' ? state.plan?.version : state.spec?.version;
      if (!latest) throw new Refused(`There is no ${target === 'figure' || target === 'words' ? 'spec' : target} yet to comment on.`);
      // A comment on the prototype keeps the version it was made on, an earlier one too (argofab-48); the spec's figures
      // and the plan are commented on as they are now.
      const said = Number(asked.version);
      if (target === 'prototype' && asked.version !== undefined && !(Number.isInteger(said) && said >= 1 && said <= latest)) throw new Refused(`There is no version ${String(asked.version)} of the prototype to comment on: it has versions 1 to ${latest}.`);
      const current = target === 'prototype' && asked.version !== undefined ? said : latest;
      if (target === 'words') {
        const line = (value: unknown, most: number) => String(value ?? '').trim().slice(0, most);
        const given = (asked.quoted ?? {}) as Partial<Quoted>;
        const quoted = { quote: line(given.quote, MAX_TEXT), before: String(given.before ?? '').slice(-200), after: String(given.after ?? '').slice(0, 200), under: (Array.isArray(given.under) ? given.under : []).slice(0, 6).map((one) => line(one, 200)) };
        if (!quoted.quote) throw new Refused('A comment on the spec is on words of it: select them first.');
        return { kind: 'pin', from: 'person', id: `p${state.pins.length + 1}`, target, figure: '', version: current, x: 0, y: 0, view: '', spot: null, quoted, ...sent(asked.text, asked.files, 'The comment') };
      }
      const figure = target === 'prototype' ? '' : String(asked.figure ?? '');
      if (target === 'figure' && !(state.spec?.figures ?? []).includes(figure)) throw new Refused(`The spec has no figure "${figure}".`);
      if (target === 'plan' && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(figure)) throw new Refused('A comment on the plan is pinned to one of its cards, by its id.');
      const spotAt = (value: unknown) => Math.max(0, Math.min(1, Number(value) || 0));
      const clean = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const spotOf = (said: Partial<Spot>) => ({ role: clean(said.role), label: clean(said.label), text: clean(said.text), path: clean(said.path) });
      const spot = asked.spot ? spotOf(asked.spot) : null;
      // An area (argofab-46): its width and height held to what is left of the surface; one too small to see is a spot.
      const x = spotAt(asked.x);
      const y = spotAt(asked.y);
      const w = Math.min(spotAt(asked.w), 1 - x);
      const h = Math.min(spotAt(asked.h), 1 - y);
      const area = target !== 'plan' && w >= 0.01 && h >= 0.01 ? { w, h, ...(Array.isArray(asked.inside) && asked.inside.length ? { inside: asked.inside.slice(0, MOST_INSIDE).map(spotOf) } : {}) } : {};
      return { kind: 'pin', from: 'person', id: `p${state.pins.length + 1}`, target, figure, version: current, x, y, ...area, view: clean(asked.view), spot, ...sent(asked.text, asked.files, 'The comment') };
    }
    case 'pin-reply':
    case 'pin-resolve': {
      const pin = state.pins.find((one) => one.id === String(asked.pin ?? '').trim());
      if (!pin) throw new Refused(`There is no pin ${asked.pin}; the pins are ${state.pins.map((one) => one.id).join(', ') || 'none yet'}.`);
      if (asked.kind === 'pin-resolve') return { kind: 'pin-resolve', from: 'person', pin: pin.id, resolved: asked.resolved !== false };
      if (pin.target !== 'plan') stopped();
      return { kind: 'pin-reply', from: asked.by ?? 'person', pin: pin.id, ...sent(asked.text, asked.by === 'agent' ? undefined : asked.files, 'What you say in the thread') };
    }
    case 'extensions': {
      stopped();
      const given = Array.isArray(asked.extensions) ? asked.extensions : [];
      if (given.length > MAX_EXTENSIONS) throw new Refused(`That is ${given.length} extensions; keep them to ${MAX_EXTENSIONS}.`);
      const extensions: Extension[] = [];
      for (const one of given) {
        const name = words(one.name, 'An extension\'s name', 60);
        if (extensions.some((other) => other.name.toLowerCase() === name.toLowerCase())) throw new Refused(`"${name}" is given twice.`);
        extensions.push({ name, does: (one.does ?? '').trim().slice(0, 300), supply: (one.supply ?? '').trim().slice(0, 300) });
      }
      return { kind: 'extensions', from: 'agent', extensions };
    }
    case 'unsay': {
      const id = String(asked.id ?? '').trim();
      if (!state.says.some((one) => one.id === id)) throw new Refused(`There is no message ${id || '(none named)'} of yours; yours are ${state.says.map((one) => one.id).join(', ') || 'none yet'}.`);
      if (state.unsaid.includes(id)) throw new Refused(`Message ${id} is taken back already.`);
      return { kind: 'unsay', from: 'agent', id };
    }
    case 'note': {
      asking();
      const text = words(asked.text, 'The note');
      const replaces = asked.replaces?.trim() || null;
      const replaced = replaces ? state.notes.find((one) => one.id === replaces) : undefined;
      if (replaces && !replaced) throw new Refused(`There is no note ${replaces} to replace; the notes are ${state.notes.map((one) => one.id).join(', ') || 'none yet'}.`);
      // A note in place of another stays under its step unless another is named.
      const step = asked.step === undefined ? (replaced?.step ?? state.step) : stepOf(asked.step, state.steps)?.id;
      if (step === undefined || (asked.step !== undefined && !step)) throw new Refused(`"${asked.step}" is not an objective; they are ${state.steps.map((one) => one.id).join(', ') || 'none yet'}.`);
      return { kind: 'note', from: 'agent', id: `n${noteCount(state) + 1}`, step, text, replaces };
    }
    case 'step': {
      asking();
      const step = stepOf(asked.step, state.steps);
      if (!state.steps.length) throw new Refused('There are no objectives yet: propose them (objectives set) after the first answer.');
      if (!step) throw new Refused(`"${asked.step}" is not an objective; they are ${state.steps.map((one) => one.id).join(', ')}.`);
      if (state.phase === 'approved' && !step.fixed) throw new Refused(`The spec is approved: the objectives left are ${state.steps.filter((one) => one.fixed).map((one) => one.name).join(', ')}.`);
      if (state.phase !== 'approved' && step.fixed) throw new Refused(`"${step.name}" comes once the person approves the spec, the prototype and the plan.`);
      return { kind: 'step', from: 'agent', step: step.id };
    }
    case 'spec': {
      stopped();
      const text = words(asked.text, 'The spec', MAX_SPEC);
      const figures = [...new Set((asked.figures ?? []).map((one) => String(one).trim()))].filter(Boolean);
      if (figures.length > 60) throw new Refused(`That is ${figures.length} figures; keep a spec to 60.`);
      const bad = figures.find((one) => !FIGURE_NAME.test(one));
      if (bad) throw new Refused(`"${bad}" is not a figure's name: a file name of letters, digits, dots, dashes and underscores, ending .png, .jpg, .jpeg, .webp or .svg.`);
      return { kind: 'spec', from: 'agent', version: (state.spec?.version ?? 0) + 1, text, ...(figures.length ? { figures } : {}) };
    }
    case 'prototype': {
      stopped();
      const html = words(asked.html, 'The prototype', MAX_PROTOTYPE);
      if (!html.includes('<')) throw new Refused('The prototype is not HTML; write one self-contained HTML file.');
      const template = asked.template === undefined ? undefined : String(asked.template);
      if (template !== undefined && !/^[a-z0-9][a-z0-9-]{0,59}$/.test(template)) throw new Refused('A template is named by its id, as video-editor.');
      // The options it was written with, kept so a question's picture of the same template reads as this editor too.
      const options = template && typeof asked.options === 'string' && asked.options.trim().startsWith('{') ? asked.options.trim().slice(0, 4000) : undefined;
      return { kind: 'prototype', from: 'agent', version: (state.prototype?.version ?? 0) + 1, html, ...(template ? { template } : {}), ...(options ? { options } : {}) };
    }
    case 'simulation': {
      stopped();
      if (!state.prototype) throw new Refused('There is no prototype yet to play a simulation of: write the prototype first.');
      const tour = refusing(() => readTour(asked.tour));
      return { kind: 'simulation', from: 'agent', version: state.prototype.version, tour };
    }
    case 'tries': {
      stopped();
      if (!state.prototype) throw new Refused('There is no prototype yet to try anything in: write the prototype first.');
      return { kind: 'tries', from: 'agent', version: state.prototype.version, tries: refusing(() => triesOf(asked.tries)) };
    }
    case 'pressed': {
      const version = Number(asked.version);
      if (version !== state.prototype?.version || state.pressed[String(version)]) throw new Refused('That version is not the latest, or its controls were pressed already.');
      const took = Array.isArray(asked.took) ? asked.took.slice(0, 12).map((one) => String(one).trim().slice(0, 80)) : [];
      return { kind: 'pressed', from: 'system', version, pressed: Math.max(0, Math.min(500, Math.floor(Number(asked.pressed) || 0))), dead: deadOf(asked.dead), ...(took.length ? { took } : {}) };
    }
    case 'played': {
      const tour = state.simulations[String(asked.version)];
      if (!tour) throw new Refused(`Version ${String(asked.version)} of the prototype has no simulation to have played.`);
      const how = asked.how === 'done' ? 'done' : asked.how === 'left' ? 'left' : null;
      if (!how) throw new Refused('A simulation played ends done or left.');
      const step = Math.max(0, Math.min(tour.steps.length - 1, Math.floor(Number(asked.step) || 0)));
      return { kind: 'played', from: 'person', version: Number(asked.version), how, step, of: tour.steps.length };
    }
    case 'layout': {
      stopped();
      if (!state.prototype || asked.version !== state.prototype.version) throw new Refused('That layout is of a prototype that is not the one shown now.');
      let layout: Layout;
      let before: Layout | null;
      try {
        layout = readLayout(asked.layout);
        // What it changed from: the layout last heard of this version, else what the panel saw as the frame opened.
        before = state.layout?.version === state.prototype.version && state.layout.template === layout.template ? state.layout.layout : asked.before ? readLayout(asked.before) : null;
      } catch (error) {
        throw new Refused((error as Error).message);
      }
      const change = layoutChange(before, layout);
      if (!change) throw new Refused('The layout is as it was.');
      return { kind: 'layout', from: 'person', version: state.prototype.version, template: layout.template, layout, change };
    }
    case 'palette':
      stopped();
      return { kind: 'palette', from: 'person', ...refusing(() => paletteAsked(asked, state.prototype?.version ?? null, state.palettes)) };
    case 'theme': {
      stopped();
      const open = state.open && !state.open.answer ? state.open : null;
      return { kind: 'theme', from: 'person', ...refusing(() => themeAsked(asked, state.prototype?.version ?? null, open?.options ?? [])), question: open?.id ?? null };
    }
    case 'project':
      drafting(state);
      if (state.project) throw new Refused(`The spec is built in Mythwright project ${state.project} already.`);
      return { kind: 'project', from: 'system', project: words(asked.project, 'The project', 80), name: words(asked.name, "The project's name", 120) };
    case 'model':
      return { kind: 'model', from: 'person', model: asked.model === '' ? '' : words(asked.model, 'The model', 80), was: String(asked.was ?? '').slice(0, 80), ...(asked.model && asked.listed ? { listed: String(asked.listed).slice(0, 80) } : {}) };
    case 'title': {
      const text = words(asked.text, "The project's name", 80);
      if (asked.by === 'agent') {
        if (state.title?.by === 'person') throw new Refused(`The person named the project "${state.title.text}" themselves; their name stands, so leave it as it is.`);
        if (text.split(/\s+/).length > 4) throw new Refused(`"${text}" is long for a title: name what is being made in one to three words, as "Video editor".`);
        return { kind: 'title', from: 'agent', text };
      }
      return { kind: 'title', from: 'person', text };
    }
    case 'naming': {
      drafting(state);
      const name = String(asked.name ?? '').trim().toLowerCase();
      if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) throw new Refused(`"${name}" is not a project's id: small letters, digits and dashes, 40 at most, as photo-editor.`);
      const title = String(asked.title ?? '').trim().slice(0, 80) || name.replace(/-/g, ' ').replace(/^./, (one) => one.toUpperCase());
      return { kind: 'naming', from: 'agent', name, title };
    }
    case 'renamed':
      if (!state.project || state.project !== asked.was) throw new Refused(`The session's project is ${state.project ?? 'none'}, not ${asked.was}.`);
      return { kind: 'renamed', from: 'system', was: asked.was, project: words(asked.project, 'The new id', 40) };
    case 'forgotten':
      if (!state.project) throw new Refused('There is no project to forget.');
      if (state.building) throw new Refused(`The build has started in ${state.project}: it is no draft. Forget it in Mythwright itself if you mean to (mw project forget ${state.project}).`);
      return { kind: 'forgotten', from: 'person', project: state.project };
    case 'plan':
      drafting(state);
      if (!state.project) throw new Refused('There is no Mythwright project yet for the plan to be written to.');
      return { kind: 'plan', from: asked.by ?? 'person', version: (state.plan?.version ?? 0) + 1, change: words(asked.change, 'What changed', 2_000), cards: (asked.cards ?? []).map(String).slice(0, 300) };
    case 'team': {
      // The person may shape it as soon as there is a plan to shape it for; the agent proposes once that is approved.
      if (asked.by === 'agent') planning(state);
      else drafting(state);
      if (state.building) throw new Refused('The build has started: the team is in Mythwright now, and is changed there (its project\'s Team settings).');
      try {
        const rows = (Array.isArray(asked.members) ? asked.members : []) as Record<string, unknown>[];
        const theirs = asked.by === 'agent';
        if (theirs && !rows.length) throw new Refused('Name at least one member to propose. You and the person are on the team already.');
        const was = teamOf(state.team);
        const team = theirs ? settled(checkTeam(proposed(state.team, rows), asked.review ?? {}), was) : checkTeam(rows, asked.review ?? {});
        return { kind: 'team', from: asked.by ?? 'person', team, change: teamChange(state.team, team) };
      } catch (error) {
        if (error instanceof TeamRefused) throw new Refused(error.message);
        throw error;
      }
    }
    case 'setup': {
      planning(state);
      if (state.building) throw new Refused('The build has started: what was set up is in Mythwright now, and is changed there.');
      try {
        const items = checkSetup((Array.isArray(asked.items) ? asked.items : []) as Record<string, unknown>[]);
        return { kind: 'setup', from: asked.by ?? 'person', items, change: setupChange(state.setup, items) };
      } catch (error) {
        if (error instanceof SetupRefused) throw new Refused(error.message);
        throw error;
      }
    }
    case 'set-up':
      return { kind: 'set-up', from: 'system', name: words(asked.name, 'What was set up', 60) };
    case 'building':
      planning(state);
      if (state.building) throw new Refused('The build has started already.');
      return { kind: 'building', from: 'person', agents: asked.agents.map(String), cards: asked.cards.map(String), ...(asked.waits?.length ? { waits: asked.waits.map(String) } : {}) };
    case 'released':
      if (!state.building) throw new Refused('The build has not started: nothing is moved before it.');
      return { kind: 'released', from: 'system', cards: asked.cards.map(String), ...(asked.done?.length ? { done: asked.done.map(String) } : {}) };
    case 'went-on': {
      if (!state.building) throw new Refused('The build has not started yet: there is nothing to go on from.');
      const gate = String(asked.gate ?? '');
      if (!/^(card|milestone):./.test(gate)) throw new Refused('Say which checkpoint or milestone to go on from.');
      if (state.passed.includes(gate)) throw new Refused(`You went on from ${asked.name || gate} already.`);
      return { kind: 'went-on', from: 'person', gate, name: words(asked.name, 'Its name', 200) };
    }
    case 'approved':
    case 'changes': {
      if (!state.spec) throw new Refused('There is no spec yet to answer.');
      if (state.phase === 'approved') throw new Refused(`Version ${state.approved} of the spec is approved already.`);
      if (asked.version !== state.spec.version) throw new Refused(`Version ${state.spec.version} of the spec has arrived since; read it first.`);
      if (asked.kind === 'approved') {
        const shown = state.prototype?.version ?? null;
        if ((asked.prototype ?? null) !== shown) throw new Refused(shown ? `Version ${shown} of the prototype has arrived since; try it first.` : 'There is no prototype to approve.');
        return { kind: 'approved', from: 'person', version: asked.version, prototype: shown };
      }
      const about = (asked.about ?? 'spec') as About;
      if (!ABOUTS.includes(about)) throw new Refused(`Changes are about the spec, the prototype or both, not "${asked.about}".`);
      if (about !== 'spec' && !state.prototype) throw new Refused('There is no prototype yet to change.');
      const items = (asked.items ?? []).map((one) => String(one).trim()).filter(Boolean);
      if (items.length > MOST_CHANGES) throw new Refused(`That is ${items.length} changes; send ${MOST_CHANGES} at most at once.`);
      if (!asked.parts) return { kind: 'changes', from: 'person', version: asked.version, ...sent(items.length ? changesText(items) : asked.text, asked.files, 'What to change'), about, ...(items.length ? { items } : {}) };
      const parts = PARTS.filter((one) => asked.parts!.includes(one));
      if (!parts.length || parts.length !== new Set(asked.parts).size) throw new Refused('Changes are about the spec, the prototype or the plan: one of them, or more.');
      if (parts.includes('prototype') && !state.prototype) throw new Refused('There is no prototype yet to change.');
      if (parts.includes('plan') && !state.plan) throw new Refused('There is no plan yet to change.');
      return { kind: 'changes', from: 'person', version: asked.version, ...sent(items.length ? changesText(items) : asked.text, asked.files, 'What to change'), parts, ...(items.length ? { items } : {}) };
    }
  }
}

/** The plan is drafted with the spec (decision 0020): once there is a spec, the person reviews the board beside it. */
export function drafting(state: Folded): void {
  if (!state.spec) throw new Refused('There is no spec yet: the plan is drafted with the spec, once it is written.');
}

/** The team and the build come once the person approved the spec, the prototype and the plan with them. */
export function planning(state: Folded): void {
  if (state.phase !== 'approved') throw new Refused(state.spec ? 'The team comes once the person approves the spec, the prototype and the plan: they have not yet. Run wait for their verdict.' : 'There is no spec yet: the team comes once the spec and its plan are approved.');
}

const MAX_ATTACHED = 20;

/** Files that came with something the person sent, checked; undefined where none came. */
function attachments(files: Attached[] | undefined): Attached[] | undefined {
  if (!files?.length) return undefined;
  if (files.length > MAX_ATTACHED) throw new Refused(`That is ${files.length} files; attach at most ${MAX_ATTACHED} at once.`);
  return files;
}

/** What the person sent: its words and its files, where a file alone is enough said. */
function sent(text: unknown, given: Attached[] | undefined, what: string): { text: string; files?: Attached[] } {
  const files = attachments(given);
  return { text: files && !String(text ?? '').trim() ? '(see what is attached)' : words(text, what), ...(files ? { files } : {}) };
}

/** Every file the person attached in a session, with the entry it came with. */
export function filesOf(entries: readonly Entry[]): (Attached & { seq: number; with: string })[] {
  return entries.flatMap((one) => ('files' in one && one.files ? one.files.map((file) => ({ ...file, seq: one.seq, with: one.kind === 'answer' ? one.question : one.kind === 'pin' ? `pin ${one.id}` : one.kind === 'pin-reply' ? `pin ${one.pin}` : one.kind })) : []));
}

/**
 * Whether what is being asked is still the purpose: no brief, nothing answered, and at most the one question open (an
 * agent that connected first and asked it). The panel draws it as its front screen, and the brief answers it.
 */
export function purposeAsked(state: Folded): boolean {
  return state.brief === null && !state.questions.some((one) => one.answer) && state.spec === null && (state.questions.length === 0 || (state.questions.length === 1 && state.open !== null));
}

/** Whether an interview has begun: the person wrote what they want to build, or the agent has asked something. */
export function begun(state: Folded): boolean {
  return state.brief !== null || state.questions.length > 0 || state.spec !== null;
}

/** Notes are numbered by every note written, replacements too, so an id is never given twice. */
function noteCount(state: Folded): number {
  return state.notes.reduce((most, one) => Math.max(most, Number(one.id.slice(1)) || 0), 0);
}

/** The brief as Markdown: the notes under their steps, in the steps' order. */
export function briefOf(state: Folded): string {
  const lines = ['# What we know so far', ''];
  for (const step of state.steps) {
    const notes = state.notes.filter((one) => one.step === step.id);
    if (!notes.length) continue;
    lines.push(`## ${stepName(step.id, state.steps)}`, '', ...notes.map((one) => `- ${one.text}`), '');
  }
  const elsewhere = state.notes.filter((one) => !state.steps.some((step) => step.id === one.step));
  if (elsewhere.length) lines.push('## Not under an objective', '', ...elsewhere.map((one) => `- ${one.text}`), '');
  if (lines.length === 2) lines.push('Nothing yet.', '');
  return lines.join('\n');
}

/** The application's title as the spec says it: its first heading, or none. */
export function specTitle(state: Folded): string | null {
  const heading = state.spec?.text.match(/^#\s+(.+?)\s*$/m)?.[1];
  return heading ? heading.replace(/[*_`]/g, '').trim().slice(0, 80) : null;
}

/** A short title for a session: the first note on its purpose, cut short. */
/** What a project is called until it is named: never the raw first message. */
export const UNTITLED = 'Untitled project';

export function titleOf(state: Folded): string {
  // The name set (the person's, else the agent's), else the name the agent gave its Mythwright project; never the raw
  // first message, which may carry a person's typing as it came.
  return state.title?.text ?? state.naming?.title ?? UNTITLED;
}
