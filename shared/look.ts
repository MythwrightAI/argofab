// How the panel looks and feels, as values a person may change in a file (`<data>/look.toml`, or in a channel's
// interview the project's file `argofab/look.toml`), taken up at once with no reload (the owner, 2026-12-13: "I expect
// Mythwright to make more convenient where updating a config toml etc file delivers dynamic updates to the
// application"). The defaults are here; the file sets only what it says, each key written there commented out with its
// unit and default. Plain values and pure functions: the keys, the checks, the file written, and the CSS variables.

import { readToml } from './toml.ts';
import { EXAMPLES } from './examples.ts';

type Kind = 'px' | 'number' | 'ms' | 'duration' | 'string' | 'strings' | 'choice';

interface Key {
  key: string;
  kind: Kind;
  /** What it is, for the comment above it. */
  says: string;
  fallback: number | string | string[];
  least?: number;
  most?: number;
  choices?: readonly string[];
  /** The CSS variable it sets on the page's root, where it is one. */
  css?: string;
}

/** Every key, in the order the file says them. */
export const LOOK_KEYS: readonly Key[] = [
  { key: 'first_line_gap', kind: 'px', says: "The least room between the views' pill and the slides' first line", fallback: 64, least: 0, most: 400, css: '--look-first-line-gap' },
  { key: 'first_line_share', kind: 'number', says: "How far down the window the slides' first line stands, in hundredths of its height, where that is lower", fallback: 16, least: 0, most: 50, css: '--look-first-line-share' },
  { key: 'field_gap', kind: 'px', says: 'The room between the bottom of the stage (the slides) and the field under it', fallback: 8, least: 0, most: 120, css: '--look-field-gap' },
  { key: 'chevron_gap', kind: 'px', says: "How far ‹ and › stand outside the widest a slide's content may be", fallback: 14, least: 0, most: 200, css: '--chevron-gap' },
  { key: 'wide', kind: 'px', says: 'The widest a slide\'s content goes (a long list of choices, in columns); ‹ and › stand outside it on every slide', fallback: 1080, least: 480, most: 2400, css: '--slides-max' },
  { key: 'question_size', kind: 'px', says: "The question's type at its largest (it is smaller on a narrow window)", fallback: 28, least: 14, most: 64, css: '--look-q-max' },
  { key: 'cramped_step', kind: 'number', says: 'A question too long for the stage is set this much of its size first (the first fit level)', fallback: 0.86, least: 0.5, most: 1, css: '--look-cramped' },
  { key: 'clamp_lines', kind: 'number', says: "Past that, it is cut to this many lines, with \"more\" (the second fit level)", fallback: 3, least: 1, most: 12, css: '--look-clamp-lines' },
  { key: 'remark_lines', kind: 'number', says: 'A long remark of the agent stands as this many lines, with "more"', fallback: 2, least: 1, most: 12, css: '--look-remark-lines' },
  { key: 'slide_ms', kind: 'ms', says: "How long going from one slide to another takes (the crossfade and its drift)", fallback: 560, least: 0, most: 3000, css: '--look-slide-ms' },
  { key: 'backdrop', kind: 'choice', says: 'What is drawn behind the front screen and the interview, until a browser chooses in Help and settings', fallback: 'bubbles', choices: ['bubbles', 'flowers', 'none'] },
  { key: 'bubbles_density', kind: 'number', says: "How many bubbles, as a share of the number the window's size is given", fallback: 1, least: 0, most: 4 },
  { key: 'bubbles_speed', kind: 'number', says: 'How fast the bubbles drift, as a share', fallback: 1, least: 0, most: 4 },
  { key: 'bubbles_pops', kind: 'number', says: 'How likely a bubble is to pop at the end of its life rather than fade, 0 to 1', fallback: 0.5, least: 0, most: 1 },
  { key: 'flowers_density', kind: 'number', says: "How many petals, as a share of the number the window's size is given", fallback: 1, least: 0, most: 4 },
  { key: 'flowers_speed', kind: 'number', says: 'How fast the petals fall, as a share', fallback: 1, least: 0, most: 4 },
  { key: 'front_line', kind: 'string', says: "The front screen's line (settings.toml's front_line while this is not set)", fallback: 'Describe your next workspace' },
  { key: 'front_examples', kind: 'strings', says: "The examples the front screen's field types out in turn (settings.toml's while this is not set)", fallback: EXAMPLES.map((one) => one.text) },
  { key: 'nudge_after', kind: 'duration', says: 'How long what you sent may sit unread before the nudge, as 45s or 2m (settings.toml\'s while this is not set)', fallback: '45s', least: 1000, most: 3_600_000 },
];

/** The values in use, by key. */
export type Look = Record<string, number | string | string[]>;

/** The defaults, every key. */
export const LOOK_DEFAULTS: Look = Object.fromEntries(LOOK_KEYS.map((one) => [one.key, one.fallback]));

/** A duration as the files write it ("45s", "2m", "500ms"), in milliseconds; null where it is not one. */
export function durationOf(said: string): number | null {
  const found = said.trim().match(/^(\d+(?:\.\d+)?)\s*(ms|s|m)$/);
  if (!found) return null;
  return Math.round(Number(found[1]) * { ms: 1, s: 1000, m: 60_000 }[found[2] as 'ms' | 's' | 'm']);
}

/**
 * What a look.toml sets, each value checked: only the keys it says (the rest are the defaults). A sentence naming the
 * first thing wrong, with the key, what it takes and its default.
 */
export function readLook(text: string, file = 'look.toml'): Partial<Look> {
  const read = readToml(text, file).tables[''] ?? {};
  const out: Partial<Look> = {};
  for (const [key, value] of Object.entries(read)) {
    const known = LOOK_KEYS.find((one) => one.key === key);
    if (!known) throw new Error(`${file}: there is no setting "${key}"; each one it may set is in it, commented out.`);
    const wants = `${file}: ${key} is ${{ px: 'a number of pixels', number: 'a number', ms: 'a number of milliseconds', duration: 'a duration as "45s" or "2m"', string: 'a "string"', strings: 'a list of "strings"', choice: `one of ${known.choices?.map((one) => `"${one}"`).join(', ')}` }[known.kind]}${known.least !== undefined && known.kind !== 'duration' ? ` from ${known.least} to ${known.most}` : ''} (by default ${JSON.stringify(known.fallback)}), not ${JSON.stringify(value)}.`;
    if (known.kind === 'px' || known.kind === 'number' || known.kind === 'ms') {
      if (typeof value !== 'number' || value < known.least! || value > known.most!) throw new Error(wants);
      out[key] = value;
    } else if (known.kind === 'duration') {
      const ms = typeof value === 'string' ? durationOf(value) : null;
      if (ms === null || ms < known.least! || ms > known.most!) throw new Error(wants);
      out[key] = String(value);
    } else if (known.kind === 'strings') {
      if (!Array.isArray(value) || !value.some((one) => one.trim())) throw new Error(wants);
      out[key] = value.map((one) => one.trim()).filter(Boolean);
    } else {
      if (typeof value !== 'string' || (known.kind === 'choice' && !known.choices!.includes(value)) || (known.kind === 'string' && !value.trim())) throw new Error(wants);
      out[key] = value.trim();
    }
  }
  return out;
}

/** Whether a look.toml sets nothing (every line a comment or blank): one that cannot be read sets something. */
export function lookSetsNothing(text: string): boolean {
  return text.split('\n').every((line) => !line.trim() || line.trim().startsWith('#'));
}

/** The file as it is first written: every key commented out, with what it is, its unit and its default. */
export function lookToml(): string {
  const unit = (one: Key) => ({ px: 'pixels', number: '', ms: 'milliseconds', duration: '', string: '', strings: '', choice: '' })[one.kind];
  const value = (one: Key) =>
    Array.isArray(one.fallback) ? `[\n${one.fallback.map((each) => `#   ${JSON.stringify(each)},`).join('\n')}\n# ]` : JSON.stringify(one.fallback);
  return [
    '# How the panel looks and feels. A line set here (the # taken off) is taken up at once by every open panel, with no',
    '# reload; the rest stay as they are by default. A value that is not one keeps the last good file, and Help and',
    '# settings says which line.',
    '',
    ...LOOK_KEYS.flatMap((one) => [`# ${one.says}${unit(one) ? `, in ${unit(one)}` : ''}${one.least !== undefined && one.kind !== 'duration' ? ` (${one.least} to ${one.most})` : ''}.`, `# ${one.key} = ${value(one)}`, '']),
  ].join('\n');
}

/** The CSS variables a look sets on the page's root, with their units. */
export function lookCss(look: Look): Record<string, string> {
  const out: Record<string, string> = {};
  for (const one of LOOK_KEYS) {
    if (!one.css) continue;
    const value = look[one.key] ?? one.fallback;
    out[one.css] = one.kind === 'px' ? `${value}px` : one.kind === 'ms' ? `${value}ms` : one.key === 'first_line_share' ? `${value}vh` : String(value);
  }
  return out;
}
