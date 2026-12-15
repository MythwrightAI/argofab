// What can really be done in the prototype (argofab-81): the spec's must-haves as a list of things to do, each tried by
// the agent in the page it wrote, or shown only, with why. Plain values and pure functions; ui/tries.tsx draws them. A
// must-have the list leaves out is said to be missing, and so is a control that does nothing when it is pressed.

import { sectionsIn } from './shaping.ts';
import { sectionSlug } from './steps.ts';

export interface Try {
  what: string;
  /** It works from start to finish; else it is only shown, and `why` says why. */
  works: boolean;
  /** Where in the page it is: a selector, or several with >> between them, each pressed but the last, which is shown. */
  at?: string;
  why?: string;
}

/** A control pressed with nothing coming of it. */
export interface Dead {
  label: string;
  path: string;
}

export const MOST_TRIES = 40;
export class TriesRefused extends Error {}

/** A list as the command takes it, a line each: "works | Run a kernel | #run" or "shown | Read its counters | why". */
export function triesIn(text: string): Try[] {
  const lines = text.split('\n').map((one) => one.trim()).filter(Boolean);
  return triesOf(
    lines.map((line) => {
      const [how, what, ...rest] = line.split('|').map((one) => one.trim());
      const more = rest.join(' | ');
      return { what, works: how?.toLowerCase() === 'works' ? true : how?.toLowerCase() === 'shown' ? false : undefined, ...(how?.toLowerCase() === 'works' ? { at: more } : { why: more }) };
    }),
  );
}

/** A list held to its shape; the first thing wrong, as a sentence. */
export function triesOf(rows: unknown): Try[] {
  if (!Array.isArray(rows) || !rows.length) throw new TriesRefused('A list of what can be tried is its lines: "works | what can be done | where it is in the page", or "shown | what is only shown | why".');
  if (rows.length > MOST_TRIES) throw new TriesRefused(`That is ${rows.length} lines; keep it to ${MOST_TRIES}, the must-haves and what the person would look for.`);
  return rows.map((row) => {
    const said = (row ?? {}) as Partial<Try>;
    const what = String(said.what ?? '').replace(/\s+/g, ' ').trim();
    const at = String(said.at ?? '').trim();
    const why = String(said.why ?? '').replace(/\s+/g, ' ').trim();
    if (!what || typeof said.works !== 'boolean') throw new TriesRefused(`"${what || JSON.stringify(row)}" is not a line of it: "works | what can be done | where it is in the page", or "shown | what is only shown | why".`);
    if (what.length > 140 || why.length > 240 || at.length > 300) throw new TriesRefused(`"${what.slice(0, 40)}…" is too long: what is done in under 140 characters, and why in under 240.`);
    if (!said.works && !why) throw new TriesRefused(`"${what}" is only shown: say why, as "shown | ${what} | <why>".`);
    return said.works ? { what, works: true, ...(at ? { at } : {}) } : { what, works: false, why };
  });
}

/** The spec's must-haves: the items of its list under that heading, in their own words. */
export function mustHaves(spec: string): string[] {
  const under = sectionsIn(spec).sections.find((one) => sectionSlug(one.heading).startsWith('must-haves'))?.text ?? '';
  return under.split('\n').flatMap((line) => line.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/)?.[1] ?? []).map((one) => one.replace(/[*_`]/g, '').trim()).filter(Boolean);
}

const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'as', 'it', 'its', 'is', 'with', 'for', 'by', 'at', 'from', 'each', 'every', 'one', 'that', 'you', 'your', 'can', 'be']);
const wordsOf = (text: string) => new Set(sectionSlug(text).split('-').filter((one) => one && !SMALL.has(one)).map((one) => one.replace(/(ing|es|ed|s)$/, '')));

/** The must-haves no line of the list speaks of: fewer than half of their words are in any one of them. */
export function leftOut(spec: string, tries: readonly Pick<Try, 'what'>[]): string[] {
  const said = tries.map((one) => wordsOf(one.what));
  return mustHaves(spec).filter((one) => {
    const words = [...wordsOf(one.split(/[:.;(]/)[0]!)];
    return words.length > 0 && !said.some((there) => words.filter((word) => there.has(word)).length * 2 >= words.length);
  });
}

/** Controls that did nothing, held to their shape as the page says them. */
export function deadOf(given: unknown): Dead[] {
  if (!Array.isArray(given)) return [];
  return given.slice(0, 40).flatMap((one: unknown) => {
    const said = (one ?? {}) as Partial<Dead>;
    const label = String(said.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const path = String(said.path ?? '').trim().slice(0, 200);
    return label || path ? [{ label, path }] : [];
  });
}

/** What the agent is told of them, as a sentence; nothing where every control does something. */
export function deadSaid(version: number, pressed: number, dead: readonly Dead[]): string {
  if (!dead.length) return '';
  return `In prototype version ${version}, ${dead.length} of the ${pressed} controls pressed did nothing that can be seen: ${dead.map((one) => `${one.label ? `"${one.label}"` : 'one with no name'} (${one.path})`).join('; ')}. Make each do what it says, or take it out, in the next version.`;
}
