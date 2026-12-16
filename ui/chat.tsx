// The one drawer beside a view (argofab-88), on Design, Prototype, Plan and Team: moon glass's drawer at the right, the
// view in sight and in use beside it. It holds the conversation with the agent, the same one as the Chat view: what was
// said, the question open now with its choices, the agent's line and a composer whose half-written words go along. Ask
// for changes puts its list between the conversation and the box (changes.tsx), and a card of the plan takes the drawer
// while it is open (details.tsx); "‹ Chat" at the top goes back. What is said from here says where the person was.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Message, MessageSource } from '../../moonglass/src/core/messages.ts';
import { Composer, Doing, Drawer, MessageList } from '../../moonglass/src/preact/index.ts';
import { askings } from '../shared/changes.ts';
import { conversation } from '../shared/conversation.ts';
import { stepsOf } from '../shared/waiting.ts';
import type { Question } from '../shared/session.ts';
import { AgentLine } from './agentline.tsx';
import { Became, Changes, Foot, useAside, useUnderBar } from './changes.tsx';
import { Card, CardFoot } from './details.tsx';
import { keepWords, TALK, useWordsKept, wordsOf } from './drafts.ts';
import { FilesOf } from './filesof.tsx';
import { AnswerField, useAnswer } from './interview.tsx';
import { useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send, upload } from './live.ts';
import { change, Chips, marksOf } from './plan.tsx';
import { BESIDE, chatShown, editCard, LEAST, openCard, openedCard, placeLabel, placeNow, setSide, setSideWidth, side, sideWidth, useSide } from './side.ts';
import type { ViewId } from './views.ts';
import { choose, chosenView, isNew, sawBeside } from './views.ts';

/** A window at least this wide has room for a view and the drawer side by side; a narrower one has it over the view. */
const ROOM = 1100;

/** Chat, at the same place over each of the views it stands beside, with a dot where the agent said something unseen. */
export function ChatButton() {
  useSide();
  const { top } = useUnderBar(BESIDE.includes(chosenView()), chosenView());
  if (!BESIDE.includes(chosenView())) return null;
  const on = chatShown();
  const fresh = isNew('interview');
  return (
    <button type="button" class="mg-button chat-button" style={{ top: `${top + 8}px` }} aria-expanded={on} onClick={toggle} data-tip={on ? 'Close the chat' : 'Chat with your agent beside this'} data-tip-key="Alt+C">
      Chat{fresh && <Dot />}
    </button>
  );
}

const Dot = () => <span class="chat-dot" role="img" aria-label="something new" />;

/** The conversation beside the view, or shut where it is what is shown. */
function toggle(): void {
  if (chatShown()) return setSide('shut');
  openCard(null);
  setSide('chat');
}

export function SideDrawer({ told, approve }: { told: Told; approve: () => void }) {
  useSide();
  const session = told.session!;
  const state = session.state;
  const view = chosenView();
  const board = told.making?.board ?? null;
  const card = (view === 'plan' && board?.cards.find((one) => one.id === openedCard())) || null;
  const may = Boolean(state.spec) && state.phase !== 'approved';
  const stands = side();
  const listing = may && (stands === 'changes' || stands === 'approving');
  const open = BESIDE.includes(view) && (Boolean(card) || stands === 'chat' || (listing && view !== 'team'));
  useAsked('changes', () => may && BESIDE.includes(chosenView()) && chosenView() !== 'team' && (openCard(null), setSide('changes')));
  useAsked('chat', () => (BESIDE.includes(chosenView()) ? toggle() : undefined));
  const { under } = useUnderBar(open, view);
  useAside();
  useEffect(() => sawBeside());
  // The view beside it ends where it begins, where the window has room for both.
  const width = sideWidth();
  useLayoutEffect(() => {
    const put = () => document.documentElement.style.setProperty('--side', open && innerWidth >= ROOM ? `${width}px` : '0px');
    put();
    window.addEventListener('resize', put);
    return () => window.removeEventListener('resize', put);
  }, [open, width]);
  // As it leaves it keeps what it had.
  const last = useRef<ComponentChildren[]>([]);
  if (open) {
    const marks = card && board ? marksOf(board) : null;
    last.current =
      card && marks && board
        ? [
            <>
              <Back />
              <Chips card={card} marks={marks} />
            </>,
            <Card key={card.id} told={told} board={board} id={card.id} marks={marks} edit={editCard} act={change} />,
            <CardFoot key={card.id} told={told} id={card.id} />,
          ]
        : [
            listing ? (
              <>
                <Back />
                <h2>Ask for changes</h2>
              </>
            ) : (
              <>
                <h2>Chat</h2>
                <button type="button" class="mg-button quiet side-open" onClick={() => choose('interview')} data-tip="The whole interview" data-tip-key="Ctrl+1">
                  Open in Chat
                </button>
              </>
            ),
            <Beside key={session.id} told={told} view={view} listing={listing} />,
            listing ? <Foot told={told} approve={approve} /> : null,
          ];
  }
  const [header, body, footer] = last.current;
  const kind = card ? 'plan-details' : listing ? 'changes-drawer' : 'chat-drawer';
  const kept = useRef(kind);
  if (open) kept.current = kind;
  return (
    <div class="side-over" style={{ top: `${under}px`, width: `min(${width}px, calc(100vw - 24px))` }}>
      <Drawer open={open} onClose={() => (card ? openCard(null) : setSide('shut'))} label={card ? "card's details" : listing ? 'changes to ask for' : 'chat'} side="right" modal={false} size="100%" class={`view-drawer ${kept.current}`} header={header} footer={footer}>
        <Edge />
        {body}
      </Drawer>
    </div>
  );
}

/** ‹ Chat: from a card or the list of changes to the conversation, at the top, where the eye begins. */
function Back() {
  return (
    <button type="button" class="mg-button quiet side-back" onClick={() => (openCard(null), setSide('chat'))} data-tip="Back to the chat" data-tip-key="Alt+C">
      ‹ Chat{isNew('interview') && <Dot />}
    </button>
  );
}

/** Its left edge, held and dragged, or moved by ← and → with the keyboard on it; its width is kept. */
function Edge() {
  const from = useRef<{ x: number; width: number } | null>(null);
  return (
    <div
      class="side-edge"
      role="separator"
      aria-orientation="vertical"
      aria-label="The drawer's width"
      aria-valuenow={sideWidth()}
      aria-valuemin={LEAST}
      tabIndex={0}
      onPointerDown={(event) => {
        from.current = { x: event.clientX, width: sideWidth() };
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => from.current && setSideWidth(from.current.width + from.current.x - event.clientX)}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        setSideWidth(sideWidth() + (event.key === 'ArrowLeft' ? 16 : -16));
      }}
    />
  );
}

/** The conversation, and under it what one answers with: the question open now, or words to the agent, or the changes. */
function Beside({ told, view, listing }: { told: Told; view: ViewId; listing: boolean }) {
  const open = told.session!.state.open;
  const { tasks, tasksAt } = told.progress;
  return (
    <div class="side-chat">
      <Conversation told={told} />
      {told.working && tasks.length > 0 && (
        <div class="side-doing">
          <Doing steps={stepsOf(tasks, tasksAt)} label={`What ${told.agent?.name ?? 'your agent'} is doing`} sinceAfter={60_000} />
        </div>
      )}
      {listing ? <Changes told={told} view={view} /> : open ? <QuestionHere key={open.id} question={open} /> : <TalkHere name={told.agent?.name ?? 'your agent'} />}
    </div>
  );
}

function Conversation({ told }: { told: Told }) {
  const session = told.session!;
  const name = told.agent?.name ?? 'Your agent';
  const lines = useMemo(() => conversation(session.entries, session.state), [session.entries, session.state]);
  const all = useMemo(() => askings(session.entries), [session.entries]);
  const source = useMemo<MessageSource>(() => {
    // What the person said and the agent has taken says so beside their name (argofab-73).
    const messages: Message[] = lines.map((one) => ({ id: `s${one.seq}`, author: one.who, name: one.who === 'person' ? 'You' : name, at: Date.parse(one.at), text: one.text, ...(one.who === 'person' ? { kind: (told.read ?? 0) >= one.seq ? 'Read' : 'Sent' } : {}) }));
    return { messages: () => messages };
  }, [lines, name, told.read]);
  const bySeq = new Map(lines.map((one) => [`s${one.seq}`, one]));
  return (
    <div class="side-said">
      <MessageList
        source={source}
        label="The conversation with your agent"
        time={(at) => new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
        me="person"
        empty="Nothing said yet."
        parts={(message) => {
          const line = bySeq.get(message.id);
          const asking = line?.changes && all.find((one) => one.seq === line.seq);
          return (
            <>
              {line?.files && <FilesOf session={session.id} files={line.files} />}
              {asking && <Became told={told} one={asking} />}
            </>
          );
        }}
      />
    </div>
  );
}

/** Where the person is, over the box: told to the agent with what they say, unless it is taken off. */
function useWhere(): { chip: ComponentChildren; where: () => Promise<string> } {
  useSide();
  const view = chosenView();
  const [off, setOff] = useState<ViewId | null>(null);
  const label = placeLabel(view);
  return {
    where: () => (off === view ? Promise.resolve('') : placeNow(view)),
    chip: label && off !== view && (
      <span class="side-where" data-tip="Your agent is told where you are">
        {label}
        <button type="button" aria-label="Do not say where I am" onClick={() => setOff(view)}>
          ×
        </button>
      </span>
    ),
  };
}

function QuestionHere({ question }: { question: Question }) {
  const { chip, where } = useWhere();
  const a = useAnswer(question, undefined, where);
  const pictures = Boolean(question.show || question.shows?.some(Boolean));
  return (
    <>
      <div class="side-question" ref={a.choices} onKeyDown={a.onKeyDown}>
        <h3 id={`side-${question.id}`}>{question.question}</h3>
        {question.reasked && <p class="dim">Asked again: {question.reasked}</p>}
        {question.services ? (
          <p class="dim">Each of these has a card of its own in the Chat view.</p>
        ) : (
          question.options.length > 0 && (
            <div class="options cols-1" role={a.several ? 'group' : 'radiogroup'} aria-labelledby={`side-${question.id}`}>
              {question.options.map((option, at) => (
                <button key={option} type="button" class="option" role={a.several ? 'checkbox' : 'radio'} aria-checked={a.chosen.includes(option)} disabled={a.sending} onClick={(event) => a.choose(option, event.shiftKey || event.ctrlKey || event.metaKey)}>
                  <span class="option-key" aria-hidden="true">
                    {a.chosen.includes(option) ? '✓' : at < 9 ? at + 1 : at === 9 ? 0 : ''}
                  </span>
                  <span class="option-text">{option}</span>
                </button>
              ))}
            </div>
          )
        )}
        {(pictures || question.services) && (
          <button type="button" class="mg-button quiet" onClick={() => choose('interview')}>
            {question.services ? 'Answer them in Chat' : 'See its pictures in Chat'}
          </button>
        )}
      </div>
      <div class="side-box">
        {chip}
        <AnswerField a={a} beside />
      </div>
    </>
  );
}

function TalkHere({ name }: { name: string }) {
  const { chip, where } = useWhere();
  const holder = useRef<HTMLDivElement>(null);
  useWordsKept(holder, TALK, chosenView() !== 'interview');
  useFocused(holder);
  return (
    <div class="side-box" ref={holder}>
      {chip}
      <AgentLine />
      <Composer
        label={`Write to ${name}`}
        placeholder={`Write to ${name}`}
        initial={wordsOf(TALK)}
        onText={(text) => keepWords(TALK, text)}
        onSend={async ({ text, files }) => {
          try {
            await send('/api/message', { text, files: await Promise.all(files.map(upload)), where: await where() });
            return true;
          } catch (failed) {
            return (failed as Error).message;
          }
        }}
      />
    </div>
  );
}

/** The keyboard in the box as it opens by the person's press, and not as the page loads with it open. */
let begun = false;
export function useFocused(holder: { current: HTMLElement | null }): void {
  useLayoutEffect(() => {
    if (!begun) return;
    const at = requestAnimationFrame(() => holder.current?.querySelector<HTMLElement>('.mg-composer-field')?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(at);
  }, []);
}
addEventListener('pointerdown', () => (begun = true), { once: true, capture: true });
addEventListener('keydown', () => (begun = true), { once: true, capture: true });
