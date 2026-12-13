// The glass field (views.css), as the composer does not do it itself: it scrolls only once it is as tall as it grows,
// and its letters sit on the row's middle whatever the font.
//
// moon glass's composer sizes the field to its words up to a number of lines; past that its words overflow, and the
// field is marked `data-full` so it may scroll. Below that it never shows a scrollbar, whatever a fraction of a pixel
// does.
//
// Where a font sits in its line depends on its ascent and descent: with one font the letters are centred, with another
// (Segoe UI on Windows) they sit low. The middle of the lower-case letters (half the x-height above the baseline) is
// measured for the font the page has, and the field's padding moved by whole pixels (--field-shift) so that middle is
// the line's: the field keeps its height, and the + and Send icons, centred on the row, line up with the words.

/** Marks a glass field full while its words are more than it shows. */
function mark(target: EventTarget | null): void {
  if (!(target instanceof HTMLTextAreaElement) || !target.matches('.glass .mg-composer-field')) return;
  // After the composer has sized it for these words (its layout effect, this frame).
  requestAnimationFrame(() => target.toggleAttribute('data-full', target.scrollHeight > target.clientHeight + 1));
}

/** The glass field's line and type (views.css). */
const LINE = 26;
const SIZE = 17;

/** How far below the line's middle the font draws the middle of its lower-case letters, in whole pixels. */
export function letterShift(ascent: number, descent: number, xHeight: number, line = LINE): number {
  const baseline = (line - (ascent + descent)) / 2 + ascent;
  return Math.round(baseline - xHeight / 2 - line / 2);
}

function centreLetters(): void {
  const family = getComputedStyle(document.body).fontFamily;
  const pen = document.createElement('canvas').getContext('2d');
  if (!pen) return;
  pen.font = `400 ${SIZE}px ${family}`;
  const x = pen.measureText('x');
  if (!x.fontBoundingBoxAscent) return;
  document.documentElement.style.setProperty('--field-shift', `${letterShift(x.fontBoundingBoxAscent, x.fontBoundingBoxDescent, x.actualBoundingBoxAscent)}px`);
}

export function markFullFields(): void {
  document.addEventListener('input', (event) => mark(event.target), true);
  centreLetters();
  void document.fonts?.ready.then(centreLetters);
}
