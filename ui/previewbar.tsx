// The row above a question's preview (decision 0040): moon glass's `PaletteBar`, a row an app adds its tools to, the
// preview's colours first. The owner, 2026-12-14: "there will probably be other things we want to add there": a new
// tool is a child of the bar here. Nothing is drawn where the preview shown says no palette and no tool has anything.

import type { RefObject } from 'preact';
import { PaletteBar } from '../../moonglass/src/preact/index.ts';
import { usePreviewPalette } from './palette.tsx';

/** What the bar is given: the box the preview's frames are in, and the one shown. */
export interface PreviewProps {
  box: RefObject<HTMLElement | null>;
  showing: string | null;
}

export function PreviewBar({ box, showing }: PreviewProps) {
  const colours = usePreviewPalette(box, showing);
  return (
    <PaletteBar palette={colours.palette} colours={colours.colours} onChange={colours.change} onReset={colours.reset} label="Tools for what is shown" said={colours.told ? `Your agent was told: ${colours.told}` : undefined} />
  );
}
