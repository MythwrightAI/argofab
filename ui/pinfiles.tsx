// The files sent with a comment, under its words in the pin's thread (argofab-51): moon glass's Attachments, a picture as
// itself, opened in its Viewer. Moon glass's Pins says only words in a thread, so they are drawn into the lines it
// draws, each into a box of its own at the line's end; once a thread carries files there, this file goes.

import { render } from 'preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Attachments, Viewer } from '../../moonglass/src/preact/index.ts';
import type { Viewable } from '../../moonglass/src/preact/index.ts';
import type { Attached, PinFolded } from '../shared/session.ts';
import { shown } from './live.ts';

/** Draws the files of the open thread, and their viewer; what it returns goes among the Pins' children. */
export function usePinFiles(session: string, pins: readonly PinFolded[], again: unknown): ComponentChildren {
  const mark = useRef<HTMLSpanElement>(null);
  const boxes = useRef(new Set<HTMLElement>());
  const [viewing, setViewing] = useState<{ items: Viewable[]; at: number } | null>(null);
  const open = useRef(false);
  open.current = viewing !== null;

  const letGo = (box: HTMLElement) => {
    render(null, box);
    box.remove();
    boxes.current.delete(box);
  };
  const draw = () => {
    for (const box of [...boxes.current]) if (!box.isConnected) letGo(box);
    const dialog = mark.current?.parentElement?.querySelector<HTMLElement>(':scope > .mg-pins-layer > .mg-pin-dialog');
    const number = Number(dialog?.querySelector('.mg-pin-head span')?.textContent?.match(/\d+/)?.[0]);
    const thread = pins.find((one) => one.number === number)?.thread;
    dialog?.querySelectorAll<HTMLElement>('.mg-pin-thread > li').forEach((line, nth) => {
      const files: Attached[] = thread?.[nth]?.files ?? [];
      const said = files.map((one) => one.id).join(' ');
      const was = line.querySelector<HTMLElement>(':scope > .pin-files');
      if ((was?.dataset.files ?? '') === said) return;
      if (was) letGo(was);
      if (!files.length) return;
      const box = document.createElement('div');
      box.className = 'pin-files';
      box.dataset.files = said;
      line.append(box);
      boxes.current.add(box);
      const items = files.map((one) => ({ name: one.name, type: one.type, size: one.size, url: shown(`/api/files/${session}/${one.id}`) }));
      render(<Attachments items={items} label="Attached" look="message" onOpen={(at) => (setViewing({ items, at }), true)} />, box);
    });
  };
  // Drawn again as the thread is, and as a pin is opened, which only moon glass's Pins knows.
  const now = useRef(draw);
  now.current = draw;
  useLayoutEffect(draw);
  useLayoutEffect(() => {
    const around = mark.current?.parentElement;
    if (!around) return;
    const seen = new MutationObserver(() => now.current());
    seen.observe(around, { childList: true, subtree: true });
    return () => {
      seen.disconnect();
      for (const box of [...boxes.current]) letGo(box);
    };
  }, [again]);
  // Esc puts the picture away and leaves the thread open: heard before the Pins' own, which closes the thread.
  useEffect(() => {
    const away = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !open.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setViewing(null);
    };
    window.addEventListener('keydown', away, true);
    return () => window.removeEventListener('keydown', away, true);
  }, []);
  return (
    <>
      <span ref={mark} hidden />
      {viewing && <Viewer items={viewing.items} at={viewing.at} open look="plain" onAt={(at) => setViewing({ ...viewing, at })} onClose={() => setViewing(null)} />}
    </>
  );
}
