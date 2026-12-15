// An interview session as plain values: what is said in it (entries, kept in order in its transcript) and what it
// comes to (`fold`), with the checks each new entry is held to. Pure, so the store, the server, the command line and
// the panel share it, and its cases are tested with no files and no server.

import type { Step } from './steps.ts';
import { DEFAULT_STEPS, FIXED_STEPS, isFixed, newStepId, stepName, stepOf, stepsChange, withFixed } from './steps.ts';
import type { Team } from './team.ts';
import { checkTeam, teamChange, TeamRefused } from './team.ts';
import type { SetupItem } from './setup.ts';
import { checkSetup, setupChange, SetupRefused } from './setup.ts';
import type { Layout } from './layout.ts';
import { layoutChange, readLayout } from './layout.ts';
import type { ColourSet, ThemeColour } from './palette.ts';
import { paletteChange, readColours, readTheme } from './palette.ts';
import type { Profile } from './profile.ts';
import { checkedProfile, saysAnything } from './profile.ts';

/** A file the person attached: kept in the session's files/ folder, where the agent reads it (it runs as them). */
export interface Attached {
  id: string;
  name: string;
  size: number;
  type: string;
  /** Where it is on disk, whole. */
  path: string;
}

/**
 * A service the editor is to connect to (a cloud drive, sign-in, the kind's own services): what it does in the app
 * and what the person must supply to connect it. It ships off until they do. Data only: nothing per service here.
 */
export interface Extension {
  name: string;
  does: string;
  supply: string;
}

/** What was at a pinned spot, as the prototype's helper said: its role, label and text, and a short path. */
export interface Spot {
  role: string;
  label: string;
  text: string;
  path: string;
}

/** What a comment may be pinned to: the prototype, a figure of the spec, or a card of the plan. */
export type PinTarget = 'prototype' | 'figure' | 'plan';

/** A comment pinned to a spot of the prototype, of a spec figure or of a plan's card, with its thread. */
export interface PinFolded {
  id: string;
  number: number;
  target: PinTarget;
  /** The figure's name, or the plan card's id; empty for the prototype. */
  figure: string;
  version: number;
  x: number;
  y: number;
  view: string;
  spot: Spot | null;
  resolved: boolean;
  /** What was said in it, each with the entry it was said in (`seq`: whether the agent has been handed it). */
  thread: { who: 'person' | 'agent'; text: string; at: string; seq?: number }[];
}

export type Said =
  /** A session begun: by the person (a new interview) or as an agent first connects. */
  | { kind: 'started'; from: 'person' | 'system' }
  | { kind: 'connected'; from: 'system'; agent: string }
  /** What the person wants to build, written on the front screen: the purpose question, answered before it is asked. */
  | { kind: 'brief'; from: 'person'; text: string; files?: Attached[]; profile?: Profile }
  /** What the person began with, changed later from the interview so far; `was` is what it said before. */
  | { kind: 'rebrief'; from: 'person'; text: string; files?: Attached[]; was: string }
  /**
   * The session's objectives (its steps), whole: none as it begins; then the list the agent proposes after the first
   * answer, and each revision, the agent's or the person's. A session from before objectives began with the seven.
   */
  | { kind: 'steps'; from: 'person' | 'agent' | 'system'; steps: Step[]; change: string }
  /**
   * A question. `show` is what it shows on its slide, beside its choices: a visual the agent sent
   * (`visual:<name>`) or its prototype (`prototype`, or `prototype#<anchor>`); `shows`, one for each choice (or
   * null), what that choice shows while it is hovered, focused or chosen.
   */
  | { kind: 'ask'; from: 'agent'; id: string; question: string; options: string[]; why: string; multi: boolean; show?: string | null; shows?: (string | null)[] | null }
  /** An open question reworded in place: it keeps its number, and the person's half-written answer. */
  | { kind: 'reword'; from: 'agent'; question: string; text: string; options: string[] | null; why: string | null; show?: string | null; shows?: (string | null)[] | null }
  | { kind: 'answer'; from: 'person'; question: string; chosen: string[]; text: string; skipped: boolean; files?: Attached[] }
  /** An answer the person changed later, from the objective it was asked under; `was` is what it said before. */
  | { kind: 'revise'; from: 'person'; question: string; chosen: string[]; text: string; files?: Attached[]; was: { chosen: string[]; text: string; skipped: boolean } }
  /**
   * An answer the agent finds no longer fits, after the person changed an earlier one: asked again (reworded where
   * `text` or `options` say), its earlier answer kept with the agent's reason. It comes up once no other is open.
   */
  | { kind: 'reask'; from: 'agent'; question: string; why: string; text: string | null; options: string[] | null; was: { chosen: string[]; text: string; skipped: boolean }; show?: string | null; shows?: (string | null)[] | null }
  /** The open question (or one waiting to be asked again) taken back by the agent, with why: it is asked no more. */
  | { kind: 'drop'; from: 'agent'; question: string; why: string }
  /**
   * What the person wrote to the agent. `during` is the question open as they wrote it with no choice pressed: words,
   * which the agent judges before the question is answered (card argofab-29).
   */
  | { kind: 'message'; from: 'person'; text: string; files?: Attached[]; during?: string }
  /** The person's words under the open question (`message`, the message's number), taken by the agent as its answer. */
  | { kind: 'taken'; from: 'agent'; question: string; message: number; text: string; chosen: string[] }
  /** A comment the person pinned to a spot: of the prototype (with the view it showed and what was there), or of a figure. */
  | { kind: 'pin'; from: 'person'; id: string; target: PinTarget; figure: string; version: number; x: number; y: number; view: string; spot: Spot | null; text: string }
  /** What was said in a pin's thread after it: the person, or the agent answering. */
  | { kind: 'pin-reply'; from: 'person' | 'agent'; pin: string; text: string }
  | { kind: 'pin-resolve'; from: 'person'; pin: string; resolved: boolean }
  /** The extensions the person chose, as the agent records them (whole, each time). */
  | { kind: 'extensions'; from: 'agent'; extensions: Extension[] }
  /** A message from the agent; `id` (m1, m2, …) is given by its place among the agent's messages. */
  | { kind: 'say'; from: 'agent'; text: string; id?: string }
  /** A message of the agent's taken back: the panel no longer shows it; the transcript keeps both. */
  | { kind: 'unsay'; from: 'agent'; id: string }
  | { kind: 'note'; from: 'agent'; id: string; step: string; text: string; replaces: string | null }
  | { kind: 'step'; from: 'agent'; step: string }
  /** The spec: its text, and the names of the figures it carries (pictures handed after it, kept with this version). */
  | { kind: 'spec'; from: 'agent'; version: number; text: string; figures?: string[] }
  /** A clickable prototype of the main screen: one self-contained HTML file, versioned as the spec is. */
  | { kind: 'prototype'; from: 'agent'; version: number; html: string; template?: string }
  /**
   * The prototype's layout as the person left it, heard from a template's frame (moon glass's `moonglass:layout`):
   * the layout whole and what changed, in words, for the agent to take into the spec.
   */
  | { kind: 'layout'; from: 'person'; version: number; template: string; layout: Layout; change: string }
  /** The colours the person set on a preview (decision 0040), whole each time, and what changed in words; none is Reset. */
  | { kind: 'palette'; from: 'person'; of: string; version: number; colours: ColourSet[]; change: string }
  /** A theme the person made from a preview's colours as they stood, named, and a choice of the question open then. */
  | { kind: 'theme'; from: 'person'; name: string; of: string; version: number; colours: ThemeColour[]; question: string | null }
  /** The Mythwright project the spec is built in, made for it (decision 0020). */
  | { kind: 'project'; from: 'system'; project: string; name: string }
  /** The project's id and title as the agent names the application, with the plan: `photo-editor`, "Photo editor". */
  | { kind: 'naming'; from: 'agent'; name: string; title: string }
  /** The project's name: the agent's short title, or the person's (its heading, F2), which the agent never overwrites. */
  | { kind: 'title'; from: 'person' | 'agent'; text: string }
  /** The project given its new id in Mythwright (the old answering as an alias): the session follows it. */
  | { kind: 'renamed'; from: 'system'; was: string; project: string }
  /** The draft project taken out of the factory by the person (into its Trash): its plan with it. */
  | { kind: 'forgotten'; from: 'person'; project: string }
  /**
   * The build plan written to the project's board, or changed there, by the agent or by the person through the panel:
   * what it did, and the cards it touched. The cards themselves are Mythwright's; this is the session's record of it.
   */
  | { kind: 'plan'; from: 'person' | 'agent'; version: number; change: string; cards: string[] }
  /** The build team, whole: proposed by the agent, changed by either; the wizard's until the build starts. */
  | { kind: 'team'; from: 'person' | 'agent'; team: Team; change: string }
  /** What Mythwright sets up for the application, whole: proposed by the agent, kept or changed by the person. */
  | { kind: 'setup'; from: 'person' | 'agent'; items: SetupItem[]; change: string }
  /** One thing of the setup set up in Mythwright, as the build starts; not set up again. */
  | { kind: 'set-up'; from: 'system'; name: string }
  /** The build started: the team made in Mythwright and checked there, then the cards that wait on nothing moved to Ready. */
  | { kind: 'building'; from: 'person'; agents: string[]; cards: string[] }
  /** The spec approved, and the prototype shown beside it with it (none in a session from before prototypes). */
  | { kind: 'approved'; from: 'person'; version: number; prototype?: number | null }
  /** Changes asked for; `about` says to which (the spec where a session from before prototypes says nothing). */
  | { kind: 'changes'; from: 'person'; version: number; text: string; about?: About };

/** What a person's changes are about. */
export type About = 'spec' | 'prototype' | 'both';
export const ABOUTS: readonly About[] = ['spec', 'prototype', 'both'];

export type Entry = Said & {
  seq: number;
  at: string;
  /** In an interview held in a channel (decision 0030): the transcript's own number of an entry of its own, and the
   *  channel's message an entry read from there was said in. */
  own?: number;
  message?: string;
};

export interface Question {
  id: string;
  question: string;
  options: string[];
  why: string;
  multi: boolean;
  step: string;
  asked: number;
  answer: { chosen: string[]; text: string; skipped: boolean; seq: number } | null;
  /** What it shows beside its choices, and what each choice shows (see the `ask` entry); none where it shows nothing. */
  show?: string | null;
  shows?: (string | null)[] | null;
  /** Its earlier answers, oldest first: changed by the person, or asked again by the agent with its reason. */
  before?: { chosen: string[]; text: string; skipped: boolean; seq: number; by: 'person' | 'agent'; why: string }[];
  /** Why the agent asked it again, while it waits for its new answer; none otherwise. */
  reasked?: string | null;
  /** Why the agent took it back, unanswered; none otherwise. */
  dropped?: string | null;
  /** The person's last words written under it while it was open with no choice pressed, until it is answered. */
  words?: { text: string; seq: number } | null;
  /** The themes the person made while it was open, each one of its choices after the agent's. */
  themes?: string[];
}

export interface Note {
  id: string;
  step: string;
  text: string;
  seq: number;
}

/** Interviewing; a spec written and waiting for the person; changes asked for; approved, where this version stops. */
export type Phase = 'interview' | 'spec' | 'changes' | 'approved';

export interface Folded {
  /** The interview's steps, in order: the session's own copy. */
  steps: Step[];
  step: string;
  /** The objectives the interview has moved on from: done, wherever they now stand in the list. */
  done: string[];
  /** Every name each objective's id has had, small letters: what was asked under an id later changed still belongs. */
  aliases: Record<string, string>;
  phase: Phase;
  questions: Question[];
  open: Question | null;
  notes: Note[];
  spec: { version: number; text: string; seq: number; figures: string[] } | null;
  /** What the person wrote first, on the front screen, or none; and what it said before each change, oldest first. */
  brief: string | null;
  briefBefore: { text: string; seq: number }[];
  /** Questions asked again while another was open: each comes up in the order it was first asked. */
  queue: string[];
  /** The objectives with a question asked again and not yet answered: reopened, not done. */
  reopened: string[];
  prototype: { version: number; html: string; seq: number; template?: string } | null;
  /** The objectives every interview ends with that the person took away. */
  removedFixed: string[];
  /** The prototype's layout as the person last left it, where it is a template's. */
  layout: { version: number; template: string; layout: Layout; change: string; seq: number } | null;
  /** The colours the person last set on each preview, by what it is (`prototype`, `visual:<name>`); none where never. */
  palettes: Record<string, { version: number; colours: ColourSet[]; seq: number }>;
  approved: number | null;
  /** The prototype's version approved with the spec. */
  approvedPrototype: number | null;
  /** The extensions chosen. */
  extensions: Extension[];
  /** The comments pinned to the prototype, the spec's figures and the plan's cards, with their threads. */
  pins: PinFolded[];
  /** The Mythwright project the spec is built in, once made. */
  project: string | null;
  /** What the agent names the project, or none said. */
  naming: { name: string; title: string } | null;
  /** The project's name and who set it: the agent's short title, or the person's, which wins; none until one is set. */
  title?: { text: string; by: 'person' | 'agent' } | null;
  /** The last change of the build plan, or none yet: its cards are on the project's board. */
  plan: { version: number; seq: number; from: 'person' | 'agent'; change: string } | null;
  /** The build team as it stands, or none yet. */
  team: Team | null;
  /** What Mythwright sets up for the application, or none proposed yet; and the names of those set up. */
  setup: SetupItem[] | null;
  setUp: string[];
  /** When the build was started, and what it started with; none until then. */
  building: { seq: number; at: string; agents: string[]; cards: string[] } | null;
  /** The agent's messages, numbered m1, m2, … by their entries' numbers. */
  says: { id: string; seq: number; text: string }[];
  /** The ids of the agent's messages taken back. */
  unsaid: string[];
  /** The last number given to an entry. */
  last: number;
}

/** The next question asked again, in the order the questions were first asked, taken from the queue; none if none. */
function nextAsked(state: Folded): Question | null {
  const next = state.questions.filter((one) => state.queue.includes(one.id)).sort((a, b) => a.asked - b.asked)[0];
  state.queue = state.queue.filter((one) => one !== next?.id);
  return next ?? null;
}

/** What a session's entries come to. */
export function fold(entries: readonly Entry[]): Folded {
  const state: Folded = { steps: [...DEFAULT_STEPS], step: DEFAULT_STEPS[0]!.id, done: [], aliases: {}, phase: 'interview', questions: [], open: null, notes: [], spec: null, brief: null, briefBefore: [], queue: [], reopened: [], prototype: null, removedFixed: [], layout: null, palettes: {}, approved: null, approvedPrototype: null, extensions: [], pins: [], project: null, naming: null, plan: null, team: null, setup: null, setUp: [], building: null, says: [], unsaid: [], last: 0 };
  // Every name an objective's id has had, so what was done under an id a revision later changed still counts.
  const names = new Map<string, string>(DEFAULT_STEPS.map((one) => [one.id, one.name.toLowerCase()]));
  const left: string[] = [];
  for (const entry of entries) {
    state.last = entry.seq;
    switch (entry.kind) {
      case 'ask': {
        const asked: Question = { id: entry.id, question: entry.question, options: entry.options, why: entry.why, multi: entry.multi, step: state.step, asked: entry.seq, answer: null, before: [], reasked: null, show: entry.show ?? null, shows: entry.shows ?? null };
        state.questions.push(asked);
        state.open = asked;
        break;
      }
      case 'reword': {
        const asked = state.questions.find((one) => one.id === entry.question);
        if (asked) {
          asked.question = entry.text;
          // Other choices let go of the visuals the old ones had; the question's own stays, unless new ones are said.
          if (entry.options && entry.options.join('|') !== asked.options.join('|')) asked.shows = null;
          if (entry.options) asked.options = [...entry.options, ...(asked.themes ?? []).filter((one) => !entry.options!.includes(one))];
          if (entry.why !== null) asked.why = entry.why;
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
        if (entry.options && entry.options.join('|') !== asked.options.join('|')) asked.shows = null;
        if (entry.options) asked.options = entry.options;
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
        state.pins.push({ id: entry.id, number: state.pins.length + 1, target: entry.target, figure: entry.figure, version: entry.version, x: entry.x, y: entry.y, view: entry.view, spot: entry.spot, resolved: false, thread: [{ who: 'person', text: entry.text, at: entry.at, seq: entry.seq }] });
        break;
      case 'pin-reply': {
        const pin = state.pins.find((one) => one.id === entry.pin);
        if (pin) {
          pin.thread.push({ who: entry.from, text: entry.text, at: entry.at, seq: entry.seq });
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
        state.prototype = { version: entry.version, html: entry.html, seq: entry.seq, ...(entry.template ? { template: entry.template } : {}) };
        // A new prototype answers changes asked of it: the spec and it wait on the person again.
        if (state.spec) state.phase = 'spec';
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
  | { kind: 'ask'; question: string; options?: string[]; why?: string; multi?: boolean; show?: string; shows?: (string | null)[] }
  | { kind: 'reword'; question: string; text: string; options?: string[]; why?: string; show?: string; shows?: (string | null)[] }
  | { kind: 'answer'; question: string; chosen?: string[]; text?: string; skipped?: boolean; files?: Attached[] }
  | { kind: 'revise'; question: string; chosen?: string[]; text?: string; files?: Attached[] }
  | { kind: 'brief'; text: string; files?: Attached[]; profile?: { name?: unknown; about?: unknown } }
  | { kind: 'rebrief'; text: string; files?: Attached[] }
  | { kind: 'reask'; question: string; why: string; text?: string; options?: string[]; show?: string; shows?: (string | null)[] }
  | { kind: 'drop'; question: string; why: string }
  | { kind: 'steps'; steps: { id?: string; name: string; learn?: string; group?: string }[]; by?: 'person' | 'agent'; clear?: boolean }
  | { kind: 'message'; text: string; files?: Attached[]; during?: string }
  | { kind: 'taken'; question: string; chosen?: string[] }
  | { kind: 'say'; text: string }
  | { kind: 'unsay'; id: string }
  | { kind: 'extensions'; extensions: { name: string; does?: string; supply?: string }[] }
  | { kind: 'pin'; target: string; figure?: string; version: number; x: number; y: number; view?: string; spot?: Partial<Spot> | null; text: string }
  | { kind: 'pin-reply'; pin: string; text: string; by?: 'person' | 'agent' }
  | { kind: 'pin-resolve'; pin: string; resolved?: boolean }
  | { kind: 'note'; text: string; step?: string; replaces?: string }
  | { kind: 'step'; step: string }
  | { kind: 'spec'; text: string; figures?: string[] }
  | { kind: 'prototype'; html: string; template?: string }
  | { kind: 'layout'; version: number; layout: unknown; before?: unknown }
  | { kind: 'palette'; of: string; version?: number; colours: unknown }
  | { kind: 'theme'; of: string; version?: number; name: string; colours: unknown }
  | { kind: 'project'; project: string; name: string }
  | { kind: 'naming'; name: string; title?: string }
  | { kind: 'title'; text: string; by?: 'person' | 'agent' }
  | { kind: 'renamed'; was: string; project: string }
  | { kind: 'forgotten' }
  | { kind: 'plan'; change: string; cards: string[]; by?: 'person' | 'agent' }
  | { kind: 'team'; members: unknown[]; review?: Record<string, unknown>; by?: 'person' | 'agent' }
  | { kind: 'building'; agents: string[]; cards: string[] }
  | { kind: 'setup'; items: unknown[]; by?: 'person' | 'agent' }
  | { kind: 'set-up'; name: string }
  | { kind: 'approved'; version: number; prototype?: number | null }
  | { kind: 'changes'; version: number; text: string; about?: string };

/** A refusal said as a sentence for whoever asked, with what to do next. */
export class Refused extends Error {}

const MAX_OPTIONS = 12;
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

/**
 * The entry an ask comes to in a session that has folded to `state`, with its id given, or a refusal saying why it
 * cannot be added and what to do instead.
 */
export function admit(state: Folded, asked: Asked): Said {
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
      const options = (asked.options ?? []).map((one) => one.trim()).filter(Boolean);
      if (options.length > MAX_OPTIONS) throw new Refused(`That is ${options.length} choices; give at most ${MAX_OPTIONS}, and let the person say the rest in their own words.`);
      if (new Set(options).size !== options.length) throw new Refused('Two choices say the same thing; give each once.');
      if (asked.multi && options.length < 2) throw new Refused('A question where several may be chosen needs at least two choices.');
      const show = shown(asked.show);
      const shows = asked.shows?.length ? asked.shows.map((one) => shown(one ?? undefined)) : null;
      if (shows && shows.length !== options.length) throw new Refused(`${shows.length} visuals for ${options.length} choices: give one for each choice, or none.`);
      return { kind: 'ask', from: 'agent', id: `q${state.questions.length + 1}`, question, options, why: (asked.why ?? '').trim(), multi: Boolean(asked.multi), ...(show ? { show } : {}), ...(shows && shows.some(Boolean) ? { shows } : {}) };
    }
    case 'reword': {
      asking();
      const open = state.open;
      if (!open || open.id !== String(asked.question ?? '').trim()) throw new Refused(`Only the open question can be reworded${open ? `, which is ${open.id}` : '; none is open'}.`);
      const text = words(asked.text, 'The question');
      const options = asked.options?.length ? asked.options.map((one) => one.trim()).filter(Boolean) : null;
      if (options && options.length > MAX_OPTIONS) throw new Refused(`That is ${options.length} choices; give at most ${MAX_OPTIONS}.`);
      if (options && open.multi && options.length < 2) throw new Refused('A question where several may be chosen needs at least two choices.');
      const visuals = visualsOf(asked.show, asked.shows, (options ?? open.options).length);
      return { kind: 'reword', from: 'agent', question: open.id, text, options, why: asked.why === undefined ? null : asked.why.trim(), ...visuals };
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
      if (!question.multi && chosen.length > 1) throw new Refused('Only one choice may be given to this question.');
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
      const files = attachments(asked.files);
      const text = files && !String(asked.text ?? '').trim() ? '(see what is attached)' : words(asked.text, 'What you want to build');
      return { kind: 'rebrief', from: 'person', text, ...(files ? { files } : {}), was: state.brief };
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
      const options = given.options?.length ? given.options.map((one) => one.trim()).filter(Boolean) : null;
      if (options && options.length > MAX_OPTIONS) throw new Refused(`That is ${options.length} choices; give at most ${MAX_OPTIONS}.`);
      if (options && new Set(options).size !== options.length) throw new Refused('Two choices say the same thing; give each once.');
      if (options && question.multi && options.length < 2) throw new Refused('A question where several may be chosen needs at least two choices.');
      const was = { chosen: question.answer.chosen, text: question.answer.text, skipped: question.answer.skipped };
      const visuals = visualsOf(given.show, given.shows, (options ?? question.options).length);
      return { kind: 'reask', from: 'agent', question: question.id, why, text, options, was, ...visuals };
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
      if (!open.multi && chosen.length > 1) throw new Refused('Only one choice may be given to this question.');
      const text = (asked.text ?? '').trim();
      if (text.length > MAX_TEXT) throw new Refused(`The answer is ${text.length} characters long; keep it under ${MAX_TEXT}.`);
      const skipped = Boolean(asked.skipped);
      const files = attachments(asked.files);
      if (!skipped && !chosen.length && !text && !files) throw new Refused('Choose an answer or write one, attach something, or skip the question.');
      return { kind: 'answer', from: 'person', question: open.id, chosen: skipped ? [] : chosen, text: skipped ? '' : text, skipped, ...(files && !skipped ? { files } : {}) };
    }
    case 'brief':
      if (!begun(state) || purposeAsked(state)) {
        const files = attachments(asked.files);
        // The person's profile as it was when they began: what the agent reads first, kept with what they wrote.
        const profile = asked.profile ? checkedProfile(asked.profile) : null;
        return { kind: 'brief', from: 'person', text: files && !String(asked.text ?? '').trim() ? '(see what is attached)' : words(asked.text, 'What you want to build'), ...(files ? { files } : {}), ...(profile && saysAnything(profile) ? { profile } : {}) };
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
      const files = attachments(asked.files);
      // Words under a question that is no longer open are words all the same: they go, with no question named.
      const during = typeof asked.during === 'string' && state.open?.id === asked.during.trim() ? state.open.id : null;
      return { kind: 'message', from: 'person', text: files && !String(asked.text ?? '').trim() ? '(see what is attached)' : words(asked.text, 'The message'), ...(files ? { files } : {}), ...(during ? { during } : {}) };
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
      if (!open.multi && chosen.length > 1) throw new Refused(`Only one choice may be given to ${open.id}.`);
      return { kind: 'taken', from: 'agent', question: open.id, message: open.words.seq, text: open.words.text, chosen };
    }
    case 'say':
      return { kind: 'say', from: 'agent', text: words(asked.text, 'What you say'), id: `m${state.says.length + 1}` };
    case 'pin': {
      const target = asked.target === 'figure' || asked.target === 'prototype' || asked.target === 'plan' ? asked.target : null;
      if (!target) throw new Refused('A comment is pinned to the prototype, to a figure of the spec or to a card of the plan.');
      // The plan comes after the spec is approved: comments on it are taken then, and only on it.
      if (target !== 'plan') stopped();
      const current = target === 'prototype' ? state.prototype?.version : target === 'plan' ? state.plan?.version : state.spec?.version;
      if (!current) throw new Refused(`There is no ${target === 'figure' ? 'spec' : target} yet to comment on.`);
      const figure = target === 'prototype' ? '' : String(asked.figure ?? '');
      if (target === 'figure' && !(state.spec?.figures ?? []).includes(figure)) throw new Refused(`The spec has no figure "${figure}".`);
      if (target === 'plan' && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(figure)) throw new Refused('A comment on the plan is pinned to one of its cards, by its id.');
      const spotAt = (value: unknown) => Math.max(0, Math.min(1, Number(value) || 0));
      const clean = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const spot = asked.spot ? { role: clean(asked.spot.role), label: clean(asked.spot.label), text: clean(asked.spot.text), path: clean(asked.spot.path) } : null;
      return { kind: 'pin', from: 'person', id: `p${state.pins.length + 1}`, target, figure, version: current, x: spotAt(asked.x), y: spotAt(asked.y), view: clean(asked.view), spot, text: words(asked.text, 'The comment') };
    }
    case 'pin-reply':
    case 'pin-resolve': {
      const pin = state.pins.find((one) => one.id === String(asked.pin ?? '').trim());
      if (!pin) throw new Refused(`There is no pin ${asked.pin}; the pins are ${state.pins.map((one) => one.id).join(', ') || 'none yet'}.`);
      if (asked.kind === 'pin-resolve') return { kind: 'pin-resolve', from: 'person', pin: pin.id, resolved: asked.resolved !== false };
      if (pin.target !== 'plan') stopped();
      return { kind: 'pin-reply', from: asked.by ?? 'person', pin: pin.id, text: words(asked.text, 'What you say in the thread') };
    }
    case 'extensions': {
      stopped();
      const given = Array.isArray(asked.extensions) ? asked.extensions : [];
      if (given.length > MAX_OPTIONS) throw new Refused(`That is ${given.length} extensions; keep them to ${MAX_OPTIONS}.`);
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
      return { kind: 'prototype', from: 'agent', version: (state.prototype?.version ?? 0) + 1, html, ...(template ? { template } : {}) };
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
    case 'palette': {
      stopped();
      const of = String(asked.of ?? '');
      const visual = of.match(/^visual:(.+\.html?)$/i)?.[1];
      if (of !== 'prototype' && !(visual && VISUAL_NAME.test(visual))) throw new Refused('Colours are set on the prototype or on a visual page, as visual:layout.html.');
      if (of === 'prototype' && (!state.prototype || asked.version !== state.prototype.version)) throw new Refused('Those colours are of a prototype that is not the one shown now.');
      const version = of === 'prototype' ? state.prototype!.version : 0;
      let colours: ColourSet[];
      try {
        colours = readColours(asked.colours);
      } catch (error) {
        throw new Refused((error as Error).message);
      }
      // A colour put back to the page's own is not set.
      colours = colours.filter((one) => one.value !== one.was);
      const kept = state.palettes[of];
      const change = paletteChange(kept && kept.version === version ? kept.colours : [], colours);
      if (!change) throw new Refused('The colours are as they were.');
      return { kind: 'palette', from: 'person', of, version, colours, change };
    }
    case 'theme': {
      stopped();
      const of = String(asked.of ?? '');
      if (of !== 'prototype' && !/^visual:.+\.html?$/i.test(of)) throw new Refused('A theme is made from the prototype or a visual page, as visual:layout.html.');
      if (of === 'prototype' && (!state.prototype || asked.version !== state.prototype.version)) throw new Refused('That theme is of a prototype that is not the one shown now.');
      let theme: ReturnType<typeof readTheme>;
      try {
        theme = readTheme(asked.name, asked.colours);
      } catch (error) {
        throw new Refused((error as Error).message);
      }
      const open = state.open && !state.open.answer ? state.open : null;
      if (open?.options.includes(theme.name)) throw new Refused(`"${theme.name}" is a choice already; name the theme otherwise.`);
      return { kind: 'theme', from: 'person', ...theme, of, version: of === 'prototype' ? state.prototype!.version : 0, question: open?.id ?? null };
    }
    case 'project':
      drafting(state);
      if (state.project) throw new Refused(`The spec is built in Mythwright project ${state.project} already.`);
      return { kind: 'project', from: 'system', project: words(asked.project, 'The project', 80), name: words(asked.name, "The project's name", 120) };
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
      planning(state);
      if (state.building) throw new Refused('The build has started: the team is in Mythwright now, and is changed there (its project\'s Team settings).');
      try {
        const team = checkTeam((Array.isArray(asked.members) ? asked.members : []) as Record<string, unknown>[], asked.review ?? {});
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
      if (!state.team) throw new Refused('There is no team yet to build with.');
      return { kind: 'building', from: 'person', agents: asked.agents.map(String), cards: asked.cards.map(String) };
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
      return { kind: 'changes', from: 'person', version: asked.version, text: words(asked.text, 'What to change'), about };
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

/** Every file the person attached in a session, with the entry it came with. */
export function filesOf(entries: readonly Entry[]): (Attached & { seq: number; with: string })[] {
  return entries.flatMap((one) => ('files' in one && one.files ? one.files.map((file) => ({ ...file, seq: one.seq, with: one.kind === 'answer' ? one.question : one.kind })) : []));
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
