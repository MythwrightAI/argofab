// The preview's colours (decision 0040), on moon glass's framed page's palette (its decision 0157). A frame whose page
// says its palette (the prototype, or a visual the agent wrote) says its colours to the panel as it loads; the person
// picks one in the bar above the preview (moon glass's `PaletteBar`), and every frame showing that preview takes the
// colour as it moves. Once the moving has rested, what they set goes to the agent as an answer (an entry `palette`,
// said in words and as JSON); Reset puts the agent's colours back. What is the panel's own here: the colours kept in the
// session, given to every frame of a preview (the prototype at each anchor, and the Prototype view), and told.

import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { PaletteColour } from '../../moonglass/src/preact/index.ts';
import { paletteHeard, paletteHello, paletteSet } from '../../moonglass/src/preact/index.ts';
import type { ColourSet } from '../shared/palette.ts';
import { hostWord, send, useTold } from './live.ts';

/** How long a colour rests before it is sent: a drag across the picker is many colours, and the agent hears one. */
const REST_MS = 700;

/** What a preview is, for its colours: the prototype at any anchor, a visual page by its name. */
export function ofShown(one: string): string {
  return one.startsWith('prototype') ? 'prototype' : one;
}

/** The frames in a box, each with what it shows. */
function framesIn(box: HTMLElement | null): { frame: HTMLIFrameElement; of: string }[] {
  return [...(box?.querySelectorAll<HTMLIFrameElement>('iframe[data-of]') ?? [])].map((frame) => ({ frame, of: frame.dataset.of ?? '' }));
}

export interface Palettes {
  /** Each preview's palette as its frame said it, by what it is. */
  heard: Record<string, PaletteColour[]>;
  /** The colours set on a preview, by name: the person's as they stand, sent or still moving. */
  setOn: (of: string) => Record<string, string>;
  change: (of: string, name: string, hex: string) => void;
  reset: (of: string) => void;
  /** The last change the agent was told, for a few seconds. */
  told: string;
}

/**
 * Hears the palettes of the frames in a box (each `iframe[data-of]`) and gives each the colours the person set on what
 * it shows: those kept in the session, or those being moved now. `editable` false gives the colours and sends nothing.
 */
export function usePalettes(box: RefObject<HTMLElement | null>, editable: boolean): Palettes {
  const told = useTold();
  const state = told?.session?.state;
  const version = state?.prototype?.version ?? 0;
  const [heard, setHeard] = useState<Record<string, PaletteColour[]>>({});
  // What the person moved and the agent has not been told yet, or told and the session not yet back with it.
  const [moving, setMoving] = useState<Record<string, Record<string, string>>>({});
  const [toldLine, setTold] = useState('');
  const timers = useRef<Record<string, number>>({});
  // Each preview's count of moves, so a send answered after a later move lets go of nothing; and the entry each waits on.
  const moves = useRef<Record<string, number>>({});
  const waitingFor = useRef<Record<string, number>>({});
  const palettesNow = useRef(state?.palettes);
  palettesNow.current = state?.palettes;
  const kept = (of: string): Record<string, string> => {
    const one = state?.palettes?.[of];
    if (!one || (of === 'prototype' && one.version !== version)) return {};
    return Object.fromEntries(one.colours.map((each) => [each.name, each.value]));
  };
  const setOn = (of: string) => moving[of] ?? kept(of);
  const latest = useRef(setOn);
  latest.current = setOn;

  // What was moved is let go once the session holds it (or it was refused: then the session's stands).
  const letGo = () => {
    const done = Object.keys(waitingFor.current).filter((of) => (palettesNow.current?.[of]?.seq ?? 0) >= waitingFor.current[of]!);
    if (!done.length) return;
    for (const of of done) delete waitingFor.current[of];
    setMoving((was) => Object.fromEntries(Object.entries(was).filter(([of]) => !done.includes(of))));
  };
  useEffect(letGo, [state?.palettes]);

  // Each frame given the colours set on what it shows, whenever they change.
  const given = JSON.stringify(framesIn(box.current).map(({ of }) => [of, setOn(of)]));
  useLayoutEffect(() => {
    for (const { frame, of } of framesIn(box.current)) frame.contentWindow?.postMessage(paletteSet(hostWord(), setOn(of)), '*');
  }, [given, heard]);

  useEffect(() => {
    // The box is looked for as each word comes: it may be drawn after this begins (the Prototype view's, once there is one).
    const heardOne = (event: MessageEvent) => {
      const palette = paletteHeard(event.data, hostWord());
      if (!palette) return;
      const found = framesIn(box.current).find(({ frame }) => frame.contentWindow && frame.contentWindow === event.source);
      if (!found) return;
      setHeard((was) => (JSON.stringify(was[found.of]) === JSON.stringify(palette) ? was : { ...was, [found.of]: palette }));
      // A frame just loaded takes the colours set on it at once.
      found.frame.contentWindow?.postMessage(paletteSet(hostWord(), latest.current(found.of)), '*');
    };
    const ask = (event: Event) => {
      const frame = event.target as HTMLIFrameElement;
      if (frame.tagName === 'IFRAME' && frame.dataset.of && box.current?.contains(frame)) frame.contentWindow?.postMessage(paletteHello(hostWord()), '*');
    };
    window.addEventListener('message', heardOne);
    // A frame's load does not bubble; heard on the way down.
    document.addEventListener('load', ask, true);
    for (const { frame } of framesIn(box.current)) frame.contentWindow?.postMessage(paletteHello(hostWord()), '*');
    return () => {
      window.removeEventListener('message', heardOne);
      document.removeEventListener('load', ask, true);
    };
  }, [box]);

  useEffect(() => () => Object.values(timers.current).forEach((one) => window.clearTimeout(one)), []);

  const tell = async (of: string, colours: Record<string, string>) => {
    const move = moves.current[of];
    const palette = heard[of] ?? [];
    const sent: ColourSet[] = palette.filter((one) => colours[one.name] && colours[one.name] !== one.value).map((one) => ({ name: one.name, vars: one.vars, value: colours[one.name]!, was: one.value }));
    try {
      const answer = await send<{ entry?: { seq?: number; change?: string } }>('/api/palette', { of, version: of === 'prototype' ? version : 0, colours: sent });
      if (moves.current[of] === move) waitingFor.current[of] = answer.entry?.seq ?? 0;
      const change = answer.entry?.change ?? '';
      if (change) setTold(change);
      window.setTimeout(() => setTold((now) => (now === change ? '' : now)), 6_000);
    } catch {
      // As they were, or the interview is over: the session's colours stand.
      if (moves.current[of] === move) waitingFor.current[of] = 0;
    }
    letGo();
  };
  const change = (of: string, name: string, hex: string) => {
    if (!editable) return;
    const next = { ...setOn(of), [name]: hex };
    moves.current[of] = (moves.current[of] ?? 0) + 1;
    delete waitingFor.current[of];
    setMoving((was) => ({ ...was, [of]: next }));
    window.clearTimeout(timers.current[of]);
    timers.current[of] = window.setTimeout(() => void tell(of, next), REST_MS);
  };
  const reset = (of: string) => {
    if (!editable) return;
    moves.current[of] = (moves.current[of] ?? 0) + 1;
    delete waitingFor.current[of];
    window.clearTimeout(timers.current[of]);
    setMoving((was) => ({ ...was, [of]: {} }));
    void tell(of, {});
  };
  return { heard, setOn, change, reset, told: toldLine };
}

/** The palette of the preview shown, and what to draw it with in moon glass's `PaletteBar`; none where it says none. */
export function usePreviewPalette(box: RefObject<HTMLElement | null>, showing: string | null) {
  const told = useTold();
  const editable = told?.session?.state.phase !== 'approved';
  const palettes = usePalettes(box, editable);
  const of = showing ? ofShown(showing) : null;
  const palette = (editable && of && palettes.heard[of]) || null;
  return {
    of,
    version: of === 'prototype' ? (told?.session?.state.prototype?.version ?? 0) : 0,
    palette,
    colours: of ? palettes.setOn(of) : {},
    change: (name: string, hex: string) => of && palettes.change(of, name, hex),
    reset: () => of && palettes.reset(of),
    told: palettes.told,
  };
}
