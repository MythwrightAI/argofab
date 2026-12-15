// The spec's index, as plain values (argofab-43): its headings in the order the page draws them, nested by level, and
// which of them is in view. Pure, so it is tested without a page; specindex.tsx draws it as the column on Design.

import type { Block } from './blocks.ts';
import { blocks } from './blocks.ts';

/** One heading of the spec: `at` is its place among every heading the page draws, which is how it is found there. */
export interface Heading {
  id: string;
  at: number;
  level: number;
  text: string;
}

/** A line of the index and the headings under it. */
export interface Entry extends Heading {
  children: Entry[];
}

/** Every heading in the order markdown.tsx draws them, those inside a quote or a list's item too. */
function headingsIn(read: Block[], out: Heading[]): Heading[] {
  for (const block of read) {
    if (block.kind === 'heading') out.push({ id: `h${out.length}`, at: out.length, level: block.level, text: plain(block.text) });
    else if (block.kind === 'quote') headingsIn(block.children, out);
    else if (block.kind === 'list') for (const item of block.items) headingsIn(item.children, out);
  }
  return out;
}

/** A heading's words without the marks of bold, italic, code and links. */
export function plain(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/([*_`])(.+?)\1/g, '$2')
    .trim();
}

/**
 * The index of a spec: its headings nested by level. The one first heading of the top level, alone at that level, is
 * the document's title (the project's name, which the column's head says already), and is left out.
 */
export function indexOf(source: string): Entry[] {
  const all = headingsIn(blocks(source), []);
  const top = Math.min(...all.map((one) => one.level));
  const titled = all.length > 1 && all[0]!.level === top && all.filter((one) => one.level === top).length === 1;
  const listed = titled ? all.slice(1) : all;
  const out: Entry[] = [];
  const open: Entry[] = [];
  for (const heading of listed) {
    const entry: Entry = { ...heading, children: [] };
    while (open.length && open.at(-1)!.level >= heading.level) open.pop();
    (open.at(-1)?.children ?? out).push(entry);
    open.push(entry);
  }
  return out;
}

/** Every line of an index, in order. */
export function linesOf(index: Entry[]): Entry[] {
  return index.flatMap((one) => [one, ...linesOf(one.children)]);
}

/**
 * The line in view: the last whose heading's top is at or above `line` (the page's top, under its bar), each top given
 * by its heading's `at`; before any, the first, since that is where the person is.
 */
export function inView(index: Entry[], tops: (number | undefined)[], line: number): string | null {
  const lines = linesOf(index);
  let found = lines[0]?.id ?? null;
  for (const one of lines) {
    const top = tops[one.at];
    if (top === undefined) continue;
    if (top > line) break;
    found = one.id;
  }
  return found;
}
