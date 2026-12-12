// The interview: what was asked and answered so far, quiet; the question open now as a card with its choices and room
// for the person's own words; and a line where the person asks the agent anything.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Entry, Question } from '../shared/session.ts';
import { stepName } from '../shared/steps.ts';
import type { Told } from './live.ts';
import { send } from './live.ts';

function Said({ entry, told, openSpec }: { entry: Entry; told: Told; openSpec: () => void }) {
  const state = told.session!.state;
  switch (entry.kind) {
    case 'ask': {
      const asked = state.questions.find((one) => one.id === entry.id);
      if (!asked?.answer) return null;
      const answer = asked.answer;
      return (
        <div class="pair">
          <div class="said agent">
            <span class="who">{told.agent?.name ?? 'Your agent'}</span>
            {entry.question}
          </div>
          <div class="said person">{answer.skipped ? <em>Skipped</em> : [answer.chosen.join(', '), answer.text].filter(Boolean).join(' — ')}</div>
        </div>
      );
    }
    case 'say':
      return (
        <div class="said agent">
          <span class="who">{told.agent?.name ?? 'Your agent'}</span>
          {entry.text}
        </div>
      );
    case 'message':
      return <div class="said person">{entry.text}</div>;
    case 'changes':
      return <div class="said person">Changes to version {entry.version}: {entry.text}</div>;
    case 'step':
      return <div class="marker">{stepName(entry.step)}</div>;
    case 'connected':
      return <div class="marker">{entry.agent} connected</div>;
    case 'spec':
      return (
        <div class="marker">
          <button class="link" onClick={openSpec}>
            Spec, version {entry.version}, written
          </button>
        </div>
      );
    case 'approved':
      return <div class="marker">You approved version {entry.version}</div>;
    default:
      return null;
  }
}

/** The question open now. Digits choose, Enter answers. */
function Card({ question }: { question: Question }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => holder.current?.querySelector<HTMLElement>('.option, textarea')?.focus({ preventScroll: true }), [question.id]);

  const choose = (option: string) => setChosen((was) => (question.multi ? (was.includes(option) ? was.filter((one) => one !== option) : [...was, option]) : was[0] === option ? [] : [option]));
  const answer = (skipped = false) => {
    if (sending || (!skipped && !chosen.length && !text.trim())) return;
    setSending(true);
    send('/api/answer', { question: question.id, chosen, text, skipped }).catch((failed: Error) => {
      setError(failed.message);
      setSending(false);
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const typing = (event.target as Element).tagName === 'TEXTAREA';
    if (event.key === 'Enter' && !event.shiftKey && (typing || (event.target as Element).classList.contains('option'))) {
      if (!typing && !chosen.length) return;
      event.preventDefault();
      answer();
    } else if (!typing && /^[1-9]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const option = question.options[Number(event.key) - 1];
      if (option) {
        event.preventDefault();
        choose(option);
      }
    }
  };
  const ready = chosen.length > 0 || text.trim().length > 0;

  return (
    <div class="card" ref={holder} onKeyDown={onKeyDown} role="group" aria-labelledby={`q-${question.id}`}>
      <div class="card-question" id={`q-${question.id}`}>
        {question.question}
      </div>
      {question.why && <div class="card-why">{question.why}</div>}
      {question.options.length > 0 && (
        <div class="options" role={question.multi ? 'group' : 'radiogroup'}>
          {question.options.map((option, at) => (
            <button key={option} class="option" role={question.multi ? 'checkbox' : 'radio'} aria-checked={chosen.includes(option)} onClick={() => choose(option)}>
              <span class="option-key">{at < 9 ? at + 1 : ''}</span>
              <span>{option}</span>
            </button>
          ))}
          {question.multi && <div class="card-hint">Choose any that apply.</div>}
        </div>
      )}
      <textarea
        class="field"
        rows={2}
        placeholder={question.options.length ? 'Or say it in your own words' : 'Your answer'}
        value={text}
        onInput={(event) => setText((event.target as HTMLTextAreaElement).value)}
      />
      <div class="card-actions">
        <button class="mg-button quiet" onClick={() => answer(true)} disabled={sending}>
          Skip
        </button>
        <button class="mg-button primary" onClick={() => answer()} disabled={!ready || sending}>
          Answer
        </button>
      </div>
      {error && <p class="error">{error}</p>}
    </div>
  );
}

function Composer({ approved }: { approved: boolean }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const submit = (event: Event) => {
    event.preventDefault();
    if (!text.trim()) return;
    send('/api/message', { text }).then(
      () => {
        setText('');
        setError('');
      },
      (failed: Error) => setError(failed.message),
    );
  };
  return (
    <form class="composer" onSubmit={submit}>
      <input class="field" value={text} placeholder={approved ? 'Write to your agent' : 'Ask your agent anything'} aria-label="Ask your agent anything" onInput={(event) => setText((event.target as HTMLInputElement).value)} />
      <button class="mg-button" type="submit" disabled={!text.trim()}>
        Send
      </button>
      {error && <p class="error">{error}</p>}
    </form>
  );
}

export function Interview({ told, name, openSpec }: { told: Told; name: string; openSpec: () => void }) {
  const session = told.session;
  const scroller = useRef<HTMLDivElement>(null);
  // It follows the newest unless the person scrolled up to read; it follows again once they are back at the end,
  // and when it is shown again after its tab was hidden (it had no height to scroll while hidden).
  const following = useRef(true);
  const count = session?.entries.length ?? 0;
  const toEnd = () => {
    const at = scroller.current;
    if (at && following.current) at.scrollTop = at.scrollHeight;
  };
  useLayoutEffect(toEnd, [count, session?.state.open?.id]);
  useEffect(() => {
    const at = scroller.current;
    if (!at) return;
    const watch = new ResizeObserver(toEnd);
    watch.observe(at);
    return () => watch.disconnect();
  }, [Boolean(session)]);
  const onScroll = (event: Event) => {
    const at = event.currentTarget as HTMLElement;
    if (at.clientHeight) following.current = at.scrollTop + at.clientHeight >= at.scrollHeight - 48;
  };
  if (!session) return <div class="interview" />;
  const state = session.state;
  const status = !told.agent
    ? 'Your agent is not connected.'
    : state.phase === 'approved'
      ? `Approved. ${name} stops here in this version: nothing is built yet.`
      : state.phase === 'spec'
        ? 'The spec is ready for you to read.'
        : told.waiting
          ? 'Your agent is waiting for you: answer, or ask it something below.'
          : 'Your agent is thinking…';
  return (
    <div class="interview">
      <div class="history" ref={scroller} onScroll={onScroll}>
        <div class="history-inner">
          {session.entries.length <= 2 && !state.open && <div class="welcome">Your agent will ask about the application you want, a question at a time. Answer in a word, or in your own.</div>}
          {session.entries.map((entry) => (
            <Said key={entry.seq} entry={entry} told={told} openSpec={openSpec} />
          ))}
          {state.open ? (
            <Card key={state.open.id} question={state.open} />
          ) : (
            <div class={`status ${told.waiting ? 'is-waiting' : ''}`} aria-live="polite">
              {!told.waiting && told.agent && state.phase !== 'approved' && state.phase !== 'spec' && <span class="pulse" aria-hidden="true" />}
              {status}
              {state.phase === 'spec' && (
                <button class="link" onClick={openSpec}>
                  Read it
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <Composer approved={state.phase === 'approved'} />
    </div>
  );
}
