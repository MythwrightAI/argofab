// A file the prototype on show offers to save (argofab-81, decision 0046): asked of the person in a small card, what it is
// and how large, and made a download by the page around it at their press and never before. Heard from that frame alone,
// one at a time, its name and bytes fixed as it was asked; while one is asked of, for two seconds after Not now and in
// full screen, no other is taken. The keyboard comes to the card and never to Save, so no key meant for the prototype
// saves anything.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Offer } from '../shared/saves.ts';
import { MOST_SAVED, offerOf } from '../shared/saves.ts';

const PAUSE_MS = 2_000;

interface Asked {
  offer: Offer;
  bytes: ArrayBuffer;
}

/** The file asked of now, and the two answers to it. */
export function useSaves(frame: { current: HTMLIFrameElement | null }): { asked: Asked | null; save: () => void; leave: () => void } {
  const [asked, setAsked] = useState<Asked | null>(null);
  const now = useRef(asked);
  now.current = asked;
  const free = useRef(0);
  useEffect(() => {
    const heard = (event: MessageEvent) => {
      const said = event.data as { type?: unknown; name?: unknown; bytes?: unknown; size?: unknown } | null;
      if (!event.source || event.source !== frame.current?.contentWindow || said?.type !== 'argofab:save') return;
      if (now.current || document.fullscreenElement || Date.now() < free.current) return;
      // One too large is told by its size alone; what is there is measured here, whatever the page says of it.
      const bytes = said.bytes instanceof ArrayBuffer ? said.bytes : null;
      if (!bytes && !(Number(said.size) > MOST_SAVED)) return;
      now.current = { offer: offerOf(said.name, bytes ? bytes.byteLength : Number(said.size)), bytes: bytes ?? new ArrayBuffer(0) };
      setAsked(now.current);
    };
    window.addEventListener('message', heard);
    return () => window.removeEventListener('message', heard);
  }, []);
  const done = () => {
    setAsked(null);
    frame.current?.focus();
  };
  return {
    asked,
    save: () => {
      if (!asked || 'refused' in asked.offer) return;
      // Never the page's own word for what it is: the system goes by the name, which is of a kind on the list.
      const address = URL.createObjectURL(new Blob([asked.bytes], { type: 'application/octet-stream' }));
      Object.assign(document.createElement('a'), { href: address, download: asked.offer.name }).click();
      window.setTimeout(() => URL.revokeObjectURL(address), 60_000);
      done();
    },
    leave: () => {
      if (!asked) return;
      free.current = Date.now() + PAUSE_MS;
      done();
    },
  };
}

export function Saves({ saves: { asked, save, leave }, title }: { saves: ReturnType<typeof useSaves>; title: string }) {
  const card = useRef<HTMLElement>(null);
  // Before it is drawn, in the same task that puts it in the page: a key pressed as soon as it shows is the card's, never
  // the prototype's, which held the keyboard until then (argofab-120: after paint, a key could land in between).
  useLayoutEffect(() => card.current?.focus(), [asked]);
  if (!asked) return null;
  const { offer } = asked;
  return (
    <section ref={card} tabIndex={-1} class="simulation-offer prototype-saves arrive" role="alertdialog" aria-label="A file to save">
      {'refused' in offer ? (
        <p>{offer.refused}</p>
      ) : (
        <>
          <p class="simulation-offer-title">{title} offers a file</p>
          <p class="simulation-offer-said">
            {offer.name}: {offer.kind}, {offer.size}
          </p>
        </>
      )}
      <div class="simulation-offer-acts">
        {!('refused' in offer) && (
          <button type="button" class="mg-button primary" onClick={save} data-tip="Save it as a file" data-tip-key="Alt+E">
            Save
          </button>
        )}
        <button type="button" class="mg-button" onClick={leave} data-tip="Put it away, saving nothing" data-tip-key="Alt+Shift+E">
          {'refused' in offer ? 'Close' : 'Not now'}
        </button>
      </div>
    </section>
  );
}
