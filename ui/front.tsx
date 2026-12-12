// The front screen: the dark ground, one line asking what the person wants to build, and moon glass's composer below
// it (+ to attach mockups and references, an inline send). Nothing
// else is drawn; a layer behind the line is kept for a visual later. What is sent becomes the answer to the purpose
// question of a new interview; the panel then shows the next screen (Connect your agent, or the interview).

import { useEffect, useRef, useState } from 'preact/hooks';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { send, upload } from './live.ts';

export function Front() {
  const [error, setError] = useState('');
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
          What do you want to build today?
        </h1>
        <div class="front-composer">
          <Composer label="What do you want to build today? Enter to start, Shift and Enter for a new line" placeholder="" rows={10} onSend={begin} />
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
