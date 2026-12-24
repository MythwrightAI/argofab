// The one drawer beside a view (argofab-88), on Design, Prototype, Plan and Team: moon glass's drawer at the right, the
// view in sight and in use beside it. It holds the conversation with the agent, the same one as the Chat view: what was
// said, the newest just over the box at its foot, the question open now with its choices, the agent's line and a composer
// whose half-written words go along. Enter sends at once, what should change as anything else; a spot or an area pointed
// at is said with a small picture of where (pointed.tsx). A card of the plan (details.tsx) or somebody on the team
// (member.tsx) takes the drawer while it is open; "‹ Chat" at the top goes back. With what is said from here the agent is told what is in front, and the
// person sees nothing of that.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { Message, MessageSource } from '../../moonglass/src/core/messages.ts';
import { Composer, Doing, Drawer, MessageList } from '../../moonglass/src/preact/index.ts';
import { conversation } from '../shared/conversation.ts';
import { stepsOf } from '../shared/waiting.ts';
import type { Question } from '../shared/session.ts';
import { AgentLine } from './agentline.tsx';
import { useNobody } from './connecting.tsx';
import { Card, CardFoot } from './details.tsx';
import { keepWords, TALK, useWordsKept, wordsOf } from './drafts.ts';
import { FilesOf } from './filesof.tsx';
import { AnswerField, useAnswer } from './interview.tsx';
import { isLong } from '../shared/choices.ts';
import { LongChoices } from './longchoices.tsx';
import { useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { send, upload, useTold } from './live.ts';
import { MemberDetails, memberTitle } from './member.tsx';
import { change, Chips, marksOf } from './plan.tsx';
import { goToPin, Place, pointAt, useAside, useUnderBar } from './pointed.tsx';
import { BESIDE, chatShown, editCard, LEAST, openCard, openedCard, openedMember, openMember, placeNow, setSide, setSideWidth, side, sideWidth, useSide } from './side.ts';
import { useTeam } from './teamstate.ts';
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

/** Shut, whatever it holds: one way for all of it. What is half written is kept. */
function shut(): void {
  away();
  setSide('shut');
}

/** The card or the member that has the drawer lets it go. */
const away = () => (openCard(null), openMember(null));

/** The conversation beside the view, or shut where it is what is shown. */
function toggle(): void {
  if (chatShown()) return shut();
  away();
  setSide('chat');
}

export function SideDrawer({ told }: { told: Told }) {
  useSide();
  const session = told.session!;
  const view = chosenView();
  const board = told.making?.board ?? null;
  const card = (view === 'plan' && board?.cards.find((one) => one.id === openedCard())) || null;
  const member = view === 'team' ? openedMember() : null;
  const team = useTeam(told);
  const open = BESIDE.includes(view) && (Boolean(card || member) || side() === 'chat');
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
    const marks = card && board ? marksOf(board, told) : null;
    last.current = member
      ? [
          <>
            <Back />
            <h2>{memberTitle(told, team, member)}</h2>
          </>,
          <MemberDetails key={member} told={told} id={member} />,
          null,
        ]
      : card && marks && board
        ? [
            <>
              <Back />
              <Chips card={card} marks={marks} />
            </>,
            <Card key={card.id} told={told} board={board} id={card.id} marks={marks} edit={editCard} act={change} />,
            <CardFoot key={card.id} told={told} id={card.id} />,
          ]
        : [
            <>
              <h2>Chat</h2>
              <button type="button" class="mg-button quiet side-open" onClick={() => choose('interview')} data-tip="The whole interview" data-tip-key="Ctrl+1">
                Open in Chat
              </button>
            </>,
            <Beside key={session.id} told={told} view={view} />,
            null,
          ];
  }
  const [header, body, footer] = last.current;
  const kind = card || member ? 'plan-details' : 'chat-drawer';
  const kept = useRef(kind);
  if (open) kept.current = kind;
  return (
    <div
      class="side-over"
      style={{ top: `${under}px`, width: `min(${width}px, calc(100vw - 24px))` }}
      onKeyDownCapture={(event) => {
        // Esc in the box shuts the drawer, as anywhere in it: the composer would only let go of the keyboard, and there
        // the next Esc is nobody's. What the box has open over it (its menu, its offers, the lines to paste) goes first.
        const at = event.target as HTMLElement;
        if (event.key !== 'Escape' || !at.matches('.mg-composer-field') || document.querySelector('.view-drawer :is(.mg-composer-menu, .mg-composer-offers, .front-lines, .agent-pop)')) return;
        event.preventDefault();
        event.stopPropagation();
        shut();
      }}
    >
      <Drawer open={open} onClose={shut} label={member ? 'details' : card ? "card's details" : 'chat'} side="right" modal={false} closes="collapse" closeKey="Alt+C" size="100%" class={`view-drawer ${kept.current}`} header={header} footer={footer}>
        <Edge />
        {body}
      </Drawer>
    </div>
  );
}

/** ‹ Chat: from a card or a member of the team to the conversation, at the top, where the eye begins. */
function Back() {
  return (
    <button type="button" class="mg-button quiet side-back" onClick={() => (away(), setSide('chat'))} data-tip="Back to the chat" data-tip-key="Alt+C">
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

/** The conversation, and under it what one answers with: the question open now, or words to the agent. Alt+M
 *  points at the prototype, from its field too. */
function Beside({ told, view }: { told: Told; view: ViewId }) {
  const { open, phase } = told.session!.state;
  const points = view === 'prototype' && phase !== 'approved';
  const { tasks, tasksAt } = told.progress;
  return (
    <div
      class="side-chat"
      onKeyDownCapture={(event) => {
        if (!points || !event.altKey || event.key.toLowerCase() !== 'm') return;
        event.preventDefault();
        event.stopPropagation();
        pointAt();
      }}
    >
      <Conversation told={told} />
      {told.working && tasks.length > 0 && (
        <div class="side-doing">
          <Doing steps={stepsOf(tasks, tasksAt)} label={`What ${told.agent?.name ?? 'your agent'} is doing`} sinceAfter={60_000} />
        </div>
      )}
      {open ? <QuestionHere key={open.id} question={open} points={points} /> : <TalkHere name={told.agent?.name ?? 'your agent'} points={points} />}
    </div>
  );
}

function Conversation({ told }: { told: Told }) {
  const session = told.session!;
  const name = told.agent?.name ?? 'Your agent';
  const lines = useMemo(() => conversation(session.entries, session.state), [session.entries, session.state]);
  const board = told.making?.board ?? null;
  const source = useMemo<MessageSource>(() => {
    // What the person said and the agent has taken says so beside their name (argofab-73).
    const messages: Message[] = lines.map((one) => ({ id: `s${one.seq}`, author: one.who, name: one.who === 'person' ? 'You' : name, at: Date.parse(one.at), text: one.text, ...(one.who === 'person' ? { kind: (told.read ?? 0) >= one.seq ? 'Read' : told.agent ? 'Sent' : 'Waits for your agent' } : {}) }));
    return { stands: () => 'here', messages: () => messages };
  }, [lines, name, told.read, Boolean(told.agent)]);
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
          const pin = line?.pin ? session.state.pins.find((one) => one.id === line.pin) : undefined;
          return (
            <>
              {line?.files && <FilesOf session={session.id} files={line.files} />}
              {pin && (
                <button type="button" class="side-on" onClick={() => goToPin(pin)}>
                  {line!.who === 'person' && <Place told={told} pin={pin} />}
                  {pin.target === 'plan' ? `On “${board?.cards.find((one) => one.id === pin.figure)?.title ?? 'a card'}”` : pin.target === 'figure' ? `On ${pin.figure}` : pin.quoted ? `On the spec${pin.quoted.under.length ? `, ${pin.quoted.under.at(-1)}` : ''}` : `On the prototype, version ${pin.version}`}
                </button>
              )}
              {line?.part && (
                <button type="button" class="side-on" onClick={() => choose(line.part!)}>
                  Show the {line.part}
                </button>
              )}
            </>
          );
        }}
      />
    </div>
  );
}

/** In the + menu: what cannot be written. */
const pointing = (points: boolean) => (points ? [{ id: 'point', label: 'Point at it (Alt+M)', run: pointAt }] : []);

function QuestionHere({ question, points }: { question: Question; points: boolean }) {
  const a = useAnswer(question, undefined, () => placeNow(chosenView()));
  const pictures = Boolean(question.show || question.shows?.some(Boolean));
  return (
    <>
      <div class="side-question" ref={a.choices} onKeyDown={a.onKeyDown}>
        <h3 id={`side-${question.id}`}>{question.question}</h3>
        {question.reasked && <p class="dim">Asked again: {question.reasked}</p>}
        {question.services ? (
          <p class="dim">Each of these has a card of its own in the Chat view.</p>
        ) : isLong(question) ? (
          <LongChoices question={question} chosen={a.chosen} several={a.several} onChoose={a.choose} disabled={a.sending} />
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
        <AnswerField a={a} beside actions={pointing(points)} />
      </div>
    </>
  );
}

function TalkHere({ name, points }: { name: string; points: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  useWordsKept(holder, TALK, chosenView() !== 'interview');
  useFocused(holder);
  const { end, lines, onKeyDownCapture } = useNobody(holder, useTold());
  return (
    <div class="side-box connects" ref={holder} onKeyDownCapture={onKeyDownCapture}>
      <AgentLine />
      <Composer
        label={`Write to ${name}`}
        placeholder={`Write to ${name}`}
        initial={wordsOf(TALK)}
        actions={pointing(points)}
        end={end}
        onText={(text) => keepWords(TALK, text)}
        onSend={async ({ text, files }) => {
          try {
            await send('/api/message', { text, files: await Promise.all(files.map(upload)), where: await placeNow(chosenView()) });
            return true;
          } catch (failed) {
            return (failed as Error).message;
          }
        }}
      />
      {lines}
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
