// A card's details, beside the board or the graph: the same card data the board uses (its kind, priority, labels,
// what it must do to be done, what it waits on and what waits on it, its parts and how far they are), what was said on
// it (Mythwright's own comments, which whoever works the card reads), and the person's ways to change it: a comment
// on the card, a word to their agent naming the card (the composer), marking it a checkpoint ("show me a prototype
// here"), going into its parts, or editing it whole.

import { useEffect, useRef, useState } from 'preact/hooks';
import { Composer, Drawer } from '../../moonglass/src/preact/index.ts';
import type { Board } from '../shared/plan.ts';
import { CHECKPOINT, isCheckpoint } from '../shared/plan.ts';
import { get, send, upload } from './live.ts';
import type { Marks } from './plan.tsx';
import { Chips, columnName } from './plan.tsx';

interface Said {
  who: string;
  body: string;
  at: number;
}

interface DetailsProps {
  board: Board;
  marks: Marks;
  close: () => void;
  edit: (id: string) => void;
  act: (body: Record<string, unknown>) => Promise<boolean>;
  version: number;
}

/**
 * The drawer a card opens in: moon glass's, beside the board or the map, which go on being used. It slides in from the
 * right edge and out again; another card pressed while it is open changes what it says, with no second slide, and as it
 * leaves it keeps the card it had.
 */
export function Details({ id, ...rest }: DetailsProps & { id: string | null }) {
  const { board, marks, close } = rest;
  const there = id !== null && board.cards.some((one) => one.id === id);
  const last = useRef(id);
  if (there) last.current = id;
  const card = board.cards.find((one) => one.id === last.current);
  return (
    <Drawer open={there} onClose={close} label="card's details" side="right" modal={false} size="min(392px, calc(100vw - 24px))" class="view-drawer plan-details" header={card && <Chips card={card} marks={marks} />}>
      {card && <Card key={card.id} {...rest} id={card.id} />}
    </Drawer>
  );
}

function Card({ board, id, marks, edit, act, version }: DetailsProps & { id: string }) {
  const card = board.cards.find((one) => one.id === id);
  const [said, setSaid] = useState<Said[] | null>(null);
  const [comment, setComment] = useState('');
  const [note, setNote] = useState('');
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
  const post = async () => {
    if (!comment.trim()) return;
    try {
      await send('/api/comment', { id: card.id, body: comment });
      setComment('');
      setNote('Said on the card, in Mythwright; your agent is told.');
    } catch (failed) {
      setNote((failed as Error).message);
    }
  };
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
        <button class={`mg-button ${checkpoint ? 'primary' : ''}`} aria-pressed={checkpoint} onClick={() => void act({ id: card.id, labels: checkpoint ? card.labels.filter((one) => one !== CHECKPOINT) : [...card.labels, CHECKPOINT] })} title="A checkpoint: you see a prototype here before work goes past it (Alt+K)">
          {checkpoint ? 'A checkpoint' : 'Mark as a checkpoint'}
        </button>
        <button class="mg-button quiet" onClick={() => edit(card.id)}>
          Edit
        </button>
      </div>
      <section class="plan-details-said">
        <h4>Said on the card</h4>
        {said === null ? (
          <p class="dim">Reading…</p>
        ) : said.length ? (
          <ol class="plan-details-comments">
            {said.map((one, index) => (
              <li key={index}>
                <span class="plan-details-who">{one.who}</span> {one.body}
              </li>
            ))}
          </ol>
        ) : (
          <p class="dim">Nothing yet.</p>
        )}
        <textarea class="field" rows={2} placeholder="Comment on the card" aria-label="Comment on the card" value={comment} onInput={(event) => setComment((event.target as HTMLTextAreaElement).value)} onKeyDown={(event) => event.key === 'Enter' && (event.ctrlKey || event.metaKey) && void post()} />
        <button class="mg-button" disabled={!comment.trim()} onClick={() => void post()}>
          Comment
        </button>
      </section>
      <section class="plan-details-ask">
        <h4>Ask your agent for a change</h4>
        <Composer
          label="Ask your agent for a change to this card"
          placeholder="What should change here?"
          rows={2}
          onSend={async (sent) => {
            try {
              const files = await Promise.all(sent.files.map(upload));
              await send('/api/message', { text: `About the card "${card.title}" (${card.id}): ${sent.text.trim() || '(see what is attached)'}`, files });
              setNote('Sent to your agent, naming the card.');
            } catch (failed) {
              setNote((failed as Error).message);
              return false;
            }
          }}
        />
      </section>
      {note && (
        <p class="dim" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
