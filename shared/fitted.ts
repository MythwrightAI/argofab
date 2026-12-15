// The size a page beside a question is laid out at, so that all of it is seen in the box it has (argofab-41, -74): pure,
// tested alone, and to go with the box into moon glass (moonglass-142). The page says how much room it was laid out in
// and how much it takes (server/framed.ts); this answers the size to lay it out at next, which the box then scales to
// itself, or none where it fits as it is.
//
// A page taller than its room is given more of the box's own shape, wider as well as taller: one that can lay itself
// out wide does, and its words stay larger than if it were made small as a narrow column. How much more is found in a
// few tries, since a page's height changes with its width: by the root of what is over while its words may be flowing
// into the width, then by all of it, which a page of a fixed height needs. One wider than its room has a width of its
// own, and is laid out at the size it says.

export interface Size {
  w: number;
  h: number;
}

/** What has been found of a page so far; begun again when its box changes. */
export interface Fitting {
  /** The size it is laid out at; none while it fills the box. */
  size?: Size;
  /** The room the last answer was made from: a word from that room, come late, is no news. */
  from?: Size;
  tries: number;
}

export const UNFITTED: Fitting = { tries: 0 };

/** How often a page is given more room before the size it says is taken as it is. */
const TRIES = 5;
const near = (a: Size | undefined, b: Size) => Boolean(a) && Math.abs(a!.w - b.w) <= 1 && Math.abs(a!.h - b.h) <= 1;

/** What a page said (`took`, laid out in `room`) makes of what was known; the same object where nothing changes. */
export function refitted(was: Fitting, took: Size, room: Size, flows: boolean): Fitting {
  const placed = near(was.size, room);
  if (was.size && !placed && near(was.from, room)) return was;
  const over = { w: took.w > room.w + 1, h: took.h > room.h + 1 };
  if (!over.w && !over.h) return placed || !was.size ? was : { tries: 0 };
  if (flows && over.h && !over.w && was.tries < TRIES) {
    const beyond = took.h / room.h;
    const by = was.tries < 2 ? Math.sqrt(beyond) : beyond * 1.01;
    return { size: { w: Math.round(room.w * by), h: Math.round(room.h * by) }, from: room, tries: was.tries + 1 };
  }
  return near(was.size, took) ? was : { size: { w: took.w, h: took.h }, from: room, tries: was.tries };
}
