// The page around a prototype that runs as an application of its own (▶ Run; decisions 0043, 0046 and 0047), a page of
// ours at Run's address: the prototype in a frame that goes nowhere else, which has the keyboard and may go full screen,
// and a line at its foot where broken work cannot hide it. What the page inside keeps is kept, and what it makes to save
// is asked of the person. The frame cannot read this page's address, which is what may write.

import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useKeeping, writesTo } from './keeping.ts';
import { Saves, useSaves } from './saves.tsx';

const held = document.getElementById('run')!;
const { src = '', name = '', version = '' } = held.dataset;
const [, , session, at, secret = ''] = location.pathname.split('/');
const write = writesTo(`/run/${session}/${at}/kept`, () => ({ 'x-run-key': secret }));

/**
 * Whether the panel that serves this page still does (argofab-99): one line held open to it, whose end says it has
 * gone. Not polled; Try again asks once more, and where it answers the window is shown its page anew.
 */
function useServed(): { gone: boolean; again: () => void } {
  const [gone, setGone] = useState(false);
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    const held = new AbortController();
    const lost = () => !held.signal.aborted && setGone(true);
    fetch(`/run/${session}/${at}/alive`, { headers: { 'x-run-key': secret }, signal: held.signal, cache: 'no-store' }).then(
      async (answer) => {
        if (!answer.ok || !answer.body) return;
        if (asked) return location.reload();
        // Ended, or cut as the server stops (a stream left unfinished rejects): either way, gone.
        const reader = answer.body.getReader();
        try {
          while (!(await reader.read()).done);
        } finally {
          lost();
        }
      },
    ).catch(lost);
    return () => held.abort();
  }, [asked]);
  return { gone, again: () => setAsked((was) => was + 1) };
}

/** What the window says once nothing serves it: what has happened, and what to do. */
const GONE = 'This prototype is no longer served: the panel that ran it has stopped, so what you do here is not kept. Start the panel again and press Run on its Prototype, or try again here.';

function Run() {
  const frame = useRef<HTMLIFrameElement>(null);
  const keeping = useKeeping(frame, src, write);
  const saves = useSaves(frame);
  const [asking, setAsking] = useState(false);
  const stays = useRef<HTMLButtonElement>(null);
  const served = useServed();
  // Drawn again with nothing to serve it, the frame would show the browser's own page of a refusal: ours in its place.
  const goneRef = useRef(false);
  goneRef.current = served.gone;
  const [lost, setLost] = useState(false);
  // The keyboard is the prototype's, whenever the window is come to and nothing here is asked.
  useEffect(() => {
    const back = () => !saves.asked && !asking && frame.current?.focus();
    back();
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, [saves.asked, asking, keeping.drawn]);
  useEffect(() => stays.current?.focus(), [asking]);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey) return;
      const press = { e: event.shiftKey ? saves.leave : saves.save, o: () => keeping.kept && setAsking(true) }[event.key.toLowerCase()];
      if (!press) return;
      event.preventDefault();
      press();
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });
  const over = () => {
    setAsking(false);
    keeping.startOver();
  };
  return (
    <>
      {lost ? (
        <div class="run-gone" role="alert">
          <p>{GONE}</p>
          <button type="button" onClick={served.again}>
            Try again
          </button>
        </div>
      ) : (
        <iframe key={keeping.drawn} ref={frame} src={src} title={document.title} sandbox="allow-scripts" allow="fullscreen" referrerpolicy="no-referrer" onLoad={(event) => (goneRef.current ? setLost(true) : (event.currentTarget.classList.add('has-come'), keeping.loaded()))} />
      )}
      <Saves saves={saves} title={name} />
      <footer>
        {served.gone && !lost ? (
          <>
            <span role="alert">{GONE}</span>
            <button type="button" onClick={served.again}>
              Try again
            </button>
          </>
        ) : asking ? (
          <>
            <span role="alert">Take away what you made in it?</span>
            <button type="button" onClick={over}>
              Start over
            </button>
            <button type="button" ref={stays} onClick={() => setAsking(false)}>
              Keep it
            </button>
          </>
        ) : (
          <>
            <span role="status">
              {keeping.blank && keeping.kept ? `Version ${version} shows nothing. It may not get on with what you made in an earlier one.` : `A prototype, version ${version}.${keeping.kept ? ' What you made in it is kept.' : ''}`}
            </span>
            {keeping.kept && (
              <button type="button" onClick={() => (keeping.blank ? over() : setAsking(true))} aria-keyshortcuts="Alt+O">
                Start over
              </button>
            )}
          </>
        )}
      </footer>
    </>
  );
}

render(<Run />, held);
