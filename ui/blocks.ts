// A small reader of the Markdown an agent writes, into blocks: headings, paragraphs, lists nested by indent, quotes,
// fenced code, tables and rules. Pure, so it is tested without a page; markdown.tsx draws the blocks.

export type Block =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: { text: string; children: Block[] }[] }
  | { kind: 'quote'; children: Block[] }
  | { kind: 'code'; text: string }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'rule' }
  /** A picture on a line of its own, `![caption](src)`: drawn at the column's width with its caption beneath. */
  | { kind: 'figure'; src: string; caption: string };

/** A figure on a line of its own: `![caption](src)`, or `![caption](src "title")` (the title then is the caption). */
export const FIGURE = /^\s*!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"([^"]*)")?\s*\)\s*$/;

const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const indentOf = (line: string) => line.match(/^\s*/)![0].replace(/\t/g, '  ').length;
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((one) => one.trim());

/** Reads lines into blocks. */
export function blocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const out: Block[] = [];
  let at = 0;
  while (at < lines.length) {
    const line = lines[at]!;
    if (!line.trim()) {
      at++;
      continue;
    }
    const fence = line.match(/^\s*(```|~~~)/);
    if (fence) {
      const body: string[] = [];
      at++;
      while (at < lines.length && !lines[at]!.trim().startsWith(fence[1]!)) body.push(lines[at++]!);
      at++;
      out.push({ kind: 'code', text: body.join('\n') });
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      out.push({ kind: 'heading', level: heading[1]!.length, text: heading[2]! });
      at++;
      continue;
    }
    const figure = line.match(FIGURE);
    if (figure) {
      out.push({ kind: 'figure', src: figure[2]!, caption: (figure[3] ?? figure[1] ?? '').trim() });
      at++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push({ kind: 'rule' });
      at++;
      continue;
    }
    if (/^\s*>/.test(line)) {
      const body: string[] = [];
      while (at < lines.length && /^\s*>/.test(lines[at]!)) body.push(lines[at++]!.replace(/^\s*>\s?/, ''));
      out.push({ kind: 'quote', children: blocks(body.join('\n')) });
      continue;
    }
    if (line.includes('|') && at + 1 < lines.length && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(lines[at + 1]!)) {
      const head = cells(line);
      const rows: string[][] = [];
      at += 2;
      while (at < lines.length && lines[at]!.includes('|') && lines[at]!.trim()) rows.push(cells(lines[at++]!));
      out.push({ kind: 'table', head, rows });
      continue;
    }
    if (ITEM.test(line)) {
      const [list, after] = listAt(lines, at);
      out.push(list);
      at = after;
      continue;
    }
    const body: string[] = [];
    while (at < lines.length && lines[at]!.trim() && !/^(#{1,6}\s|\s*>|\s*```|\s*~~~)/.test(lines[at]!) && !ITEM.test(lines[at]!) && !FIGURE.test(lines[at]!)) body.push(lines[at++]!.trim());
    out.push({ kind: 'paragraph', text: body.join(' ') });
  }
  return out;
}

/** A list from line `start`, its items' deeper lines read as their own blocks; the list and the line after it. */
function listAt(lines: string[], start: number): [Block, number] {
  const first = lines[start]!.match(ITEM)!;
  const base = indentOf(first[1]!);
  const ordered = /\d/.test(first[2]!);
  const items: { text: string; children: Block[] }[] = [];
  let at = start;
  while (at < lines.length) {
    const line = lines[at]!;
    const item = line.match(ITEM);
    if (item && indentOf(item[1]!) === base) {
      const text = [item[3]!];
      const deeper: string[] = [];
      at++;
      while (at < lines.length) {
        const next = lines[at]!;
        if (!next.trim()) {
          const resumes = lines.slice(at + 1).find((one) => one.trim());
          if (!resumes || indentOf(resumes) <= base) break;
          deeper.push('');
          at++;
          continue;
        }
        if (indentOf(next) <= base) break;
        if (!deeper.length && !ITEM.test(next)) text.push(next.trim());
        else deeper.push(next.slice(Math.min(indentOf(next), base + 2)));
        at++;
      }
      items.push({ text: text.join(' '), children: blocks(deeper.join('\n')) });
      continue;
    }
    break;
  }
  return [{ kind: 'list', ordered, items }, at];
}
