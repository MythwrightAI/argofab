// The workspace taking shape before approval (argofab-79): the spec as far as the agent has sent it, a section at a time,
// and the list of what is being made, each thing waiting, being made or done. Plain values and pure functions;
// server/draft.ts keeps the sections, ui/shaping.tsx draws them. Nothing is ticked but what has arrived, and nothing is
// said to be under way but what the agent's own list says it is at.

import { sectionSlug as slugOf, SPEC_SECTIONS } from './steps.ts';
import type { Entry } from './said.ts';
import type { Task } from './waiting.ts';

/** A section of the spec as it was sent: its heading and what is under it. */
export interface Section {
  heading: string;
  text: string;
}

/** What the page is told of the spec before it is whole. */
export interface DraftTold {
  /** The spec's own title, where it has one yet. */
  title: string;
  sections: Section[];
}

/** The pictures a piece of the spec names, by their file names. */
export function figuresIn(text: string): string[] {
  const named = [...text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map((one) => one[1]!).filter((src) => !/^[a-z]+:/i.test(src));
  return [...new Set(named.map((src) => src.split('/').pop()!))];
}

/** A piece of the spec's Markdown as its title and its sections (a `##` heading each, outside code). */
export function sectionsIn(text: string): DraftTold {
  const sections: Section[] = [];
  let title = '';
  let code = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) code = !code;
    const heading = code ? null : line.match(/^##\s+(.+?)\s*#*$/);
    const top = code ? null : line.match(/^#\s+(.+?)\s*#*$/);
    if (heading) sections.push({ heading: heading[1]!, text: '' });
    else if (top && !sections.length) title = top[1]!;
    else if (sections.length) sections.at(-1)!.text += `${line}\n`;
  }
  return { title, sections: sections.map((one) => ({ heading: one.heading, text: one.text.trim() })) };
}

const placeOf = (heading: string) => SPEC_SECTIONS.findIndex((one) => slugOf(heading).startsWith(slugOf(one)));

/** The draft with more sent: a section sent again takes its own place, and all stand in the spec's order. */
export function drafted(was: DraftTold, more: DraftTold): DraftTold {
  const sections = [...was.sections];
  for (const one of more.sections) {
    const at = sections.findIndex((each) => slugOf(each.heading) === slugOf(one.heading));
    if (at < 0) sections.push(one);
    else sections[at] = one;
  }
  const order = (one: Section) => (placeOf(one.heading) < 0 ? SPEC_SECTIONS.length : placeOf(one.heading));
  return { title: more.title || was.title, sections: sections.map((one, at) => ({ one, at })).sort((a, b) => order(a.one) - order(b.one) || a.at - b.at).map(({ one }) => one) };
}

/** The draft as one document, to be read. */
export const draftText = (draft: DraftTold): string => [draft.title && `# ${draft.title}`, ...draft.sections.map((one) => `## ${one.heading}\n\n${one.text}`)].filter(Boolean).join('\n\n');

export type Stands = 'waiting' | 'doing' | 'done';
/** One thing being made: a section of the spec, its pictures, the prototype or the plan. */
export interface Item {
  id: string;
  name: string;
  kind: 'spec' | 'section' | 'figures' | 'prototype' | 'plan';
  stands: Stands;
  /** How far it is, where that is known: "2 of 3", "9 cards". */
  said?: string;
}

export interface Making {
  draft: DraftTold;
  /** The whole spec, once it is written. */
  spec: string | null;
  /** The names of the figures that have arrived. */
  figures: readonly string[];
  /** The prototype was made since the spec was begun. */
  prototype: boolean;
  /** The plan's cards on the board; null before it is drafted. */
  cards: number | null;
  tasks: readonly Task[];
}

/** Whether the agent's line at hand speaks of a thing, by its whole words. */
const speaksOf = (words: string, names: readonly string[]) => names.some((name) => `-${slugOf(words)}-`.includes(`-${slugOf(name)}-`));
const shortOf = (heading: string) => heading.split(/ for | and /)[0]!.trim();

/** The list of what is being made, in the order it is read: the spec's sections, its pictures, the prototype, the plan. */
export function itemsOf({ draft, spec, figures, prototype, cards, tasks }: Making): Item[] {
  const hand = tasks.find((one) => one.state === 'doing')?.words ?? '';
  const whole = spec === null ? null : sectionsIn(spec);
  const there = whole ? whole.sections : draft.sections;
  const names = whole ? there.map((one) => one.heading) : [...SPEC_SECTIONS.map((one) => there.find((each) => placeOf(each.heading) === SPEC_SECTIONS.indexOf(one))?.heading ?? one), ...there.filter((one) => placeOf(one.heading) < 0).map((one) => one.heading)];
  const sections = names.map((name): Item => {
    const done = there.some((one) => one.heading === name);
    return { id: slugOf(name), name, kind: 'section', stands: done ? 'done' : speaksOf(hand, [name, shortOf(name)]) ? 'doing' : 'waiting' };
  });
  const named = figuresIn(there.map((one) => one.text).join('\n'));
  const got = named.filter((one) => figures.includes(one)).length;
  const pictures: Item = { id: 'figures', name: 'Its pictures', kind: 'figures', stands: whole && got === named.length ? 'done' : got || speaksOf(hand, ['figure', 'figures', 'picture', 'pictures', 'shot', 'shots']) ? 'doing' : 'waiting', ...(named.length ? { said: `${got} of ${named.length}` } : {}) };
  const rest: Item[] = [
    { id: 'prototype', name: 'The prototype', kind: 'prototype', stands: prototype ? 'done' : speaksOf(hand, ['prototype']) ? 'doing' : 'waiting' },
    { id: 'plan', name: 'The plan', kind: 'plan', stands: cards !== null ? 'done' : speaksOf(hand, ['plan', 'cards']) ? 'doing' : 'waiting', ...(cards !== null ? { said: `${cards} ${cards === 1 ? 'card' : 'cards'}` } : {}) },
  ];
  // A spec with no pictures has none to wait for.
  return [...sections, ...(whole && !named.length ? [] : [pictures]), ...rest];
}

const SENT = new Set(['answer', 'brief', 'rebrief', 'message']);
/** How long the wait before approval was in one interview, in milliseconds: from what the person sent last before its
 *  first spec to the last of the spec, the prototype and the plan before they said anything more; null where none was. */
export function approvalWait(entries: readonly Pick<Entry, 'kind' | 'at' | 'from'>[]): number | null {
  const spec = entries.findIndex((one) => one.kind === 'spec');
  if (spec < 0) return null;
  const sent = entries.slice(0, spec).findLast((one) => one.from === 'person' && SENT.has(one.kind));
  if (!sent) return null;
  const until = entries.findIndex((one, at) => at > spec && one.from === 'person');
  const made = entries.slice(spec, until < 0 ? undefined : until).findLast((one) => one.from === 'agent' && (one.kind === 'spec' || one.kind === 'prototype' || one.kind === 'plan'))!;
  const ms = Date.parse(made.at) - Date.parse(sent.at);
  return ms > 0 ? ms : null;
}
