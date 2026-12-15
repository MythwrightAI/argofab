// The column on Design (argofab-43): the spec's index, its headings nested by level in moon glass's Outline, the one in
// view marked by one mark that glides to the next as the page scrolls; a press, or Enter on the keys, scrolls to it. The
// objectives are Chat's: a quiet line under the project's name leads back there. Narrow, where the column folds to one
// line, that line lists the headings.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Folded } from '../shared/session.ts';
import type { OutlineNode, OutlineSource } from '../../moonglass/src/preact/index.ts';
import { Outline } from '../../moonglass/src/preact/index.ts';
import { ColumnFoot, ObjectivesLine, ProjectHead } from './column.tsx';
import type { Entry } from './contents.ts';
import { linesOf } from './contents.ts';

const LABEL = "The spec's index";

export function SpecIndex({ state, index, viewing, jump }: { state: Folded; index: Entry[]; viewing: string | null; jump: (id: string) => void }) {
  const lines = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const [closed, setClosed] = useState<string[]>([]);
  // The keyboard's line: the one in view, until the person moves it, and the one in view again once that changes.
  const [moved, setMoved] = useState<{ id: string | null; under: string | null } | null>(null);
  const cursor = moved && moved.under === viewing ? moved.id : viewing;
  const nodeOf = (entry: Entry): OutlineNode => ({ id: entry.id, name: entry.text, state: entry.id === viewing ? ['in-view'] : [], children: entry.children.length ? entry.children.map(nodeOf) : undefined });
  const source: OutlineSource = { nodes: () => index.map(nodeOf) };
  const branches = linesOf(index).filter((one) => one.children.length).map((one) => one.id);
  // The mark stands on the line in view and glides to the next (at once with animations off or at the flat tier: its
  // style sheet's). Put in the outline's tree as moon glass's own marks are, and measured as drawn after every change,
  // since a fold moves the lines under it; while Design is not shown nothing is drawn to measure, so it is measured
  // again as the column is drawn once more (a ResizeObserver, told, never looking).
  const seen = useRef(viewing);
  seen.current = viewing;
  const place = useRef(() => {});
  place.current = () => {
    const at = mark.current;
    const tree = lines.current?.querySelector<HTMLElement>('.mg-outline-tree');
    const id = seen.current;
    const line = id ? tree?.querySelector<HTMLElement>(`.mg-outline-line[data-line="${CSS.escape(id)}"]`) : null;
    if (!at) return;
    if (!tree || !line) {
      at.hidden = true;
      return;
    }
    if (!line.offsetHeight) return;
    if (at.parentElement !== tree) tree.append(at);
    const first = at.hidden;
    at.hidden = false;
    if (first) at.dataset.still = '';
    at.style.transform = `translateY(${line.offsetTop}px)`;
    at.style.height = `${line.offsetHeight}px`;
    if (first) requestAnimationFrame(() => delete at.dataset.still);
  };
  useLayoutEffect(() => {
    const at = Object.assign(document.createElement('span'), { className: 'spec-index-mark', hidden: true });
    at.setAttribute('aria-hidden', 'true');
    mark.current = at;
    const drawn = typeof ResizeObserver === 'function' ? new ResizeObserver(() => place.current()) : null;
    if (lines.current) drawn?.observe(lines.current);
    return () => {
      drawn?.disconnect();
      at.remove();
    };
  }, []);
  useLayoutEffect(() => place.current());
  return (
    <nav class="steprail spec-index" aria-label={LABEL}>
      <ProjectHead state={state} />
      <div class="column-head spec-index-back">
        <ObjectivesLine />
      </div>
      <div class="steprail-lines" ref={lines}>
        <Outline
          source={source}
          label={LABEL}
          show={{ tools: false, pinned: false, recents: false }}
          expanded={branches.filter((one) => !closed.includes(one))}
          onExpanded={(open) => setClosed(branches.filter((one) => !open.includes(one)))}
          current={viewing}
          cursor={cursor}
          onCursor={(id) => setMoved({ id, under: viewing })}
          sideKeys="branches"
          branchClick="open"
          cursorMark="ring"
          onOpen={(node) => jump(node.id)}
        />
      </div>
      <label class="steprail-compact">
        <span>Section</span>
        <select value={viewing ?? ''} onChange={(event) => jump((event.target as HTMLSelectElement).value)} aria-label={`${LABEL}: go to a section`}>
          {linesOf(index).map((one) => (
            <option key={one.id} value={one.id}>
              {' '.repeat(Math.max(0, one.level - (index[0]?.level ?? one.level)) * 2)}
              {one.text}
            </option>
          ))}
        </select>
      </label>
      <ColumnFoot />
    </nav>
  );
}
