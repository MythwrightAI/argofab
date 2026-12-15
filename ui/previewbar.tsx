// The row above a question's preview (decision 0040): moon glass's `PaletteBar`, a row an app adds its tools to, the
// preview's colours first. The owner, 2026-12-14: "there will probably be other things we want to add there": a new
// tool is a child of the bar here. The first is New theme ("let them add a new theme if they want"): the colours as
// they now stand, saved under a name the person gives, a choice of the question and an answer to the agent at once.
// Nothing is drawn where the preview shown says no palette.

import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PaletteColour } from '../../moonglass/src/preact/index.ts';
import { PaletteBar } from '../../moonglass/src/preact/index.ts';
import { send } from './live.ts';
import { usePreviewPalette } from './palette.tsx';

/** What the bar is given: the box the preview's frames are in, and the one shown. */
export interface PreviewProps {
  box: RefObject<HTMLElement | null>;
  showing: string | null;
}

export function PreviewBar({ box, showing }: PreviewProps) {
  const colours = usePreviewPalette(box, showing);
  const [said, setSaid] = useState('');
  const told = said || (colours.told ? `Your agent was told: ${colours.told}` : '');
  return (
    <PaletteBar palette={colours.palette} colours={colours.colours} onChange={colours.change} onReset={colours.reset} label="Tools for what is shown" said={told || undefined}>
      {colours.palette?.length && colours.of ? <NewTheme key={colours.of} of={colours.of} version={colours.version} palette={colours.palette} colours={colours.colours} said={setSaid} /> : null}
    </PaletteBar>
  );
}

/** New theme: a name asked in the bar, then the colours as they stand sent as a theme of the person's own. */
function NewTheme({ of, version, palette, colours, said }: { of: string; version: number; palette: readonly PaletteColour[]; colours: Readonly<Record<string, string>>; said: (words: string) => void }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // The name's box takes the keyboard as it opens, so what is typed is the name, never a key of the interview.
  useEffect(() => {
    if (naming) requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }, [naming]);
  const save = async () => {
    if (sending) return;
    setSending(true);
    try {
      await send('/api/theme', { of, version, name, colours: palette.map((one) => ({ name: one.name, vars: one.vars, value: (colours[one.name] ?? one.value).toLowerCase() })) });
      said(`"${name.trim()}" is a choice of the question now, and your agent was told.`);
      setNaming(false);
      setName('');
    } catch (failed) {
      said((failed as Error).message);
    }
    setSending(false);
  };
  if (!naming)
    return (
      <button type="button" class="mg-button quiet new-theme" onClick={() => (said(''), setNaming(true))} data-tip="Save these colours as a theme of your own: a choice of the question">
        New theme
      </button>
    );
  return (
    <form
      class="new-theme-naming mg-fields-small"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) void save();
      }}
      onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), setNaming(false))}
    >
      <input ref={field} class="mg-input" aria-label="The theme's name" placeholder="Name the theme" maxLength={40} value={name} onInput={(event) => setName(event.currentTarget.value)} />
      <button type="submit" class="mg-button quiet" disabled={!name.trim() || sending}>
        Save
      </button>
    </form>
  );
}
