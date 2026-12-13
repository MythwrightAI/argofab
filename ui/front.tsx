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
import { send, upload } from './live.ts';
import { Everything } from './connect.tsx';

/** Kinds of editor the front screen's field types out in turn, in an order shuffled on each load. */
const EXAMPLES = ['photo editor', 'video editor', 'bloomberg terminal', 'game engine workbench'];

function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let at = out.length - 1; at > 0; at--) {
    const other = Math.floor(Math.random() * (at + 1));
    [out[at], out[other]] = [out[other]!, out[at]!];
  }
  return out;
}

/**
 * A placeholder that types each example a letter at a time, holds it with a blinking caret, backspaces it and types
 * the next, round the shuffled order, for as long as `running`. With reduced motion, one example, still.
 */
function useTypewriter(running: boolean): string {
  const order = useRef(shuffled(EXAMPLES));
  const calm = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [shown, setShown] = useState(calm.current ? order.current[0]! : '');
  useEffect(() => {
    if (!running || calm.current) return;
    let word = 0;
    let letters = 0;
    let caret = true;
    let timer = 0;
    const draw = () => setShown(order.current[word]!.slice(0, letters) + (caret ? '▏' : ''));
    const typing = () => {
      const full = order.current[word]!;
      if (letters < full.length) {
        letters += 1;
        draw();
        timer = window.setTimeout(typing, 60 + Math.random() * 30);
      } else holding(0);
    };
    const holding = (blinks: number) => {
      caret = blinks % 2 === 0;
      draw();
      if (blinks < 4) timer = window.setTimeout(() => holding(blinks + 1), 300);
      else {
        caret = true;
        timer = window.setTimeout(deleting, 60);
      }
    };
    const deleting = () => {
      if (letters > 0) {
        letters -= 1;
        draw();
        timer = window.setTimeout(deleting, 35);
      } else {
        word = (word + 1) % order.current.length;
        timer = window.setTimeout(typing, 320);
      }
    };
    draw();
    timer = window.setTimeout(typing, 400);
    return () => window.clearTimeout(timer);
  }, [running]);
  return running ? shown : '';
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
  const placeholder = useTypewriter(empty);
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
        <h1 class="front-line" id="front-line">
          What kind of editor do you need?
        </h1>
        <div class="front-composer glass">
          <AgentLine />
          <Composer
            label="What kind of editor do you need? Enter to start, Shift and Enter for a new line"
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
