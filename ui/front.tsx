// The front screen: the dark ground, one line asking what kind of editor the person needs, and moon glass's composer below
// it (+ to attach mockups and references, an inline send). Nothing
// else is drawn; a layer behind the line is kept for a visual later. What is sent becomes the answer to the purpose
// question of a new interview; the panel then shows the next screen (Connect your agent, or the interview).

import { useEffect, useRef, useState } from 'preact/hooks';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { send, upload } from './live.ts';

/** Kinds of editor the front screen's field suggests in turn. */
const EXAMPLES = ['e.g. a manga drawing app', 'e.g. a factory simulator', 'e.g. a level editor for my game', 'e.g. a node-based shader editor', 'e.g. a timeline for video'];

export function Front() {
  const [error, setError] = useState('');
  // While the field is empty its placeholder turns through a few kinds of editor, so the line does not read as
  // drawing alone; the words change in place, with no motion.
  const [empty, setEmpty] = useState(true);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!empty) return;
    const turn = setInterval(() => setShown((at) => (at + 1) % EXAMPLES.length), 3500);
    return () => clearInterval(turn);
  }, [empty]);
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
          <Composer label="What kind of editor do you need? Enter to start, Shift and Enter for a new line" placeholder={empty ? EXAMPLES[shown]! : ''} rows={10} onText={(text) => setEmpty(!text)} onSend={begin} />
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
