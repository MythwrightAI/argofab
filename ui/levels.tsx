// The plan in levels (argofab-89): the big items first, whole in one view and joined by arrows that say how much waits
// across them; then each opened where it stood into a frame of its parts, in the order they can be done; and so on down
// as far as parts have parts. A press on a big item opens it alone, the others small beside it, and a path at the top goes
// back; a press on a card with no parts opens its details in the drawer. The map itself is moon glass's FrameMap, laid out
// by its layLevel and layAlone (its decision 0191, taken from this panel's own): here is what a card and a frame say, and the
// levels' control. The top is the plan's building blocks (argofab-116, decision 0049).
//
// A card dragged onto another makes that one wait on it; with Shift held, it becomes a part of it. Mythwright refuses what
// it does not allow, with its sentence. What is not of the kinds picked is dimmed where it stands.

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { FrameBox as Box } from '../../moonglass/src/preact/index.ts';
import { FrameMap, layAlone, layLevel, levelsOf, Segmented, treeOf } from '../../moonglass/src/preact/index.ts';
import type { Board, PlanCard } from '../shared/plan.ts';
import { columnName, Chips } from './plan.tsx';
import type { Marks } from './plan.tsx';
import { useAsked } from './keys.tsx';
import { animationsOff } from './motion.ts';
import { CHECKPOINT, wouldCircle } from '../shared/plan.ts';
import type { BlocksRange } from '../shared/blocks.ts';
import { blocksShown, blockState, isWorkstream } from '../shared/blocks.ts';

interface Props {
  app: MoonGlass;
  board: Board;
  cards: PlanCard[];
  /** How many building blocks the top should have (decision 0049): a plan written with none, and more cards than the
   *  most, is shown one block for each workstream. */
  range: BlocksRange | null;
  /** Developer tools on: each card says its id in Mythwright. */
  developer?: boolean;
  /** Those not of the kinds picked or the words written: drawn dim where they stand, their lines with them. */
  dim: ReadonlySet<string>;
  marks: Marks;
  open: (id: string) => void;
  /** The card whose details are open: marked, its lines lit, and brought into the room the drawer leaves. */
  opened: string | null;
  act: (body: Record<string, unknown>) => Promise<boolean>;
}

/** Whether the movement is left out: the person asks for less motion, or the tier is the plainest. */
const still = () => animationsOff() || document.documentElement.dataset.tier === 'flat';

/** How many lines words take in so many pixels, in the panel's own type. */
const pen = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
const measured = new Map<string, number>();
function linesOf(words: string, width: number, size: number, weight = 400): number {
  const key = `${size} ${weight} ${width} ${words}`;
  const had = measured.get(key);
  if (had) return had;
  if (!pen) return Math.ceil((words.length * size * 0.56) / width);
  pen.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  let lines = 1;
  let at = 0;
  for (const word of words.split(/\s+/)) {
    const long = pen.measureText(`${word} `).width;
    if (at && at + long > width) (lines += 1), (at = 0);
    at += long;
    while (at > width + 4) (lines += 1), (at -= width);
  }
  measured.set(key, lines);
  return lines;
}

const CARD = 150;
const BIG = 270;
const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;

export function LevelsView({ app, board, cards: given, range, developer = false, dim, marks, open: opens, opened, act }: Props) {
  // The top layer is the plan's building blocks (argofab-116); where it was written with none, its workstreams.
  const { cards, grouped } = useMemo(() => blocksShown(given, range), [given, range]);
  const open = (id: string) => !isWorkstream(id) && opens(id);
  const things = useMemo(() => cards.map((one) => ({ id: one.id, of: one.partOf ?? '', kind: one.kind })), [cards]);
  const links = useMemo(() => cards.flatMap((one) => one.after.map((from) => ({ from, to: one.id, kind: 'waits' }))), [cards]);
  const tree = useMemo(() => treeOf(things), [things]);
  const counts = useMemo(() => levelsOf(things), [things]);
  const [chosen, setLevel] = useState(1);
  const [alone, setAlone] = useState<string | null>(null);
  const level = Math.min(chosen, counts.length);
  const inside = alone && tree.kids(alone).length ? alone : null;
  const byId = useMemo(() => new Map(cards.map((one) => [one.id, one])), [cards]);
  // The room the map has with the drawer shut, so that opening it moves nothing: what is laid fills that.
  const holder = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ width: number; height: number } | undefined>(undefined);
  useLayoutEffect(() => {
    const element = holder.current;
    if (!element) return;
    const read = () => {
      const { clientWidth: width, clientHeight: height } = element;
      if (!width || !height) return;
      const all = width + (parseFloat(getComputedStyle(element).getPropertyValue('--side')) || 0);
      setRoom((was) => (was && was.width === all && was.height === height ? was : { width: all, height }));
    };
    read();
    const sized = new ResizeObserver(read);
    sized.observe(element);
    return () => sized.disconnect();
  }, []);
  const sizes = useMemo(
    () => ({
      room,
      big: (id: string) => {
        const one = byId.get(id)!;
        return { width: BIG, height: Math.max(176, 104 + linesOf(one.title, BIG - 34, 17, 600) * 22 + Math.min(3, one.done ? linesOf(one.done, BIG - 34, 13) : 0) * 19) };
      },
      card: (id: string) => ({ width: CARD, height: Math.max(40, 14 + linesOf(byId.get(id)!.title, CARD - (marks.done.has(id) ? 38 : 22), 12) * 15) + (byId.get(id)!.labels.includes(CHECKPOINT) ? 18 : 0) }),
      small: { width: 176, height: 96 },
      head: 48,
    }),
    [byId, marks, room],
  );
  const laid = useMemo(() => (inside ? layAlone(things, links, inside, sizes) : layLevel(things, links, level, sizes)), [things, links, inside, level, sizes]);
  const view = useRef({ whole: () => {}, scale: 1 });
  const [scale, setScale] = useState(1);
  useAsked('plan-start', () => view.current.whole());
  const title = (id: string) => byId.get(id)?.title ?? id;
  const parts = (id: string) => tree.kids(id);
  const doneOf = (id: string) => parts(id).filter((one) => marks.done.has(one)).length;
  // A block's state in words, by the cards it is made of all the way down, or by where it stands itself.
  const stateOf = (id: string) => {
    const leaves = tree.all(id).filter((one) => !parts(one).length);
    return blockState(leaves.map((one) => byId.get(one)?.status ?? ''), board.columns);
  };
  const canStart = (id: string) => tree.all(id).filter((one) => one !== id && marks.ready.has(one) && !marks.done.has(one)).length;
  const out = () => {
    if (inside) setAlone(tree.within(inside) || null);
    else if (level > 1) setLevel(level - 1);
  };
  const names = Object.fromEntries(counts.map((count, at) => [String(at + 1), `Level ${at + 1} · ${at === 0 ? many(count, 'big item', 'big items') : at === 1 ? many(count, 'part', 'parts') : many(count, 'smaller step', 'smaller steps')}`]));
  const bar = (id: string) => (
    <span class="level-bar" aria-hidden="true">
      <i style={{ width: `${parts(id).length ? (100 * doneOf(id)) / parts(id).length : 0}%` }} />
    </span>
  );
  const face = (box: Box) => {
    const card = byId.get(box.id);
    if (!card) return null;
    const has = parts(box.id).length;
    if (box.as === 'small')
      return (
        <div class="level-small" data-card={box.id}>
          <strong>{card.title}</strong>
          <span class="dim">
            {has ? `${doneOf(box.id)} of ${has} done` : columnName(card.status)}
            {developer && !isWorkstream(box.id) && <code class="level-id"> {box.id}</code>}
          </span>
          {has > 0 && bar(box.id)}
        </div>
      );
    if (box.as === 'big')
      return (
        <div class="level-big" data-card={box.id}>
          <span class="level-state">
            <span class={`level-state-word is-${stateOf(box.id).toLowerCase().replace(/\s+/g, '-')}`}>{stateOf(box.id)}</span>
            {card.milestone && <span class="dim"> · {card.milestone}</span>}
            {developer && !isWorkstream(box.id) && <code class="level-id"> {box.id}</code>}
          </span>
          <strong>{card.title}</strong>
          {card.done && <p>{card.done}</p>}
          {bar(box.id)}
          <span class="level-foot">
            <span>
              {doneOf(box.id)} of {many(has, 'part', 'parts')} done
            </span>
            {canStart(box.id) > 0 ? <span class="level-go">{canStart(box.id)} {marks.readiness}</span> : doneOf(box.id) < has && <span>{card.after.length ? `waits on ${card.after.map(title).join(', ')}` : 'waits'}</span>}
          </span>
        </div>
      );
    const state = marks.done.has(box.id) ? 'is-done' : marks.ready.has(box.id) && card.status === board.columns[0] ? 'is-ready' : card.status !== board.columns[0] ? 'is-doing' : '';
    return (
      <div class={`level-card ${state}`} data-card={box.id}>
        <span>{card.title}</span>
        {card.labels.includes(CHECKPOINT) && <Chips card={card} marks={{ ...marks, critical: new Set(), ready: new Set() }} />}
      </div>
    );
  };
  const says = (box: Box) => {
    const card = byId.get(box.id);
    if (!card) return box.id;
    const has = parts(box.id).length;
    return `${card.title}${has ? `, ${stateOf(box.id).toLowerCase()}, ${has} parts, ${doneOf(box.id)} done: Enter opens it` : `, ${columnName(card.status)}`}${card.after.length ? `, waits on ${card.after.map(title).join(', ')}` : ''}${marks.ready.has(box.id) ? `, ${marks.readiness}` : ''}`;
  };
  const refuses = (from: string, onto: string, shift: boolean) => isWorkstream(from) || isWorkstream(onto) || (shift ? tree.all(from).includes(onto) : Boolean(wouldCircle(board.cards, onto, from)));
  const path = inside ? tree.path(inside) : [];
  return (
    <div class="plan-graph-holder levels">
      <div class="levels-bar">
        <nav class="plan-crumbs" aria-label="Where in the plan">
          <button class={`plan-crumb ${inside ? '' : 'is-here'}`} aria-current={inside ? undefined : 'page'} onClick={() => setAlone(null)}>
            Plan
          </button>
          {path.map((id) => (
            <span key={id} class="plan-crumb-holder">
              <span class="dim" aria-hidden="true">
                ›
              </span>
              <button class={`plan-crumb ${id === inside ? 'is-here' : ''}`} aria-current={id === inside ? 'page' : undefined} onClick={() => setAlone(id)}>
                {title(id)}
              </button>
            </span>
          ))}
          {grouped && !inside && <span class="dim levels-grouped">Its cards are shown by workstream: the plan has no building blocks yet.</span>}
          {inside && !isWorkstream(inside) && (
            <button class="mg-button quiet" onClick={() => open(inside)}>
              Details
            </button>
          )}
        </nav>
        {counts.length > 1 && (
          <Segmented
            label="How far down the plan is opened"
            options={counts.map((_, at) => String(at + 1))}
            value={inside ? '' : String(level)}
            onChange={(next) => {
              setAlone(null);
              setLevel(Number(next));
            }}
            names={names}
          />
        )}
      </div>
      <div class="levels-map" ref={holder}>
        <FrameMap
          app={app}
          laid={laid}
          stand={`${inside ? `alone ${inside}` : `level ${level}`} ${room?.width} ${room?.height}`}
          label={inside ? `${title(inside)}, opened: its ${parts(inside).length} parts` : `The plan, ${names[String(level)] ?? 'its cards'}`}
          card={face}
          frame={(box) => (
            <div class="level-head" data-card={box.id}>
              <strong>{title(box.id)}</strong>
              <span class="dim">
                {doneOf(box.id)} of {parts(box.id).length} done
              </span>
            </div>
          )}
          says={says}
          counts={(link) => (link.pairs.length === 1 ? '1 part waits' : `${link.pairs.length} parts wait`)}
          chosen={opened}
          dim={dim}
          opens={(id) => parts(id).length > 0 && id !== inside}
          onOpen={setAlone}
          onChoose={open}
          onOut={out}
          refuses={refuses}
          onDrop={(from, onto, shift) => {
            const card = byId.get(onto);
            if (!card || isWorkstream(from) || isWorkstream(onto)) return;
            void act(shift ? { id: from, partOf: onto } : { id: onto, after: [...new Set([...card.after, from])] });
          }}
          onView={(now) => {
            view.current = now;
            if (now.scale !== scale) setScale(now.scale);
          }}
          still={still}
        />
        <div class="plan-graph-corner">
          <span class="dim">{Math.round(scale * 100)}%</span>
          <button class="mg-button quiet" onClick={() => view.current.whole()} aria-keyshortcuts="0">
            Whole plan <kbd>0</kbd>
          </button>
        </div>
      </div>
    </div>
  );
}
