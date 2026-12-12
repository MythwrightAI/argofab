// The spec drawn as a readable document: the blocks blocks.ts reads, and bold, italic, code and links within a line.
// It makes Preact elements, never HTML text, so nothing in a spec can run in the page; a link goes only to http or
// https.

import type { ComponentChildren, VNode } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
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

/** Where a figure's picture is served from: a name of the spec's own figures, or nothing (no network: never fetched). */
type Resolve = (src: string) => string | null;
/** Wraps a figure's picture (to pin comments over it, say). */
type Wrap = (src: string, picture: VNode) => VNode;

function Figure({ src, caption, resolve, wrap }: { src: string; caption: string; resolve: Resolve; wrap?: Wrap }) {
  const url = resolve(src);
  const [missing, setMissing] = useState(!url);
  const [open, setOpen] = useState(false);
  useEffect(() => setMissing(!url), [url]);
  const name = src.split('/').pop() ?? src;
  useLayoutEffect(() => {
    if (!open) return;
    const shut = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    window.addEventListener('keydown', shut, true);
    return () => window.removeEventListener('keydown', shut, true);
  }, [open]);
  return (
    <figure class={`figure ${missing ? 'is-missing' : ''}`}>
      {missing || !url ? (
        <div class="figure-missing" role="img" aria-label={`Figure missing: ${name}`}>
          Figure missing: {name}
        </div>
      ) : (
        (wrap ?? ((_: string, picture: VNode) => picture))(
          src,
          <button class="figure-open" type="button" onClick={() => setOpen(true)} aria-label={`See ${caption || name} full size`}>
            <img src={url} alt={caption || name} loading="lazy" onError={() => setMissing(true)} />
          </button>,
        )
      )}
      {caption && <figcaption>{inline(caption)}</figcaption>}
      {open && url && (
        <div class="lightbox" role="dialog" aria-modal="true" aria-label={caption || name} onClick={() => setOpen(false)}>
          <img src={url} alt={caption || name} />
          {caption && <p>{caption}</p>}
        </div>
      )}
    </figure>
  );
}

function draw(block: Block, key: number, resolve: Resolve, wrap?: Wrap): VNode {
  switch (block.kind) {
    case 'figure':
      return <Figure key={key} src={block.src} caption={block.caption} resolve={resolve} wrap={wrap} />;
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
          {item.children.map((child, at) => draw(child, at, resolve, wrap))}
        </li>
      ));
      return block.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>;
    }
    case 'quote':
      return <blockquote key={key}>{block.children.map((child, at) => draw(child, at, resolve, wrap))}</blockquote>;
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

/**
 * A Markdown text drawn as a document. Headings are drawn a level down, so a spec's `#` sits under the page's own.
 * A figure's picture comes from `resolve`; one it cannot serve shows as missing, and nothing is fetched from the web.
 */
export function Markdown({ source, resolve = () => null, wrap }: { source: string; resolve?: Resolve; wrap?: Wrap }) {
  return <div class="doc">{blocks(source).map((block, at) => draw(block, at, resolve, wrap))}</div>;
}
