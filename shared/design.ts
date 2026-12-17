// Design your own (argofab-40), as plain values: where it is offered, a choice's picture read as shapes on the slate,
// and what is drawn as the two files that go with the answer. The slate is moon glass's sketch canvas (its decision 0163).

import type { SketchShape } from '../../moonglass/src/core/sketch.ts';
import { hexOfComputed, readShapes } from '../../moonglass/src/core/sketch.ts';

/** The last choice of a question whose choices carry pictures: the person's own drawing. */
export const DESIGN_OWN = 'Design your own';

/** The most shapes a choice's picture is copied in as. */
const MOST_COPIED = 40;

/** Whether a question offers Design your own: its choices carry pictures, it is not the services' cards, and the agent did
 *  not offer one itself. */
export function designable(question: { options: readonly string[]; shows?: readonly (string | null)[] | null; services?: unknown }): boolean {
  return !question.services && Boolean(question.shows?.some(Boolean)) && !question.options.includes(DESIGN_OWN);
}

/**
 * A choice's picture as shapes on a slate `to` wide and high: what its page said of its boxes (`{ size, boxes }`, said by
 * the lines the server gives a visual, framed.ts's BOXES), held to their shape, scaled from the page's size, kept on the
 * slate, at most forty, a colour the page computed written as hex. Anything not so is left out.
 */
export function shapesFrom(said: unknown, to: { width: number; height: number }): SketchShape[] {
  const page = said as { size?: unknown; boxes?: unknown } | null;
  if (!page || !Array.isArray(page.size) || !Array.isArray(page.boxes)) return [];
  const [width, height] = page.size.map(Number);
  if (!(width! > 0 && height! > 0)) return [];
  const kx = to.width / width!;
  const ky = to.height / height!;
  const kept: unknown[] = [];
  for (const one of page.boxes) {
    const box = one as Record<string, unknown>;
    if (!box || (box.kind !== 'box' && box.kind !== 'text') || ![box.x, box.y, box.w, box.h].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
    const x = Math.max(0, Math.min(to.width - 1, Math.round((box.x as number) * kx)));
    const y = Math.max(0, Math.min(to.height - 1, Math.round((box.y as number) * ky)));
    const w = Math.max(1, Math.min(to.width - x, Math.round((box.w as number) * kx)));
    const h = Math.max(1, Math.min(to.height - y, Math.round((box.h as number) * ky)));
    const colour = (value: unknown, fallback: string) => (typeof value === 'string' ? (/^#[0-9a-f]{3,8}$/i.test(value) ? value : hexOfComputed(value)) : null) ?? fallback;
    kept.push({ kind: box.kind, x, y, w, h, fill: colour(box.fill, '#00000000'), stroke: colour(box.stroke, '#00000000'), ...(box.kind === 'text' && typeof box.text === 'string' ? { text: box.text.slice(0, 200) } : {}) });
    if (kept.length === MOST_COPIED) break;
  }
  const read = readShapes(kept);
  return 'shapes' in read ? read.shapes : [];
}

/** What is drawn, as the files that go with the answer, its picture given as a PNG's data address, and the words with them. */
export function designFiles(shapes: readonly SketchShape[], slate: { width: number; height: number }, picture: string): { files: { name: string; type: string }[]; json: string; png: Uint8Array; words: string } {
  if (!shapes.length) throw new Error('Draw something on the slate first, or choose one of the others.');
  const json = JSON.stringify({ width: slate.width, height: slate.height, shapes }, null, 2);
  const png = Uint8Array.from(atob(picture.replace(/^data:image\/png;base64,/, '')), (letter) => letter.charCodeAt(0));
  return {
    files: [
      { name: 'design.json', type: 'application/json' },
      { name: 'design.png', type: 'image/png' },
    ],
    json,
    png,
    words: 'I drew the layout I want: its shapes are in design.json and a picture of them in design.png.',
  };
}
