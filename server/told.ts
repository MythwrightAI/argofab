// What the server tells the page (serve.ts), whole, each time anything changes.

import type { Look } from '../shared/look.ts';
import type { Profile } from '../shared/profile.ts';
import type { BuildTold } from './building.ts';
import type { EngineTold } from './engine.ts';
import type { BlocksRange } from '../shared/blocks.ts';
import type { WorkTold } from '../shared/work.ts';
import type { connectionTold } from './mythwright.ts';
import type { MakingTold } from './progress.ts';
import type { Session } from './store.ts';

/** A Mythwright the person connected, as Help and settings shows it. */
export type ConnectedTold = NonNullable<Awaited<ReturnType<typeof connectionTold>>>;

/** What the page is told, whole, each time anything changes. The agent's `lists`: who says the models it offers, and so
 *  can be asked (argofab-42); null for one whose model is chosen in its own program alone. `offered`: the models are
 *  Mythwright's list for its program and not the agent's own (argofab-60): whose program, what each is called, and which
 *  is the one it says it runs on; `asking` while its program is asked. `cannot`: why it could not switch to the one last asked, in its words. */
export interface Told {
  agent: { name: string; joined: string; model: string; models: string[]; asked: string | null; askedList: boolean; program: string | null; lastListening: string | null; tookOver: string | null; lists: 'agent' | 'mythwright' | null; offered: { by: string; labels: Record<string, string>; using: string | null } | null; asking: boolean; cannot: string | null } | null;
  /** Which build of the page the server serves: a page built before reloads itself when it sees another. */
  build: string;
  /** The agent is waiting on the person (a `wait` is held open). */
  waiting: boolean;
  /** The agent is listening: a `wait` is held open under its credential, or one ended within the grace (its next is
   *  on the way). Inactive otherwise: what the person sends sits unread until the agent runs `wait` again. */
  listening: boolean;
  /** The agent is at work: handed something, or heard from, since it last waited, and not silent for longer than
   *  `working_for` (argofab-39); in a channel, its ⏳ is on something the person said. */
  working: boolean;
  /** How long what the person sent may sit unread before the panel offers a nudge (`nudge_after` in the settings). */
  nudgeAfterMs: number;
  /** The front screen's line and the examples its field types (`front_line`, `front_examples` in the settings). */
  front: { line: string; examples: string[] };
  /** How far the agent has read what the person said: the number of the last entry `wait` handed it; and when. */
  read: number;
  readAt: string | null;
  /** What it last did since, and the list of what it is doing where it says one (argofab-76). */
  progress: MakingTold;
  /** In a channel, what the person said that the agent has its ⏳ on (argofab-31); null where its wait tells. */
  atWork: number[] | null;
  session: (Session & { brief: string }) | null;
  /** How often each figure of the open session has arrived since the server started, by `<version>/<name>`: a figure's
   *  address changes with its own arrivals alone, so one asked for before it arrived (and missed) is asked again, and
   *  none is fetched again as anything else happens (argofab-56). */
  figured: Record<string, number>;
  /** The Mythwright inside this app (decision 0044): its version, and why it cannot run where it cannot; none where the
   *  person connected one of theirs. */
  engine: EngineTold | null;
  /** How many building blocks the plan's top should have, as the person's setting says (decision 0049); null: off. */
  planBlocks: BlocksRange | null;
  /** Background work as it stands and is chosen (argofab-69); null where there is no Mythwright to ask of it. */
  work: WorkTold | null;
  /** From the approved spec on: the Mythwright project and its board as Mythwright says it is. */
  making: BuildTold | null;
  /** Where a new interview is held (`interview` in the settings, decision 0030), and where the open one is: the
   *  Mythwright project and channel of one held in a channel, or none. */
  interview: 'files' | 'channel';
  /** `held`: the person's first message waits for an agent to be in the channel (decision 0031). */
  channel: { project: string; channel: string; held: boolean } | null;
  /** The person's profile (`<data>/profile.toml`, followed as it changes), and why the file is not what is in use. */
  profile: Profile & { problem: string };
  /** How the panel looks and feels: what look.toml sets (the rest are the defaults, shared/look.ts), which file that is
   *  (the data folder's, or in a channel's interview the project's own), and why it is not what is in use. */
  look: { set: Partial<Look>; file: string; problem: string };
}
