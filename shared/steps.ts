// The interview's steps and the spec's shape: plain values, shared by the server, the command line and the panel.
// The steps are where the panel shows the interview stands; the agent moves them by its own judgment, in any order.

export interface Step {
  id: string;
  name: string;
}

export const STEPS: readonly Step[] = [
  { id: 'purpose', name: 'Purpose' },
  { id: 'users', name: 'Users' },
  { id: 'must-haves', name: 'Must-haves' },
  { id: 'look-and-feel', name: 'Look and feel' },
  { id: 'platform', name: 'Platform' },
  { id: 'data-and-files', name: 'Data and files' },
  { id: 'confirm', name: 'Confirm' },
];

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** The step a name says: its id, its name in any case and spacing, or the start of one that no other shares. */
export function stepOf(said: string): Step | null {
  const want = slug(said);
  if (!want) return null;
  const exact = STEPS.find((one) => one.id === want || slug(one.name) === want);
  if (exact) return exact;
  const starting = STEPS.filter((one) => one.id.startsWith(want));
  return starting.length === 1 ? starting[0]! : null;
}

export function stepName(id: string): string {
  return STEPS.find((one) => one.id === id)?.name ?? id;
}

export function stepIndex(id: string): number {
  return STEPS.findIndex((one) => one.id === id);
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

/** A heading's words as the spec's sections are compared: small letters and dashes. */
export function sectionSlug(text: string): string {
  return slug(text);
}

/**
 * The step a section of the spec belongs to: the step that feeds it, or for a section no step feeds alone (screens,
 * keys, what is left for later), the step before it in the spec's order. Null for a heading before the first.
 */
export function stepOfSection(heading: string): string | null {
  const at = SPEC_SECTIONS.findIndex((one) => slug(heading).startsWith(slug(one)));
  if (at < 0) return null;
  for (let back = at; back >= 0; back--) {
    const fed = Object.entries(STEP_SECTIONS).find(([, section]) => section === SPEC_SECTIONS[back]);
    if (fed) return fed[0];
  }
  return null;
}

/** The sections a spec has no heading for. A heading counts where it begins with the section's words. */
export function missingSections(markdown: string): string[] {
  const headings = markdown
    .split('\n')
    .filter((line) => /^#{1,4}\s/.test(line))
    .map((line) => slug(line.replace(/^#+\s*/, '')));
  return SPEC_SECTIONS.filter((section) => !headings.some((heading) => heading.startsWith(slug(section))));
}
