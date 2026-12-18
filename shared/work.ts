// Background work in plain words (argofab-69): what Mythwright says is at work, as a person reads it, and which of the
// three choices stands. Paused is what Mythwright says and nothing else, so whoever stopped the work (this panel, another
// window, `mw work stop`) is shown the same; On and Quiet are the person's choice, which the panel keeps, since Quiet is
// a lease of ten minutes there that an app asks for again while it is in use. Never Mythwright's own words here.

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
}

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const counted = (count: number, one: string, more: string) => `${NUMBERS[count] ?? count} ${count === 1 ? one : more}`;
const AGENT = /^(\S+) is working(?: on \S+)?$/;

/** What runs: the agents working, each counted once, and the rest as steps of the build. */
export function itemsOf(standings: readonly Standing[]): WorkItem[] {
  const said = standings.flatMap((one) => [...one.at_work.cut, ...one.at_work.finishes]);
  const agents = new Set(said.flatMap((one) => one.match(AGENT)?.[1] ?? []));
  const steps = said.filter((one) => !AGENT.test(one)).length;
  return [
    ...(agents.size ? [{ id: 'agents', name: `${counted(agents.size, 'agent', 'agents')} working` }] : []),
    ...(steps ? [{ id: 'steps', name: steps === 1 ? 'A step of the build' : `${counted(steps, 'step', 'steps')} of the build` }] : []),
  ];
}

/** Whether a project's work is stopped, or is being. */
export const isHeld = (one: Standing) => one.state === 'stopped' || one.state === 'stopping';

/** How it all stands: paused where every project is, else what the person chose. */
export function workOf(standings: readonly Standing[], kept: WorkKept): Omit<WorkTold, 'can' | 'page'> {
  const paused = standings.length > 0 && standings.every(isHeld);
  const items = itemsOf(standings);
  return { choice: paused ? 'paused' : kept, finishing: paused && items.length > 0, items };
}

/** The three choices and the line under each. The panel knows that it is in use, not that the computer is. */
export function choiceWords(app: string, finishing: boolean): Record<WorkChoice, { name: string; said: string }> {
  return {
    on: { name: 'On', said: 'Runs whenever there is something to do.' },
    quiet: { name: 'Quiet while I work', said: `Turned down while you are using ${app}, and goes on in full once you stop.` },
    paused: { name: 'Paused', said: finishing ? 'What was begun is being finished; nothing new begins.' : 'Nothing new begins until you turn it on again.' },
  };
}
