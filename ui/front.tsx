// The front screen: the dark ground, one line asking what kind of editor the person needs, and moon glass's composer below
// it (+ to attach mockups and references, an inline send). Nothing
// else is drawn; a layer behind the line is kept for a visual later. What is sent becomes the answer to the purpose
// question of a new interview; the panel then shows the next screen (Connect your agent, or the interview). Until an
// agent is connected, a quiet line under the composer says that one runs the interview, and connects it on asking.

import { useEffect, useRef, useState } from 'preact/hooks';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { send, upload } from './live.ts';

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

export function Front({ connected, connect }: { connected: boolean; connect: () => void }) {
  const [error, setError] = useState('');
  // While the field is empty, focused or not, its placeholder types kinds of editor, so the line does not read as
  // drawing alone; it stops the moment the person types. A screen reader hears the field's steady label instead.
  const [empty, setEmpty] = useState(true);
  const placeholder = useTypewriter(empty);
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => holder.current?.querySelector<HTMLElement>('textarea')?.focus(), []);
  const begin = async ({ text, files }: Sent): Promise<boolean> => {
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
        <div class="front-composer">
          <Composer label="What kind of editor do you need? Enter to start, Shift and Enter for a new line" placeholder={placeholder} rows={10} onText={(text) => setEmpty(!text)} onSend={begin} />
        </div>
        {!connected && (
          <p class="front-hint">
            Your coding agent runs the interview: you connect it next, or{' '}
            <button class="front-hint-link" onClick={connect}>
              connect it now
            </button>
            .
          </p>
        )}
        {error && (
          <p class="front-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
