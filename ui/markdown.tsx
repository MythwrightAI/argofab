// The spec drawn as a readable document: the blocks blocks.ts reads, and bold, italic, code and links within a line.
// It makes Preact elements, never HTML text, so nothing in a spec can run in the page; a link goes only to http or
// https.

import type { ComponentChildren, VNode } from 'preact';
import type { Block } from './blocks.ts';
import { blocks } from './blocks.ts';
import { sectionSlug } from '../shared/steps.ts';

const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*|__[^_]+__)|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)|(\[[^\]]+\]\([^)\s]+\))/;

/** Bold, italic, code and links within a line. */
export function inline(text: string): ComponentChildren[] {
  const out: ComponentChildren[] = [];
  let rest = text;
  while (rest) {
    const found = rest.match(INLINE);
    if (!found || found.index === undefined) {
      out.push(rest);
      break;
    }
    if (found.index) out.push(rest.slice(0, found.index));
    const [all, code, bold, italic, link] = found;
    if (code) out.push(<code>{code.slice(1, -1)}</code>);
    else if (bold) out.push(<strong>{inline(bold.slice(2, -2))}</strong>);
    else if (italic) out.push(<em>{inline(italic.slice(1, -1))}</em>);
    else if (link) {
      const [, label, href] = link.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)!;
      out.push(/^https?:\/\//.test(href!) ? <a href={href} target="_blank" rel="noreferrer noopener">{inline(label!)}</a> : <span>{inline(label!)}</span>);
    }
    rest = rest.slice(found.index + all.length);
  }
  return out;
}

function draw(block: Block, key: number): VNode {
  switch (block.kind) {
    case 'heading': {
      const Tag = `h${Math.min(6, block.level + 1)}` as 'h2';
      return (
        <Tag key={key} data-section={sectionSlug(block.text)}>
          {inline(block.text)}
        </Tag>
      );
    }
    case 'paragraph':
      return <p key={key}>{inline(block.text)}</p>;
    case 'list': {
      const items = block.items.map((item, at) => (
        <li key={at}>
          {inline(item.text)}
          {item.children.map(draw)}
        </li>
      ));
      return block.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>;
    }
    case 'quote':
      return <blockquote key={key}>{block.children.map(draw)}</blockquote>;
    case 'code':
      return (
        <pre key={key}>
          <code>{block.text}</code>
        </pre>
      );
    case 'table':
      return (
        <table key={key}>
          <thead>
            <tr>{block.head.map((one, at) => <th key={at}>{inline(one)}</th>)}</tr>
          </thead>
          <tbody>
            {block.rows.map((row, at) => (
              <tr key={at}>{row.map((one, column) => <td key={column}>{inline(one)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      );
    case 'rule':
      return <hr key={key} />;
  }
}

/** A Markdown text drawn as a document. Headings are drawn a level down, so a spec's `#` sits under the page's own. */
export function Markdown({ source }: { source: string }) {
  return <div class="doc">{blocks(source).map(draw)}</div>;
}
