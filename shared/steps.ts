// The interview's steps and the spec's shape: plain values, shared by the server, the command line and the panel.
// The steps are data the person edits (a table: order, name, what to learn there; decision 0017): each session keeps
// its own copy, starting from the defaults in the data folder's steps.toml, which start from DEFAULT_STEPS. The agent
// runs the interview over them in their order, by its own judgment; the panel shows where it stands.

export interface Step {
  /** Kept as the step is renamed or moved, so what was noted under it stays under it. */
  id: string;
  name: string;
  /** What to learn there: a sentence of guidance the agent reads. */
  learn: string;
  /** One of the objectives every interview ends with, after approval (FIXED_STEPS): the agent may not remove it. */
  fixed?: boolean;
  /** The left column's group it stands in (shared/groups.ts), by name; none: Initial setup, or Build setup if fixed. */
  group?: string;
}

/**
 * The objectives every interview ends with, after the spec, the prototype and the plan are approved (the owner,
 * 2026-12-13: "after approve spec we should set up the agent fleet configuration"): shown dim under the agent's own
 * once it proposes them, live once the spec is approved. The agent may not remove them; the person may.
 */
export const FIXED_STEPS: readonly Step[] = [
  { id: 'fleet', name: 'Agent fleet', learn: 'Which agents build it and how: who is on the team, their roles, routing by kind, how many workers at once, review, the channels.', fixed: true },
  { id: 'plan-review', name: 'Plan', learn: 'The plan drafted with the spec, reviewed with the fleet in mind: who takes which kind of card, what may go at once.', fixed: true },
  { id: 'workspace-setup', name: 'Workspace setup', learn: 'What Mythwright sets up for it: environments, pipelines, the knowledge base.', fixed: true },
  { id: 'start-building', name: 'Start building', learn: 'What happens when the build starts, in a few lines, and the start.', fixed: true },
];

/** Whether an objective is one every interview ends with. */
export function isFixed(id: string | null | undefined): boolean {
  return FIXED_STEPS.some((one) => one.id === id);
}

/**
 * The objectives as shown: the agent's own, then those every interview ends with (but any the person removed), once
 * the agent has proposed its own (decision 0018: no bar before then).
 */
export function withFixed(own: readonly Step[], removed: readonly string[]): Step[] {
  const mine = own.filter((one) => !isFixed(one.id));
  if (!mine.length) return [...own];
  return [...mine, ...FIXED_STEPS.filter((one) => !removed.includes(one.id))];
}

export const DEFAULT_STEPS: readonly Step[] = [
  { id: 'purpose', name: 'Purpose', learn: 'What the application is for, in a sentence, and what it replaces or improves.' },
  { id: 'users', name: 'Users', learn: 'Who uses it, how often, and what they already know.' },
  { id: 'must-haves', name: 'Must-haves', learn: 'What the first version must let a person do; what can wait.' },
  { id: 'look-and-feel', name: 'Look and feel', learn: 'How it should feel to use; how to make its dark and light looks its own (both ship, never one asked for); anything it must or must not resemble.' },
  { id: 'platform', name: 'Platform', learn: 'Desktop, web or both, the systems it runs on, and what it falls back to.' },
  { id: 'data-and-files', name: 'Data and files', learn: 'What it keeps, opens and saves, where, and what it talks to.' },
  { id: 'confirm', name: 'Confirm', learn: 'Play back the whole idea, settle what is open, and agree on the spec.' },
];

/** The default steps, by the name the code has always used for them. */
export const STEPS = DEFAULT_STEPS;

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** The step a name says: its id, its name in any case and spacing, or the start of one that no other shares. */
export function stepOf(said: string, steps: readonly Step[] = DEFAULT_STEPS): Step | null {
  const want = slug(said);
  if (!want) return null;
  const exact = steps.find((one) => one.id === want || slug(one.name) === want);
  if (exact) return exact;
  const starting = steps.filter((one) => one.id.startsWith(want) || slug(one.name).startsWith(want));
  return starting.length === 1 ? starting[0]! : null;
}

export function stepName(id: string, steps: readonly Step[] = DEFAULT_STEPS): string {
  return steps.find((one) => one.id === id)?.name ?? DEFAULT_STEPS.find((one) => one.id === id)?.name ?? id;
}

export function stepIndex(id: string, steps: readonly Step[] = DEFAULT_STEPS): number {
  return steps.findIndex((one) => one.id === id);
}

/** An id for a new step named `name`: its words, made unique among `steps`. */
export function newStepId(name: string, steps: readonly Step[]): string {
  const base = slug(name) || 'step';
  let id = base;
  for (let n = 2; steps.some((one) => one.id === id); n++) id = `${base}-${n}`;
  return id;
}

/** What changed from one list of steps to another, in a few words, for the agent. */
export function stepsChange(was: readonly Step[], now: readonly Step[]): string {
  const said: string[] = [];
  for (const one of now) {
    const before = was.find((old) => old.id === one.id);
    if (!before) said.push(`added "${one.name}"${one.learn ? ` (to learn: ${one.learn})` : ''}`);
    else {
      if (before.name !== one.name) said.push(`renamed "${before.name}" to "${one.name}"`);
      if (before.learn !== one.learn) said.push(`changed what to learn in "${one.name}" to: ${one.learn}`);
    }
  }
  for (const old of was) if (!now.some((one) => one.id === old.id)) said.push(`removed "${old.name}"`);
  const order = (list: readonly Step[]) => list.filter((one) => was.some((o) => o.id === one.id) && now.some((n) => n.id === one.id)).map((one) => one.id).join(',');
  if (order(was) !== order(now)) said.push(`put them in the order ${now.map((one) => one.name).join(', ')}`);
  return said.join('; ') || 'nothing that changes them';
}

/** The spec's sections, in order: the shape AGENT-INSTRUCTIONS.md asks for. */
export const SPEC_SECTIONS: readonly string[] = [
  'What it is',
  'Who it is for',
  'Screens and panels',
  'Must-haves for a first version',
  'Look and feel',
  'Keys and gestures',
  'Platform',
  'Data and files',
  'Extensions',
  'Left for later',
  'Recommended stack',
  'Open questions',
];

/** The spec's section each step feeds: where the step bar beside the spec jumps to. */
export const STEP_SECTIONS: Readonly<Record<string, string>> = {
  purpose: 'What it is',
  users: 'Who it is for',
  'must-haves': 'Must-haves for a first version',
  'look-and-feel': 'Look and feel',
  platform: 'Platform',
  'data-and-files': 'Data and files',
  confirm: 'Recommended stack',
};

/** Whether an objective is the last of the agent's own, where the spec is written and approved. */
export const isApproval = (step: Pick<Step, 'name'> | undefined): boolean => /approve( the)? spec/i.test(step?.name ?? '');

/** A heading's words as the spec's sections are compared: small letters and dashes. */
export function sectionSlug(text: string): string {
  return slug(text);
}

/** The heading a step jumps to in the spec: the section a default step fed, or a section named after a step added. */
export function sectionOfStep(step: Step): string {
  return STEP_SECTIONS[step.id] ?? step.name;
}

/**
 * The step a section of the spec belongs to: a step added by the person whose name it bears, the step that feeds it,
 * or for a section no step feeds alone (screens, keys, what is left for later), the step before it in the spec's
 * order. Null for a heading before the first.
 */
export function stepOfSection(heading: string, steps: readonly Step[] = DEFAULT_STEPS): string | null {
  const added = steps.find((one) => !STEP_SECTIONS[one.id] && slug(heading).startsWith(slug(one.name)));
  if (added) return added.id;
  const at = SPEC_SECTIONS.findIndex((one) => slug(heading).startsWith(slug(one)));
  if (at < 0) return null;
  for (let back = at; back >= 0; back--) {
    const fed = Object.entries(STEP_SECTIONS).find(([, section]) => section === SPEC_SECTIONS[back]);
    if (fed) return fed[0];
  }
  return null;
}

/** The sections a spec has no heading for. A heading counts where it begins with the section's words. */
export function missingSections(markdown: string, steps: readonly Step[] = DEFAULT_STEPS): string[] {
  const headings = markdown
    .split('\n')
    .filter((line) => /^#{1,4}\s/.test(line))
    .map((line) => slug(line.replace(/^#+\s*/, '')));
  void steps;
  return SPEC_SECTIONS.filter((section) => !headings.some((heading) => heading.startsWith(slug(section))));
}
