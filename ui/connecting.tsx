// A composer with no agent at it (argofab-104): Connect agent stands where Send is, and the lines to paste open by it,
// on the front screen, under the interview's slides and in the drawer beside a view alike. Enter with nothing written
// opens them too; with something written it sends it, kept in the interview, and whichever agent connects reads it
// first; Send stands beside Connect agent then, for who has no keyboard. Nothing is taken from the person: what is half
// written stays in the field.

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { usePresence } from '../../moonglass/src/preact/index.ts';
import { useAsked } from './keys.tsx';
import type { Program } from './lines.tsx';
import { ConnectLines } from './lines.tsx';
import type { Told } from './live.ts';

/** No agent there: none has joined, or the one that did has been silent for longer than it may be. */
export const nobodyThere = (told: Told | null): boolean => !told?.agent || (!told.working && !told.listening);

interface Asked {
  holder: RefObject<HTMLElement | null>;
  /** Nobody is there, so Connect agent is. */
  on: boolean;
  /** Whether Enter now has something to send: it goes on as Send does. */
  sends?: () => boolean;
  /** Held in a Mythwright channel with nothing sent yet (the front screen). */
  channel?: boolean;
  runOne?: (program: Program) => void;
  /** Held in a channel that is there: the ways into it have a page of their own. */
  page?: (() => void) | null;
  /** The lines open under the field (the front screen's), and not over it. */
  under?: boolean;
}

/** What a composer with nobody at it has: `end` in Send's place, the lines, and Enter heard before the composer does. */
export function useConnecting({ holder, on, sends = () => false, channel = false, runOne = () => undefined, page = null, under = false }: Asked): { end: ComponentChildren; lines: ComponentChildren; onKeyDownCapture: (event: KeyboardEvent) => void; putAway: () => void } {
  const [asking, setAsking] = useState(false);
  // The lines pop from Connect agent and leave the same way, however they are dismissed (Esc, a click outside, Connect
  // agent again, an agent connecting); moon glass's presence decides whether they move.
  const shown = usePresence(asking && on, { kind: 'pop', origin: under ? 'top right' : 'bottom right' });
  // Each opening (Enter, Connect agent) puts the keyboard on the lines' first option, again if they are open already.
  const [opened, setOpened] = useState(0);
  const open = () => {
    if (page) return page();
    setAsking(true);
    setOpened((times) => times + 1);
  };
  const field = () => holder.current?.querySelector<HTMLTextAreaElement>('.mg-composer-field');
  // Put away: the keyboard, if it was in them, goes back to the field, whose words were never touched.
  const putAway = () => {
    setAsking(false);
    if (document.activeElement?.closest('.front-lines')) field()?.focus();
  };
  useEffect(() => {
    if (!on) putAway();
  }, [on]);
  // Whether there is something to send now: read again as words, files and choices come and go.
  const [some, setSome] = useState(false);
  useLayoutEffect(() => {
    const at = holder.current;
    if (!on || !at) return;
    const read = () => setSome(sends());
    read();
    const files = new MutationObserver(read);
    files.observe(at, { childList: true, subtree: true });
    at.addEventListener('input', read);
    return () => {
      files.disconnect();
      at.removeEventListener('input', read);
    };
  });
  useAsked('connect', () => on && holder.current?.offsetParent && open());
  return {
    end: on ? (
      <>
        <button type="button" class="front-connect" onMouseDown={(event) => event.preventDefault()} onClick={() => (asking ? putAway() : open())} aria-expanded={asking}>
          Connect agent
        </button>
        {some && (
          // The composer draws its own Send only where nothing stands in its place: this one is Enter, pressed for them.
          <button type="button" class="mg-composer-button mg-composer-send" aria-label="Send" data-tip="Send: kept until an agent connects" data-tip-key="Enter" onMouseDown={(event) => event.preventDefault()} onClick={() => field()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))}>
            <svg viewBox="0 0 18 18" aria-hidden="true">
              <path d="M2.6 15.2 16 9 2.6 2.8l2 6.2zM4.6 9H10" />
            </svg>
          </button>
        )}
      </>
    ) : undefined,
    lines: shown.rendered && <ConnectLines shown={shown} opened={opened} close={putAway} channel={channel} runOne={runOne} />,
    // Heard before the composer, which would send nothing from an empty field (Shift+Enter is still a new line).
    onKeyDownCapture: (event) => {
      if (!on || event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      if (!(event.target as Element | null)?.matches?.('.mg-composer-field') || sends()) return;
      event.preventDefault();
      event.stopPropagation();
      open();
    },
    putAway,
  };
}

let pageOf: () => void = () => undefined;
/** The page of ways into a channel that is there (main.tsx), for the composers of its interview. */
export const setWays = (open: () => void): void => void (pageOf = open);

/** The same in an interview: written words, files or a choice pressed are something to send. */
export function useNobody(holder: RefObject<HTMLElement | null>, told: Told | null, chosen = false) {
  return useConnecting({
    holder,
    on: nobodyThere(told),
    sends: () => chosen || Boolean(holder.current?.querySelector<HTMLTextAreaElement>('.mg-composer-field')?.value.trim() || holder.current?.querySelector('.mg-composer-chips li')),
    page: told?.channel ? pageOf : null,
  });
}
