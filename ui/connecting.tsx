// A composer with no agent at it (argofab-104): Connect agent stands where Send is, and the lines to paste open by it,
// on the front screen, under the interview's slides and in the drawer beside a view alike. Enter with nothing written
// opens them too; with something written it sends it, kept in the interview, and whichever agent connects reads it
// first. Nothing is taken from the person: what is half written stays in the field.

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useState } from 'preact/hooks';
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
  useAsked('connect', () => on && holder.current?.offsetParent && open());
  return {
    end: on ? (
      <button type="button" class="front-connect" onMouseDown={(event) => event.preventDefault()} onClick={() => (asking ? putAway() : open())} aria-expanded={asking}>
        Connect agent
      </button>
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
