// How the panel looks and feels, as values a person may change in a file (`<data>/look.toml`, or in a channel's
// interview the project's file `argofab/look.toml`), taken up at once with no reload (the owner, 2026-12-13: "I expect
// Mythwright to make more convenient where updating a config toml etc file delivers dynamic updates to the
// application"). The defaults are here; the file sets only what it says, each key written there commented out with its
// unit and default. Plain values and pure functions: the keys, the checks, the file written, and the layout tokens of
// moon glass each sets (`app.tokens`), which put them on the page.

import { cssLengthRefusal } from '../../moonglass/src/core/tokens.ts';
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
  /** A `px` key whose token takes a length written in CSS as well (moon glass's `lengths`), checked as the kit checks it. */
  lengths?: boolean;
  choices?: readonly string[];
  /**
   * The layout token of moon glass it sets (`app.tokens`, its decision 0052), where it is one: the kit's own, or
   * the panel's (OWN_TOKENS). The token puts it on the page's root, its CSS variable read by the stylesheet.
   */
  token?: string;
  /** A backdrop's setting: its token is set while this scene is the one drawn. */
  scene?: 'bubbles' | 'flowers';
}

/** Every key, in the order the file says them. */
export const LOOK_KEYS: readonly Key[] = [
  { key: 'first_line_gap', kind: 'px', says: "The least room between the views' pill and the slides' first line, up to which a slide grows from the composer", fallback: 28, least: 0, most: 400, token: 'stage-first-gap' },
  { key: 'first_line_share', kind: 'number', says: "How far down the window the slides' first line stands, in hundredths of its height, where that is lower", fallback: 0, least: 0, most: 50, token: 'stage-first-share' },
  { key: 'field_gap', kind: 'px', says: 'The room between the bottom of the stage (the slides) and the field under it', fallback: 8, least: 0, most: 120, token: 'stage-field-gap' },
  { key: 'chevron_gap', kind: 'px', says: "How far ‹ and › stand outside the field's left and right edges", fallback: 26, least: 0, most: 200, token: 'chevron-gap' },
  { key: 'chevron_rise', kind: 'px', says: "How far over the field's top line the middles of ‹ and › stand", fallback: 24, least: -40, most: 120, token: 'chevron-rise' },
  { key: 'wide', kind: 'px', says: 'The widest a slide\'s content goes (a long list of choices, in columns)', fallback: 1080, least: 480, most: 2400, token: 'content-width' },
  { key: 'tab_gap', kind: 'px', says: 'The room between the tabs of the views (Chat, Design, Prototype, Plan, Team); a narrow window has less', fallback: 8, least: 0, most: 60, token: 'tab-gap' },
  { key: 'page_margin', kind: 'px', lengths: true, says: "The page's margin outside the slides' ‹ and ›, and either side of their foot, as wide as the front screen's", fallback: 'clamp(18px, 3vw, 40px)', least: 0, most: 400, token: 'page-margin' },
  { key: 'question_size', kind: 'px', says: "The question's type at its largest (it is smaller on a narrow window)", fallback: 28, least: 14, most: 64, token: 'display-max' },
  { key: 'question_smallest', kind: 'px', says: "The question's type at its smallest, on a narrow window", fallback: 22, least: 10, most: 64, token: 'display-min' },
  { key: 'question_base', kind: 'px', says: "The question's type before its share of the window's width is added, between its smallest and largest", fallback: 16, least: 0, most: 64, token: 'display-base' },
  { key: 'question_share', kind: 'number', says: "How much the question's type grows with the window's width, in hundredths of it", fallback: 0.9, least: 0, most: 10, token: 'display-vw' },
  { key: 'cramped_step', kind: 'number', says: 'A question too long for the stage is set this much of its size first (the first fit level)', fallback: 0.86, least: 0.5, most: 1, token: 'fit-cramped' },
  { key: 'clamp_lines', kind: 'number', says: "Past that, it is cut to this many lines, with \"more\" (the second fit level)", fallback: 3, least: 1, most: 12, token: 'fit-lines' },
  { key: 'remark_lines', kind: 'number', says: 'A long remark of the agent stands as this many lines, with "more"', fallback: 2, least: 1, most: 12, token: 'clamp-lines' },
  { key: 'slide_ms', kind: 'ms', says: "How long going from one slide to another takes (the crossfade and its drift)", fallback: 560, least: 0, most: 3000, token: 'slide-ms' },
  { key: 'preview_tallest', kind: 'px', says: 'The tallest the picture beside a question is drawn, where the window has the room', fallback: 520, least: 120, most: 1600, token: 'preview-tallest' },
  { key: 'preview_room', kind: 'number', says: 'How much further down than on the front screen the field stands through the interview, the same on every slide, to give a picture beside a question that room, in hundredths of the window\'s height', fallback: 4, least: 0, most: 40, token: 'preview-room' },
  { key: 'preview_choices', kind: 'number', says: 'The widest the choices beside a picture are, in hundredths of the row; they are as narrow as their words allow, and the picture takes the rest', fallback: 26, least: 10, most: 60, token: 'preview-choices' },
  { key: 'preview_after', kind: 'ms', says: 'How long the pointer rests on a choice before its picture is shown beside the choices; crossing one on the way to the picture shows nothing new', fallback: 120, least: 0, most: 1000, token: 'preview-after' },
  { key: 'backdrop', kind: 'choice', says: 'What is drawn behind the front screen and the interview, until a browser chooses in Help and settings', fallback: 'bubbles', choices: ['bubbles', 'flowers', 'snow', 'rain', 'none'], token: 'backdrop' },
  { key: 'simulation', kind: 'choice', says: 'When a simulation of the prototype is ready: ask whether to see it, always play it, or never (▶ Play simulation plays it whenever), until a browser chooses in Help and settings', fallback: 'ask', choices: ['ask', 'always', 'never'], token: 'simulation' },
  { key: 'bubbles_density', kind: 'number', scene: 'bubbles', token: 'backdrop-density', says: "How many bubbles, as a share of the number the window's size is given", fallback: 1, least: 0, most: 4 },
  { key: 'bubbles_speed', kind: 'number', scene: 'bubbles', token: 'backdrop-speed', says: 'How fast the bubbles drift, as a share', fallback: 1, least: 0, most: 4 },
  { key: 'bubbles_pops', kind: 'number', scene: 'bubbles', token: 'backdrop-pops', says: 'How likely a bubble is to pop at the end of its life rather than fade, 0 to 1', fallback: 0.5, least: 0, most: 1 },
  { key: 'flowers_density', kind: 'number', scene: 'flowers', token: 'backdrop-density', says: "How many petals, as a share of the number the window's size is given", fallback: 1, least: 0, most: 4 },
  { key: 'flowers_speed', kind: 'number', scene: 'flowers', token: 'backdrop-speed', says: 'How fast the petals fall, as a share', fallback: 1, least: 0, most: 4 },
  { key: 'front_line', kind: 'string', says: "The front screen's line (settings.toml's front_line while this is not set)", fallback: 'Describe your next workspace', token: 'front-line' },
  { key: 'front_examples', kind: 'strings', says: "The examples the front screen's field types out in turn (settings.toml's while this is not set)", fallback: EXAMPLES.map((one) => one.text), token: 'front-examples' },
  { key: 'front_foot_gap', kind: 'px', says: "On the front screen, the room between the column's project name and Help and settings under it", fallback: 18, least: 0, most: 200, token: 'front-foot-gap' },
  { key: 'nudge_after', kind: 'duration', says: 'How long what you sent may sit unread before the nudge, as 45s or 2m (settings.toml\'s while this is not set)', fallback: '45s', least: 1000, most: 3_600_000, token: 'nudge-after' },
  { key: 'slow_after', kind: 'duration', says: 'How long your agent may have read what you wrote, with no word of its own, before the panel says how long it has been at it, as 60s or 2m', fallback: '60s', least: 1000, most: 3_600_000, token: 'slow-after' },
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
    const wants = `${file}: ${key} is ${{ px: known.lengths ? 'a number of pixels, or a length written in CSS as "clamp(18px, 3vw, 40px)",' : 'a number of pixels', number: 'a number', ms: 'a number of milliseconds', duration: 'a duration as "45s" or "2m"', string: 'a "string"', strings: 'a list of "strings"', choice: `one of ${known.choices?.map((one) => `"${one}"`).join(', ')}` }[known.kind]}${known.least !== undefined && known.kind !== 'duration' ? ` from ${known.least} to ${known.most}` : ''} (by default ${JSON.stringify(known.fallback)}), not ${JSON.stringify(value)}.`;
    if (known.lengths && typeof value === 'string') {
      const why = cssLengthRefusal(value);
      if (why) throw new Error(`${wants.slice(0, -1)}: ${why}`);
      out[key] = value.trim();
    } else if (known.kind === 'px' || known.kind === 'number' || known.kind === 'ms') {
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
  const unit = (one: Key) => ({ px: one.lengths ? 'pixels or a length written in CSS' : 'pixels', number: '', ms: 'milliseconds', duration: '', string: '', strings: '', choice: '' })[one.kind];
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

/**
 * The panel's own tokens beside the kit's (`app.tokens.define`), each read by the page from the tokens: the nudge's
 * wait, the front screen's line and examples, the room above its column's foot (a CSS variable), and the backdrop
 * chosen.
 */
export const OWN_TOKENS = [
  { id: 'preview-tallest', kind: 'px', says: 'The tallest the picture beside a question is drawn', init: 520, least: 120, most: 1600, css: '--look-preview-tallest' },
  { id: 'preview-room', kind: 'number', says: 'How much further down than on the front screen the field stands through the interview, in hundredths of the window', init: 4, least: 0, most: 40, css: '--look-preview-room' },
  { id: 'preview-choices', kind: 'number', says: 'The widest the choices beside a picture are, in hundredths of the row', init: 26, least: 10, most: 60, css: '--look-preview-choices' },
  { id: 'slow-after', kind: 'ms', says: 'How long the agent may be at what was written with no word before that is said', init: 60_000, least: 1000, most: 3_600_000 },
  { id: 'preview-after', kind: 'ms', says: 'How long the pointer rests on a choice before its picture is shown', init: 120, least: 0, most: 1000 },
  { id: 'nudge-after', kind: 'ms', says: 'How long what the person sent may sit unread before the nudge', init: 45_000, least: 1000, most: 3_600_000 },
  { id: 'front-line', kind: 'text', says: "The front screen's line", init: 'Describe your next workspace', most: 400 },
  { id: 'front-examples', kind: 'list', says: "The examples the front screen's field types out in turn", init: EXAMPLES.map((one) => one.text), least: 1, longest: 400 },
  { id: 'backdrop', kind: 'choice', says: 'What is drawn behind the front screen and the interview, until a browser chooses', init: 'bubbles', choices: ['bubbles', 'flowers', 'snow', 'rain', 'none'] },
  { id: 'simulation', kind: 'choice', says: 'What is done when a simulation of the prototype is ready, until a browser chooses', init: 'ask', choices: ['ask', 'always', 'never'] },
  { id: 'tab-gap', kind: 'px', says: 'The room between the tabs of the views', init: 8, least: 0, most: 60, css: '--look-tab-gap' },
  { id: 'front-foot-gap', kind: 'px', says: "On the front screen, the room between the column's project name and Help and settings", init: 18, least: 0, most: 200, css: '--look-front-foot-gap' },
  { id: 'chevron-rise', kind: 'px', says: "How far over the field's top line the middles of ‹ and › stand", init: 24, least: -40, most: 120, css: '--look-chevron-rise' },
  { id: 'chevron-gap', kind: 'px', says: "How far ‹ and › stand outside the field's left and right edges", init: 26, least: 0, most: 200, css: '--look-chevron-gap' },
] as const;

/** What the server says of the front screen and the nudge, look.toml's over settings.toml's. */
export interface LookSaid {
  nudgeAfterMs?: number;
  front?: { line?: string; examples?: readonly string[] } | null;
}

/**
 * The tokens a look sets, by token: every key, a backdrop's settings only while its scene is drawn (`scene`), and the
 * nudge's wait and the front screen's words as the server says them (look.toml's over settings.toml's). Applied whole,
 * so a key taken out of the file goes back to its default.
 */
export function lookTokens(look: Look, scene: string, said: LookSaid = {}): Record<string, number | string | readonly string[]> {
  const out: Record<string, number | string | readonly string[]> = {};
  for (const one of LOOK_KEYS) {
    if (!one.token || (one.scene && one.scene !== scene)) continue;
    const value = look[one.key] ?? one.fallback;
    if (one.kind === 'duration') out[one.token] = (one.key === 'nudge_after' ? said.nudgeAfterMs : undefined) ?? durationOf(String(value)) ?? durationOf(String(one.fallback))!;
    else if (one.key === 'front_line') out[one.token] = said.front?.line ?? String(value);
    else if (one.key === 'front_examples') out[one.token] = said.front?.examples ?? (value as string[]);
    else if (one.kind === 'choice' || one.kind === 'string' || one.kind === 'strings') out[one.token] = value as string | string[];
    else if (one.lengths && typeof value === 'string') out[one.token] = value;
    else out[one.token] = Number(value);
  }
  return out;
}
