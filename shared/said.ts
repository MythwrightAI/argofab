// What is said in an interview session (its entries, as its transcript keeps them) and what they come to, as types:
// session.ts folds the one into the other and checks each new one.

import type { ChoiceGroup } from './choices.ts';
import type { Service } from './services.ts';
import type { Dead, Try } from './tries.ts';
import type { Step } from './steps.ts';
import type { Team } from './team.ts';
import type { SetupItem } from './setup.ts';
import type { Layout } from './layout.ts';
import type { ColourSet, ThemeColour } from './palette.ts';
import type { Profile } from './profile.ts';
import type { Tour } from '../../moonglass/src/core/tour.ts';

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

/** What a comment may be pinned to: the prototype, a figure of the spec, words of it, or a card of the plan. */
export type PinTarget = 'prototype' | 'figure' | 'words' | 'plan';

/** Words of the spec a comment is on (argofab-86): what they say, a few words either side of them and the headings over
 *  them. Found again by these as the spec is written anew, never by a place. */
export interface Quoted {
  quote: string;
  before: string;
  after: string;
  under: string[];
}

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
  /** An area's width and height, fractions of the surface as x and y are (argofab-46); none for a spot. */
  w?: number;
  h?: number;
  view: string;
  spot: Spot | null;
  /** In an area of the prototype: the elements wholly or mostly inside it, the largest first. */
  inside?: Spot[];
  /** The words it is on, where it is on words of the spec. */
  quoted?: Quoted;
  resolved: boolean;
  /** What was said in it, each with the entry it was said in (`seq`: whether the agent has been handed it). */
  thread: { who: 'person' | 'agent'; text: string; at: string; seq?: number; files?: Attached[] }[];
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
  | { kind: 'ask'; from: 'agent'; id: string; question: string; options: string[]; why: string; multi: boolean; /** Its choices under headings, where they are (argofab-14). */ groups?: ChoiceGroup[]; /** The choices that stand alone, taken without the others (argofab-75). */ alone?: string[]; show?: string | null; shows?: (string | null)[] | null; /** A card for each service the person named, its choices what each could do (argofab-77). */ services?: Service[] }
  /** An open question reworded in place: it keeps its number, and the person's half-written answer. */
  | { kind: 'reword'; from: 'agent'; question: string; text: string; options: string[] | null; groups?: ChoiceGroup[]; why: string | null; /** Asked of several from now on; left out where that is as it was. */ multi?: boolean; alone?: string[]; show?: string | null; shows?: (string | null)[] | null }
  | { kind: 'answer'; from: 'person'; question: string; chosen: string[]; text: string; skipped: boolean; files?: Attached[] }
  /** An answer the person changed later, from the objective it was asked under; `was` is what it said before. */
  | { kind: 'revise'; from: 'person'; question: string; chosen: string[]; text: string; files?: Attached[]; was: { chosen: string[]; text: string; skipped: boolean } }
  /**
   * An answer the agent finds no longer fits, after the person changed an earlier one: asked again (reworded where
   * `text` or `options` say), its earlier answer kept with the agent's reason. It comes up once no other is open.
   */
  | { kind: 'reask'; from: 'agent'; question: string; why: string; text: string | null; options: string[] | null; groups?: ChoiceGroup[]; /** As of `reword`. */ multi?: boolean; was: { chosen: string[]; text: string; skipped: boolean }; show?: string | null; shows?: (string | null)[] | null }
  /** The open question (or one waiting to be asked again) taken back by the agent, with why: it is asked no more. */
  | { kind: 'drop'; from: 'agent'; question: string; why: string }
  /**
   * What the person wrote to the agent. `during` is the question open as they wrote it with no choice pressed: words,
   * which the agent judges before the question is answered (card argofab-29).
   */
  | { kind: 'message'; from: 'person'; text: string; files?: Attached[]; during?: string; /** Where they were as they said it, from beside a view (argofab-88): "the plan's board". */ where?: string }
  /** The person's words under the open question (`message`, the message's number), taken by the agent as its answer. */
  | { kind: 'taken'; from: 'agent'; question: string; message: number; text: string; chosen: string[] }
  /** A comment the person pinned to a spot: of the prototype (with the view it showed and what was there), or of a figure. */
  | { kind: 'pin'; from: 'person'; id: string; target: PinTarget; figure: string; version: number; x: number; y: number; w?: number; h?: number; view: string; spot: Spot | null; inside?: Spot[]; quoted?: Quoted; text: string; files?: Attached[] }
  /** What was said in a pin's thread after it: the person, or the agent answering. */
  | { kind: 'pin-reply'; from: 'person' | 'agent'; pin: string; text: string; files?: Attached[] }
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
  | { kind: 'prototype'; from: 'agent'; version: number; html: string; template?: string; options?: string }
  /** A played simulation of a version of the prototype (argofab-49): moon glass's tour, steps through it as the person would use it. */
  | { kind: 'simulation'; from: 'agent'; version: number; tour: Tour }
  /** What can be done in a version of the prototype, as the agent tried it, and what is only shown (argofab-81). */
  | { kind: 'tries'; from: 'agent'; version: number; tries: Try[] }
  /** The panel pressed the controls of a copy of a version: how many, and those nothing came of. */
  /** `took`: the controls whose press took the keyboard from the person, which the panel gave back: a fault of ours. */
  | { kind: 'pressed'; from: 'system'; version: number; pressed: number; dead: Dead[]; took?: string[] }
  /** The person played a version's simulation: to its end, or left at a step (from 0) of how many. */
  | { kind: 'played'; from: 'person'; version: number; how: 'done' | 'left'; step: number; of: number }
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
  /** The person asks the agent to run on another of the models it offers (argofab-27), or, `model` empty, which it offers (argofab-42); `was` the one it ran on. */
  | { kind: 'model'; from: 'person'; model: string; was: string; /** What its program calls it, where Mythwright listed it and not the agent (argofab-60). */ listed?: string }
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
  /** The build started: the team made in Mythwright and checked there, then the whole plan set going (argofab-130): each
   *  card moved to where the team takes it but the epics and what a gate holds. */
  | { kind: 'building'; from: 'person'; agents: string[]; cards: string[]; /** Where it waits for the person, said in words: `the checkpoint X`, `the end of Y`. */ waits?: string[] }
  /** Cards the panel moved to be worked after the build started: added since, let go by a gate, or an epic done. */
  | { kind: 'released'; from: 'system'; cards: string[]; done?: string[] }
  /** The person went on from a gate, a checkpoint (`card:<id>`) or the end of a milestone (`milestone:<name>`). */
  | { kind: 'went-on'; from: 'person'; gate: string; name: string }
  /** The spec approved, and the prototype shown beside it with it (none in a session from before prototypes). */
  | { kind: 'approved'; from: 'person'; version: number; prototype?: number | null }
  /** Changes asked for, a list of one or more (`items`; `text` says them whole); `parts` says what they are about, or
   *  `about` in a session from before the drawer (the spec, where it says nothing). */
  | { kind: 'changes'; from: 'person'; version: number; text: string; about?: About; parts?: ('spec' | 'prototype' | 'plan')[]; items?: string[]; files?: Attached[] };

/** What a person's changes are about. */
export type About = 'spec' | 'prototype' | 'both';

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
  /** Its choices under headings (argofab-14); those in none stand in no group. None where none are. */
  groups?: ChoiceGroup[] | null;
  /** Its choices that stand alone (argofab-75). */
  alone?: string[];
  step: string;
  asked: number;
  answer: { chosen: string[]; text: string; skipped: boolean; seq: number } | null;
  /** What it shows beside its choices, and what each choice shows (see the `ask` entry); none where it shows nothing. */
  show?: string | null;
  shows?: (string | null)[] | null;
  /** The services it is about, a card each, its choices theirs (argofab-77). */
  services?: Service[] | null;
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

/** Interviewing; a spec written and waiting for the person; changes asked for; approved, from where the build is planned and made. */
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
  /** The prototype shown; from a template, its id and the options it was written with (argofab-35). */
  prototype: { version: number; html: string; seq: number; template?: string; options?: string } | null;
  /** Each version's simulation, the last the agent wrote for it, by the prototype's version (argofab-49). */
  simulations: Record<string, Tour>;
  /** What can be tried in each version of the prototype, by its number, and the controls of it that do nothing. */
  tries: Record<string, Try[]>;
  pressed: Record<string, { pressed: number; dead: Dead[] }>;
  /** Each time the person played one: its version, how it ended and where. */
  played: { version: number; how: 'done' | 'left'; step: number; of: number; seq: number }[];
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
  /** The gates the person went on from (argofab-130). */
  passed: string[];
  /** The agent's messages, numbered m1, m2, … by their entries' numbers. */
  says: { id: string; seq: number; text: string }[];
  /** The ids of the agent's messages taken back. */
  unsaid: string[];
  /** The last number given to an entry. */
  last: number;
}
