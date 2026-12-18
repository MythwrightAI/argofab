// A card's details, in the drawer beside the board or the map (chat.tsx): the same card data the board uses (its kind,
// priority, labels, what it must do to be done, what it waits on and what waits on it, its parts and how far they are),
// and what was said about it, newest last, with one box at its foot (argofab-87): what is said there goes on the card in
// Mythwright, where whoever works it reads it, and to the agent, who answers in this thread. Under its details, folded, how
// it is built (built.tsx, argofab-116).

import { useEffect, useRef, useState } from 'preact/hooks';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Board } from '../shared/plan.ts';
import { CHECKPOINT, isCheckpoint } from '../shared/plan.ts';
import type { Attached, PinFolded } from '../shared/session.ts';
import { AgentLine } from './agentline.tsx';
import { HowBuilt } from './built.tsx';
import { useNobody } from './connecting.tsx';
import { useAtWork } from './atwork.ts';
import { keepWords, useWordsKept, wordsOf } from './drafts.ts';
import { FilesOf } from './filesof.tsx';
import type { Told } from './live.ts';
import { goingOn, GoOnButton } from './build.tsx';
import { get, send, upload } from './live.ts';
import type { Marks } from './plan.tsx';
import { columnName } from './plan.tsx';

interface Said {
  who: string;
  body: string;
  at: number;
}

interface CardProps {
  told: Told;
  board: Board;
  marks: Marks;
  id: string;
  edit: (id: string) => void;
  /** A change of the card, written to Mythwright: the sentence it was refused with, or none. */
  act: (body: Record<string, unknown>) => Promise<string>;
}

/** What is said on a card and not yet kept, drawn at once; one of it at a time, by card. */
const sending = new Map<string, string>();
const heard = new Set<() => void>();
const setSending = (card: string, text: string | null) => {
  if (text === null) sending.delete(card);
  else sending.set(card, text);
  heard.forEach((one) => one());
};
function useSending(card: string): string | undefined {
  const [, again] = useState(0);
  useEffect(() => {
    const one = () => again((n) => n + 1);
    heard.add(one);
    return () => void heard.delete(one);
  }, []);
  return sending.get(card);
}

interface Line {
  who: string;
  text: string;
  at: number;
  files?: Attached[];
  seq?: number;
  mine?: boolean;
}

/** What was said about a card: its threads of the session, and what others wrote on the card in Mythwright; what the
 *  person said is in both, and shown once. */
export function saidOn(pins: readonly PinFolded[], comments: readonly Said[], agent: string): Line[] {
  const own: Line[] = pins.flatMap((pin) => pin.thread.map((one) => ({ who: one.who === 'person' ? 'You' : agent, text: one.text, at: Date.parse(one.at), files: one.files, seq: one.seq, mine: one.who === 'person' })));
  const left = own.filter((one) => one.mine).map((one) => one.text.trim());
  const others = comments.filter((one) => {
    const at = left.findIndex((text) => one.body.trim() === text || (one.body.startsWith(text) && one.body.slice(text.length).startsWith(' [attached')));
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
  return [...own, ...others.map((one) => ({ who: one.who, text: one.body, at: one.at }))].sort((one, other) => one.at - other.at);
}

const time = (at: number) => (at ? new Date(at).toLocaleString(undefined, { ...(new Date(at).toDateString() === new Date().toDateString() ? {} : { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' }) : '');

export function Card({ told, board, id, marks, edit, act }: CardProps) {
  const card = board.cards.find((one) => one.id === id);
  const [said, setSaid] = useState<Said[] | null>(null);
  const [refused, setRefused] = useState('');
  const version = told.session!.state.last;
  const pins = told.session!.state.pins.filter((one) => one.target === 'plan' && one.figure === id);
  const going = useSending(id);
  const last = pins.at(-1)?.thread.at(-1);
  const [status] = useAtWork(told, [{ seq: last?.seq ?? 0, answered: last?.who !== 'person' || last.seq === undefined }]);
  const end = useRef<HTMLLIElement>(null);
  const agent = told.agent?.name ?? 'Your agent';
  // What was said on it, read again as the board changes (a comment is an event of the board's project).
  useEffect(() => {
    let gone = false;
    get(`/api/comments/${encodeURIComponent(id)}`)
      .then((answer: { comments?: Said[] }) => !gone && setSaid(answer.comments ?? []))
      .catch(() => !gone && setSaid([]));
    return () => {
      gone = true;
    };
  }, [id, version]);
  if (!card) return null;
  const title = (other: string) => board.cards.find((one) => one.id === other)?.title ?? other;
  const blocking = board.cards.filter((one) => one.after.includes(card.id));
  const parts = marks.parts.get(card.id) ?? [];
  const checkpoint = isCheckpoint(card);
  const lines = saidOn(pins, said ?? [], agent);
  const count = lines.length + (going ? 1 : 0);
  useEffect(() => {
    if (count) end.current?.scrollIntoView({ block: 'nearest' });
  }, [count]);
  return (
    <div class="plan-details-card">
      <h3 class="plan-details-title">{card.title}</h3>
      <p class="dim">
        {card.id} · {columnName(card.status)} · {card.priority}
        {card.milestone ? ` · ${card.milestone}` : ''}
      </p>
      {card.labels.filter((one) => one !== CHECKPOINT).length > 0 && (
        <p class="plan-card-meta">
          {card.labels
            .filter((one) => one !== CHECKPOINT)
            .map((one) => (
              <span key={one} class="plan-label">
                {one}
              </span>
            ))}
        </p>
      )}
      {card.done && (
        <section>
          <h4>Done when</h4>
          <p class="plan-details-text">{card.done}</p>
        </section>
      )}
      {(card.after.length > 0 || blocking.length > 0) && (
        <section>
          {card.after.length > 0 && <p>Waits on {card.after.map(title).join(', ')}.</p>}
          {blocking.length > 0 && <p>{blocking.map((one) => one.title).join(', ')} wait{blocking.length === 1 ? 's' : ''} on it.</p>}
        </section>
      )}
      {card.partOf && <p class="dim">Part of {title(card.partOf)}.</p>}
      {parts.length > 0 && (
        <section>
          <h4>
            Parts <span class="dim">{parts.filter((one) => marks.done.has(one)).length} of {parts.length} done</span>
          </h4>
          <ul class="plan-details-parts">
            {parts.map((one) => (
              <li key={one} class={marks.done.has(one) ? 'is-done' : ''}>
                {title(one)}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div class="plan-details-actions">
        <button class={`mg-button ${checkpoint ? 'primary' : ''}`} aria-pressed={checkpoint} onClick={() => void act({ id: card.id, labels: checkpoint ? card.labels.filter((one) => one !== CHECKPOINT) : [...card.labels, CHECKPOINT] }).then(setRefused)} title="A checkpoint: you see a prototype here before work goes past it (Alt+K)">
          {checkpoint ? 'A checkpoint' : 'Mark as a checkpoint'}
        </button>
        <button class="mg-button quiet" onClick={() => edit(card.id)}>
          Edit
        </button>
        {goingOn(told)?.id === `card:${card.id}` && <GoOnButton told={told} />}
      </div>
      {refused && (
        <p class="error" role="alert">
          {refused}
        </p>
      )}
      <HowBuilt told={told} id={card.id} />
      <section class="plan-details-said">
        <h4>Said about it</h4>
        {said === null && !lines.length ? (
          <p class="dim">Reading…</p>
        ) : count ? (
          <ol class="plan-details-comments">
            {lines.map((one, index) => (
              <li key={`${one.at}-${index}`} ref={index === lines.length - 1 && !going ? end : undefined}>
                <p class="plan-details-who">
                  {one.who} <span class="dim">{[time(one.at), one === lines.findLast((each) => each.seq !== undefined) ? (status?.words ?? '') : ''].filter(Boolean).join(' · ')}</span>
                </p>
                <p class="plan-details-text">{one.text}</p>
                {one.files?.length ? <FilesOf session={told.session!.id} files={one.files} /> : null}
              </li>
            ))}
            {going !== undefined && (
              <li class="is-sending" ref={end}>
                <p class="plan-details-who">
                  You <span class="dim">Sending…</span>
                </p>
                <p class="plan-details-text">{going}</p>
              </li>
            )}
          </ol>
        ) : (
          <p class="dim">Nothing yet.</p>
        )}
      </section>
    </div>
  );
}

/** The one box on a card: on the card in Mythwright, and to the agent, who answers over it. */
export function CardFoot({ told, id }: { told: Told; id: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const key = `card:${id}`;
  useWordsKept(holder, key, true);
  const { end, lines, onKeyDownCapture } = useNobody(holder, told);
  return (
    <div class="side-box is-foot connects" ref={holder} onKeyDownCapture={onKeyDownCapture}>
      <AgentLine />
      <Composer
        label="Say something about this card"
        placeholder="Say something about this card"
        rows={5}
        initial={wordsOf(key)}
        onText={(text) => keepWords(key, text)}
        clearAtOnce
        end={end}
        onSend={async ({ text, files }) => {
          setSending(id, text || files.map((one) => one.name).join(', '));
          try {
            await send('/api/comment', { id, body: text, files: await Promise.all(files.map(upload)) });
            return true;
          } catch (failed) {
            return (failed as Error).message;
          } finally {
            setSending(id, null);
          }
        }}
      />
      {lines}
    </div>
  );
}
