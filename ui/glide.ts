// The plain parts of the pill's gliding pane (glide.tsx): where it stands for a segment, and whether a move glides.

/** A box, in pixels. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The row as the pane inside it reckons from: where it is drawn, its border, and how far it is scrolled. */
export interface RowBox extends Box {
  clientLeft: number;
  clientTop: number;
  scrollLeft: number;
}

/** Where the pane stands for a segment drawn at `tab`: from the row's padding edge, as wide and tall as the segment. */
export function glideTo(tab: Box, row: RowBox): Box {
  return { left: tab.left - row.left - row.clientLeft + row.scrollLeft, top: tab.top - row.top - row.clientTop, width: tab.width, height: tab.height };
}

/**
 * Whether a move glides or is put at once: where it was shown before and may move, to another segment, or on from
 * where it is while it glides (the segment it goes to changing size as it is chosen: a "new" mark going away).
 */
export function glides(ask: { shown: boolean; other: boolean; moving: boolean; still: boolean }): boolean {
  return ask.shown && (ask.other || ask.moving) && !ask.still;
}

/** How long the pane glides, in milliseconds, and how. */
export const GLIDE_MS = 280;
export const GLIDE_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';

