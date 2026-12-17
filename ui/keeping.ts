// What the prototype on show keeps (argofab-81, decision 0046): heard from its frame alone, as words handed on and never
// read, at most once a second. Start over takes it away and draws the page anew; what the page it was still says as it
// goes is from a frame no longer on show, and is not heard. The panel and Run's window (run.tsx) both keep so, each by a
// `write` of its own.

import { useEffect, useRef, useState } from 'preact/hooks';

const EACH_MS = 1_000;
/** The most the browser lets a page send as it goes. */
const MOST_GOING = 60_000;

export interface Held {
  kept: boolean;
  mark: string;
}
/** Asks the server (`null`), or sends it what to keep, nothing being Start over. */
export type Write = (words: string | null, going?: boolean) => Promise<Held>;

/** A `Write` to an address of this server, with what proves who asks. */
export const writesTo = (address: string, proof: () => Record<string, string>): Write => async (words, going = false) => {
  const answer = await fetch(address, words === null ? { headers: proof() } : { method: 'POST', headers: { ...proof(), 'content-type': 'application/octet-stream' }, body: words, keepalive: going && words.length < MOST_GOING });
  if (!answer.ok) throw Object.assign(new Error(`The server answered ${answer.status}.`), { status: answer.status });
  return (await answer.json()) as Held;
};

/** How long after its frame has loaded a page of ours would have said it opened, and how often it is drawn again for it. */
const SAYS_MS = 400;
const AGAIN = { most: 3, within: 10_000 };

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Keeps what the page in `frame` says, until stopped; `heard` is told what came of it. */
export function keep(frame: () => Window | null | undefined, write: Write, heard: (what: { kept?: boolean; blank?: true; again?: true }) => void): { stop: () => void; startOver: () => Promise<void>; loaded: () => void } {
  let now: string | null = null;
  let timer = 0;
  let last = 0;
  let ours: string | null = null;
  let ended = false;
  let opened = 0;
  let loads = 0;
  let busy: Promise<unknown> = Promise.resolve();
  let queued = 0;
  const send = (going = false): Promise<unknown> => {
    window.clearTimeout(timer);
    timer = 0;
    if (now === null) return busy;
    const words = now;
    now = null;
    last = Date.now();
    const mine = ++queued;
    busy = busy.then(async () => {
      // Only the latest words are written: older ones still waiting for the server's pace would overwrite them later.
      for (let tries = 0; tries < 5 && mine === queued; tries++) {
        try {
          const held = await write(words, going);
          ours = held.mark;
          return heard({ kept: held.kept });
        } catch (failed) {
          // Too soon: again in a second, unless the page has said something newer by then.
          if ((failed as { status?: number }).status !== 429) return;
          await wait(EACH_MS);
          if (now !== null) return;
        }
      }
    });
    return busy;
  };
  const hears = (event: MessageEvent) => {
    if (ended || !event.source || event.source !== frame()) return;
    const said = event.data as { type?: unknown; kept?: unknown; mark?: unknown; carried?: unknown } | null;
    if (said?.type === 'argofab:blank') heard({ blank: true });
    // The page has opened again by itself, perhaps with what was kept before its last words were: it is drawn once more,
    // unless it carried its last words itself (given.ts) and has just told them.
    if (said?.type === 'argofab:kept') {
      opened += 1;
      void send().then(() => ours !== null && !ended && said.carried !== true && ours !== said.mark && heard({ again: true }));
    }
    if (said?.type !== 'argofab:keep' || typeof said.kept !== 'string' || !said.kept) return;
    now = said.kept;
    if (!timer) timer = window.setTimeout(send, Math.max(0, EACH_MS - (Date.now() - last)));
  };
  const goes = () => void send(true);
  window.addEventListener('message', hears);
  window.addEventListener('pagehide', goes);
  void write(null).then((held) => !ended && heard({ kept: held.kept }), () => undefined);
  const stop = () => {
    if (ended) return;
    window.removeEventListener('message', hears);
    window.removeEventListener('pagehide', goes);
    void send();
    ended = true;
  };
  // Where the frame has loaded and what is in it never said it opened, it is no prototype but an answer of the server's: a
  // page of no origin that opens itself again carries no sign-in, and one asked for as another window of this browser
  // signs in carries the last one's. It is drawn again, by an address made anew, its last words kept first.
  const loaded = () => {
    const load = ++loads;
    window.setTimeout(() => !ended && opened < load && void send().then(() => !ended && heard({ again: true })), SAYS_MS);
  };
  return {
    stop,
    loaded,
    startOver: async () => {
      now = null;
      ended = true;
      await busy;
      await write('');
    },
  };
}

/** The same for as long as a component shows that frame: how often it was drawn anew, how often begun as a frame of its
 *  own (Start over), and what to say of it. A frame drawn again in the same element keeps its name, and with it the last
 *  words of a page that opened itself again and was refused (given.ts): the server refuses a page of no origin that
 *  reloads itself, and what it said as it went has no sender by the time it is heard (argofab-122). */
export function useKeeping(frame: { current: HTMLIFrameElement | null }, address: string, write: Write): { drawn: number; fresh: number; kept: boolean; blank: boolean; loaded: () => void; startOver: () => void } {
  const [drawn, setDrawn] = useState(0);
  const [fresh, setFresh] = useState(0);
  const [kept, setKept] = useState(false);
  const [blank, setBlank] = useState(false);
  const keeping = useRef<ReturnType<typeof keep> | null>(null);
  // One that goes away as soon as it is drawn is let be after a few times.
  const agains = useRef<number[]>([]);
  useEffect(() => {
    setBlank(false);
    if (!address) return;
    const one = keep(
      () => frame.current?.contentWindow,
      write,
      (what) => {
        if (what.kept !== undefined) setKept(what.kept);
        if (what.blank) setBlank(true);
        agains.current = agains.current.filter((at) => Date.now() - at < AGAIN.within);
        if (!what.again || agains.current.length >= AGAIN.most) return;
        agains.current.push(Date.now());
        setDrawn((was) => was + 1);
      },
    );
    keeping.current = one;
    return one.stop;
  }, [address, drawn]);
  const anew = () => (setFresh((was) => was + 1), setDrawn((was) => was + 1));
  return { drawn, fresh, kept, blank, loaded: () => keeping.current?.loaded(), startOver: () => void keeping.current?.startOver().then(anew, anew) };
}
