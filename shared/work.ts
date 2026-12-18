// Background work in plain words (argofab-69): what Mythwright says is at work, as a person reads it, and which of the
// three choices stands. Paused is what Mythwright says and nothing else, so whoever stopped the work (this panel, another
// window, `mw work stop`) is shown the same; On and Quiet are the person's choice, which the panel keeps, since Quiet is
// a lease of ten minutes there that an app asks for again while it is in use. Never Mythwright's own words here.
// And how the build of the interview open now stands (argofab-101): stopped or not, and how many are at work on it.

export type WorkChoice = 'on' | 'quiet' | 'paused';
/** What the panel keeps of it (`background` in settings.toml). */
export type WorkKept = 'on' | 'quiet';
export const WORK_CHOICES: readonly WorkChoice[] = ['on', 'quiet', 'paused'];

/** How one project's work stands, as `GET /api/work` answers. */
export interface Standing {
  project: string;
  /** `on`, `quiet`, `stopping`, `stopped` or `starting`. */
  state: string;
  /** What is at work, each a sentence: what a stop would cut, and what it lets finish first. */
  at_work: { cut: readonly string[]; finishes: readonly string[] };
  quiet: unknown;
  stopped: unknown;
}

export interface WorkItem {
  id: string;
  name: string;
}

/** What the page is told. `can` is false where this Mythwright has no way to turn work down. */
export interface WorkTold {
  can: boolean;
  choice: WorkChoice;
  /** Paused, with what was at work still being finished. */
  finishing: boolean;
  items: WorkItem[];
  /** The project's page in a Mythwright the person connected; null in the panel's own, where they are not signed in. */
  page: string | null;
  /** How this interview's own build stands; null where Mythwright does not say (no project yet, or no pause there). */
  build: BuildStands | null;
}

export interface BuildStands {
  stopped: boolean;
  /** Stopped, with something that may not be cut half way still being finished. */
  ending: boolean;
  /** The agents at work on it. */
  atWork: number;
}

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const counted = (count: number, one: string, more: string) => `${NUMBERS[count] ?? count} ${count === 1 ? one : more}`;
const AGENT = /^(\S+) is working(?: on \S+)?$/;

const saidOf = (standings: readonly Standing[]) => standings.flatMap((one) => [...one.at_work.cut, ...one.at_work.finishes]);
const agentsIn = (said: readonly string[]) => new Set(said.flatMap((one) => one.match(AGENT)?.[1] ?? []));

/** What runs: the agents working, each counted once, and the rest as steps of the build. */
export function itemsOf(standings: readonly Standing[]): WorkItem[] {
  const said = saidOf(standings);
  const agents = agentsIn(said);
  const steps = said.filter((one) => !AGENT.test(one)).length;
  return [
    ...(agents.size ? [{ id: 'agents', name: `${counted(agents.size, 'agent', 'agents')} working` }] : []),
    ...(steps ? [{ id: 'steps', name: steps === 1 ? 'A step of the build' : `${counted(steps, 'step', 'steps')} of the build` }] : []),
  ];
}

/** Whether a project's work is stopped, or is being. */
export const isHeld = (one: Standing) => one.state === 'stopped' || one.state === 'stopping';

/** How it all stands: paused where every project is, else what the person chose. */
export function workOf(standings: readonly Standing[], kept: WorkKept): Omit<WorkTold, 'can' | 'page' | 'build'> {
  const paused = standings.length > 0 && standings.every(isHeld);
  const items = itemsOf(standings);
  return { choice: paused ? 'paused' : kept, finishing: paused && items.length > 0, items };
}

/** How one project's build stands, as its button reads it. */
export const buildStands = (one: Standing): BuildStands => ({ stopped: isHeld(one), ending: one.state === 'stopping', atWork: agentsIn(saidOf([one])).size });

/** What is said beside Build's button once it was pressed: who is at work, or how far it was when it stopped. */
export function buildSaid(stands: BuildStands | null, far: { done: number; of: number } | null): string {
  if (!stands) return 'Building';
  if (stands.ending) return 'Stopping';
  if (stands.stopped) return far ? `Stopped, ${far.done} of ${far.of} done` : 'Stopped';
  return `Building, ${stands.atWork || 'none'} at work`;
}

/** The three choices and the line under each. The panel knows that it is in use, not that the computer is. */
export function choiceWords(app: string, finishing: boolean): Record<WorkChoice, { name: string; said: string }> {
  return {
    on: { name: 'On', said: 'Runs whenever there is something to do.' },
    quiet: { name: 'Quiet while I work', said: `Turned down while you are using ${app}, and goes on in full once you stop.` },
    paused: { name: 'Paused', said: finishing ? 'What was begun is being finished; nothing new begins.' : 'Nothing new begins until you turn it on again.' },
  };
}
