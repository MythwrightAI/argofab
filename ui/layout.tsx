// The prototype's layout heard from its frame: a moon glass template tells the page round it each change
// (`moonglass:layout`), and answers `moonglass:layout?`. The first answer, as the frame opens, is what it started
// from; each change after it, once the person's dragging has rested, goes to the agent as the person's (an entry
// `layout`, the server saying what changed in words), and the panel says so in a quiet line.

import type { RefObject } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { send } from './live.ts';

/** How long a layout rests before it is sent: a drag or a resize is many changes, and the agent hears one. */
const REST_MS = 700;

/** Listens to the prototype's frame for its layout; the last change told to the agent, for a few seconds. */
export function useLayoutHeard(frame: RefObject<HTMLIFrameElement | null>, version: number, on: boolean): string {
  const [told, setTold] = useState('');
  useEffect(() => {
    const target = frame.current;
    if (!on || !target) return;
    let from: unknown = undefined;
    let pending: unknown = undefined;
    let timer = 0;
    let quiet = 0;
    const flush = async () => {
      const layout = pending;
      pending = undefined;
      if (layout === undefined) return;
      try {
        const answer = await send('/api/layout', { version, layout, before: from });
        const change = (answer as { entry?: { change?: string } }).entry?.change ?? '';
        if (change) {
          setTold(change);
          window.clearTimeout(quiet);
          quiet = window.setTimeout(() => setTold(''), 6_000);
        }
      } catch {
        // As it was, or the interview is over: nothing to tell.
      }
      from = layout;
    };
    const heard = (event: MessageEvent) => {
      const said = event.data as { type?: string; layout?: unknown } | null;
      if (!target.contentWindow || event.source !== target.contentWindow || said?.type !== 'moonglass:layout' || !said.layout) return;
      if (from === undefined) {
        from = said.layout;
        return;
      }
      pending = said.layout;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void flush(), REST_MS);
    };
    const ask = () => target.contentWindow?.postMessage({ type: 'moonglass:layout?' }, '*');
    window.addEventListener('message', heard);
    target.addEventListener('load', ask);
    ask();
    return () => {
      window.removeEventListener('message', heard);
      target.removeEventListener('load', ask);
      window.clearTimeout(timer);
      window.clearTimeout(quiet);
    };
  }, [frame, version, on]);
  return told;
}
