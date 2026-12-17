// Design your own (argofab-40): where a question's choices carry pictures, a last choice turns the preview into a blank
// slate (moon glass's sketch canvas, its decision 0163) of the preview's size, with Box, Text, Line, Picture and colours.
// A choice's picture may be copied in as a start: its page, drawn where nobody sees it, says its boxes (framed.ts's
// BOXES). What is drawn is kept here for the question while the panel is open, and goes with the answer as its shapes
// and a picture of them (shared/design.ts), which the agent reads as files.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { SketchShape } from '../../moonglass/src/core/sketch.ts';
import { SketchCanvas, sketchPicture } from '../../moonglass/src/preact/index.ts';
import type { SketchControl } from '../../moonglass/src/preact/index.ts';
import { designFiles, shapesFrom } from '../shared/design.ts';
import type { Question } from '../shared/session.ts';
import { shown } from './live.ts';

let app: MoonGlass | null = null;
/** The panel's app, whose keymap the slate's keys are heard through (a tool by its letter, a shape drawn by the arrows). */
export function wireDesign(made: MoonGlass): void {
  app = made;
}

/** The room the slate's row of tools takes over it. */
const BAR = 44;
/** And the line of choices to start from over that. */
const FROMS = 32;

/** What is drawn for each question, on a slate of what size. */
const drawn = new Map<string, { shapes: SketchShape[]; width: number; height: number }>();

/** What is drawn for a question, as the files that go with its answer and the words with them; a sentence where nothing is. */
export function designedFiles(question: string): { files: File[]; words: string } {
  const kept = drawn.get(question);
  const made = designFiles(kept?.shapes ?? [], kept ?? { width: 0, height: 0 }, kept ? sketchPicture(kept.shapes, { width: kept.width, height: kept.height }) : '');
  return {
    files: [new File([made.json], made.files[0]!.name, { type: made.files[0]!.type }), new File([made.png.slice().buffer as ArrayBuffer], made.files[1]!.name, { type: made.files[1]!.type })],
    words: made.words,
  };
}

/** A choice's picture, drawn where nobody sees it at the size a screen would be, asked its boxes; none where it says nothing. */
function boxesOf(address: string): Promise<unknown> {
  return new Promise((done) => {
    const frame = Object.assign(document.createElement('iframe'), { src: address, title: 'A picture read for its boxes' });
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    Object.assign(frame.style, { position: 'fixed', left: '-20000px', top: '0', width: '1440px', height: '900px', visibility: 'hidden', border: '0' });
    const id = Math.random().toString(36).slice(2);
    const finish = (said: unknown) => {
      clearTimeout(late);
      removeEventListener('message', heard);
      frame.remove();
      done(said);
    };
    const heard = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return;
      if (event.data?.type === 'argofab:shown') frame.contentWindow?.postMessage({ type: 'argofab:boxes', id }, '*');
      else if (event.data?.type === 'argofab:boxes' && event.data.id === id) finish(event.data);
    };
    const late = setTimeout(() => finish(null), 8000);
    addEventListener('message', heard);
    document.body.append(frame);
  });
}

/** The slate in the preview's place, as large as the preview; the choices whose pictures may be copied in as a start. */
export function DesignSlate({ question, session }: { question: Question; session: string }) {
  const box = useRef<HTMLDivElement>(null);
  const control = useRef<SketchControl | null>(null);
  const [size, setSize] = useState(() => drawn.get(question.id) ?? null);
  const [said, setSaid] = useState('');
  // A page the agent sent (not a picture, nor the prototype) can say its boxes.
  const froms = question.options.map((name, at) => ({ name, show: question.shows?.[at] ?? null })).filter((one): one is { name: string; show: string } => Boolean(one.show && /^visual:.+\.html?$/i.test(one.show)));
  useLayoutEffect(() => {
    if (size || !box.current) return;
    const width = Math.max(240, Math.floor(box.current.clientWidth));
    const height = Math.max(120, Math.floor(box.current.clientHeight) - BAR - (froms.length ? FROMS : 0));
    drawn.set(question.id, { shapes: [], width, height });
    setSize({ shapes: [], width, height });
  }, [size]);
  const copy = async (one: { name: string; show: string }) => {
    if (!size) return;
    setSaid(`Reading ${one.name}…`);
    const shapes = shapesFrom(await boxesOf(`${shown(`/visual/${session}/${encodeURIComponent(one.show.slice('visual:'.length))}`, 'frames')}&whole=1`), size);
    if (!shapes.length) return setSaid(`${one.name} says nothing of its boxes, so it cannot be copied in.`);
    setSaid('');
    control.current?.seed(shapes);
  };
  return (
    <div class="q-design" ref={box}>
      {froms.length > 0 && (
        <div class="q-design-from" role="group" aria-label="Start from a choice">
          <span>Start from</span>
          {froms.map((one) => (
            <button key={one.name} type="button" class="mg-button quiet" onClick={() => void copy(one)}>
              {one.name}
            </button>
          ))}
          {said && <span role="status">{said}</span>}
        </div>
      )}
      {size && (
        <SketchCanvas
          app={app ?? undefined}
          width={size.width}
          height={size.height}
          shapes={drawn.get(question.id)?.shapes}
          label="Your own design"
          control={(sketch) => (control.current = sketch)}
          onChange={(shapes) => drawn.set(question.id, { ...drawn.get(question.id)!, shapes })}
        />
      )}
    </div>
  );
}
