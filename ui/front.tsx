// The front screen: the dark ground, one line asking what kind of editor the person needs, and moon glass's composer below
// it (+ to attach mockups and references, an inline send). Nothing
// else is drawn; a layer behind the line is kept for a visual later. What is sent becomes the answer to the purpose
// question of a new interview; the panel then shows the next screen (Connect your agent, or the interview). Until an
// agent is connected, Connect agent stands where Send is, and Enter opens the same lines rather than moving on; pressed, it shows below the composer the lines that are pasted
// to the agent (a fresh invitation each time it opens), with Copy and the whole of what the agent is told.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Composer, presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';
import { AgentLine } from './agentline.tsx';
import type { Presented, Sent } from '../../moonglass/src/preact/index.ts';
import { send, upload, useTold } from './live.ts';
import { frontExamples, frontLine } from './look.ts';
import { animationsOff } from './motion.ts';
import { Everything } from './connect.tsx';


function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let at = out.length - 1; at > 0; at--) {
    const other = Math.floor(Math.random() * (at + 1));
    [out[at], out[other]] = [out[other]!, out[at]!];
  }
  return out;
}

/**
 * A placeholder that writes out an example every 3.5 seconds, in a shuffled order with no repeat until every one has
 * shown, then a new order. It writes while the field is empty, with the keyboard or not, and stops the moment the person
 * types (the owner, 2026-12-13: the examples held while the field had the keyboard, which it has from the start). With
 * the keyboard in the field it draws no caret of its own (the field's is there); with animations off, each comes whole.
 */
function useTypewriter(empty: boolean, focused: boolean, examples: readonly string[]): string {
  const order = useRef(shuffled(examples));
  const at = useRef(0);
  // Other examples set in Help and settings: taken up at once, in a new order.
  if ([...order.current].sort().join('|') !== [...examples].sort().join('|')) {
    order.current = shuffled(examples);
    at.current = 0;
  }
  const [shown, setShown] = useState(order.current[0] ?? '');
  const running = empty;
  useEffect(() => {
    if (!running) return;
    let letters = 0;
    let timer = 0;
    const next = () => {
      at.current += 1;
      if (at.current >= order.current.length) {
        order.current = shuffled(order.current);
        at.current = 0;
      }
    };
    const write = () => {
      const full = order.current[at.current] ?? '';
      if (animationsOff() || letters >= full.length) {
        setShown(full);
        timer = window.setTimeout(() => {
          next();
          letters = 0;
          write();
        }, animationsOff() ? 3500 : Math.max(800, 3500 - full.length * 24));
        return;
      }
      letters += 1;
      setShown(`${full.slice(0, letters)}▏`);
      timer = window.setTimeout(write, 24);
    };
    write();
    return () => window.clearTimeout(timer);
  }, [running]);
  return empty ? shown.replace('▏', focused ? '' : '▏') : '';
}

/** The line written out a letter at a time as the front screen opens, then kept; at once with animations off. */
function useHeadline(line: string): string {
  const [shown, setShown] = useState(animationsOff() ? line : '');
  useEffect(() => {
    if (animationsOff()) return setShown(line);
    let at = 0;
    setShown('');
    const timer = window.setInterval(() => {
      at += 1;
      setShown(line.slice(0, at));
      if (at >= line.length) window.clearInterval(timer);
    }, 45);
    return () => window.clearInterval(timer);
  }, [line]);
  return shown;
}

export function Front({ connected, connect: _connect }: { connected: boolean; connect: () => void }) {
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  // The lines pop from Connect agent at the field's top right and leave the same way, however they are dismissed (Esc,
  // a click outside, Connect agent again, the agent connecting); moon glass's presence decides whether they move.
  const lines = usePresence(asking && !connected, { kind: 'pop', origin: 'top right' });
  useEffect(() => {
    if (connected) setAsking(false);
  }, [connected]);
  // While the field is empty, focused or not, its placeholder types kinds of editor, so the line does not read as
  // drawing alone; it stops the moment the person types. A screen reader hears the field's steady label instead.
  const [empty, setEmpty] = useState(true);
  // Drawn again as the server tells, which applies look.toml's words as tokens first.
  useTold();
  const line = frontLine();
  const [focused, setFocused] = useState(true);
  const placeholder = useTypewriter(empty, focused, frontExamples() as string[]);
  const typed = useHeadline(line);
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => holder.current?.querySelector<HTMLElement>('textarea')?.focus(), []);
  const begin = async ({ text, files }: Sent): Promise<boolean> => {
    // With no agent connected, sending goes nowhere yet: the lines to connect one open below the field, and what was
    // written stays in it, to be sent once the agent has connected.
    if (!connected) {
      setAsking(true);
      return false;
    }
    try {
      const ids = await Promise.all(files.map(upload));
      await send('/api/begin', { text, files: ids });
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      return false;
    }
  };
  return (
    <main class="front">
      <div class="front-art" aria-hidden="true" />
      <div class="front-inner" ref={holder}>
        <h1 class="front-line" id="front-line" aria-label={line}>
          <span aria-hidden="true">{typed}</span>
        </h1>
        <div class="front-composer glass" onFocusIn={() => setFocused(true)} onFocusOut={() => setFocused(false)}>
          <AgentLine />
          <Composer
            look="glass"
            label={`${line}. Enter to start, Shift and Enter for a new line`}
            placeholder={placeholder}
            rows={10}
            onText={(text) => setEmpty(!text)}
            onSend={begin}
            end={
              connected ? undefined : (
                <button type="button" class="front-connect" onMouseDown={(event) => event.preventDefault()} onClick={() => setAsking((open) => !open)} aria-expanded={asking}>
                  Connect agent
                </button>
              )
            }
          />
          {lines.rendered && <ConnectLines shown={lines} close={() => setAsking(false)} />}
        </div>
        {error && (
          <p class="front-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}

/**
 * Below the composer, as Connect agent is pressed: the lines pasted to the agent, with Copy and the whole text. Floating
 * over the page, so nothing moves as they appear or leave.
 */
function ConnectLines({ shown, close }: { shown: Presented; close: () => void }) {
  const [text, setText] = useState('');
  const [version, setVersion] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [full, setFull] = useState<{ version: string; text: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    send<{ code: string; instructions: string; version: string }>('/api/invitation')
      .then((made) => {
        setText(made.instructions);
        setVersion(made.version);
      })
      .catch((failed: Error) => setError(failed.message));
  }, []);
  // Listening from the moment they are drawn: with nothing to animate they are there at once, and so is Esc.
  useLayoutEffect(() => {
    // Heard first (the field keeps the keyboard, and the composer takes Esc for itself), and kept from the field: Esc
    // puts the lines away and does nothing else.
    const away = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || full || box.current?.inert) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    // A press outside them (and outside Connect agent, which opens and closes them itself) puts them away too.
    const outside = (event: PointerEvent) => {
      const at = event.target as Element | null;
      if (!full && !box.current?.inert && !box.current?.contains(at) && !at?.closest?.('.front-connect')) close();
    };
    window.addEventListener('keydown', away, true);
    window.addEventListener('pointerdown', outside, true);
    return () => {
      window.removeEventListener('keydown', away, true);
      window.removeEventListener('pointerdown', outside, true);
    };
  }, [full]);
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setError('The browser would not copy; select the lines and copy them yourself.'),
    );
  const seeAll = () =>
    fetch('/api/instructions')
      .then((answer) => answer.json())
      .then(setFull, () => setError('The instructions could not be read; try again.'));
  return (
    <div {...presenceProps(shown, 'front-lines')} ref={box} role="dialog" aria-label="Lines to paste to your agent">
      <div class="front-lines-head">
        <button class="front-lines-copy" onClick={() => void copy()} disabled={!text}>
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button class="front-lines-all" onClick={() => void seeAll()}>
          Everything it is told
        </button>
      </div>
      <pre class="front-lines-text" tabIndex={0}>
        {text || 'Making an invitation…'}
      </pre>
      {error && <p class="error">{error}</p>}
      {full && <Everything full={full} close={() => setFull(null)} pasted={version} />}
    </div>
  );
}
