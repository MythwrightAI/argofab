// The interview's slides as a fixed stage (the owner, 2026-12-13: "moving through the carousel still feels weird; the
// content jumps around too much"), on moon glass's SlideStage framed (its decision 0052): the content column, the
// first line's inset, ‹ and › outside the column, the fit of a slide too tall, and the foot under the stage. The stage
// is one box from the floor under the views' pill to the anchor over the field, the same size on every slide: each
// slide is laid out in it top-aligned, so the question's first line starts at the same height on every one, and a short
// slide leaves its room below; where the interview stands with no question open, its short group is centred between
// the first line and the field. The ‹ and › stand just outside the field's edges, a little over its top line (argofab-63;
// slides.css), under the stage, so no slide's content reaches them and they never move. In the foot
// one box holds the field (on the slide of the question open now) or Back and Edit (on any other), crossfading in
// place. A slide too tall for the stage has its question (moon glass's FitText) a type step smaller, then clamped with
// "more"; past that it scrolls inside the stage, with fades at its edges. Going to a slide is a crossfade and a short
// drift inside the stage alone, and nothing outside it is laid out again.
//
// The first line is the lower of look.toml's gap under the views' pill and its share of the window (the kit's
// `firstLine`); the stage's height is held (`upper`), so the field stays at the front screen's height whatever stands
// under it; ‹ and › stand midway between the first line and the field (`navAt`) only where the window has no room for
// them beside it; the foot is as wide as the page
// (`footWidth`), the field in the front screen's column inside it. slides.css draws ‹ and › as round glass.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Question } from '../shared/session.ts';
import { holdClear, refreshClear } from './bubbles.tsx';
import { SlideStage } from '../../moonglass/src/preact/index.ts';

/** The upper part's height: from the slides' first line to a notch over the field, at the front screen's height, and
 *  never so short that a question has no room. Its size is the window's alone. Golden ratio (golden.css) sets its own,
 *  `--golden-upper`, on an element round the stage. */
const USUAL = 'calc(max(50% - 12px + 1vh, var(--mg-stage-first-line) + var(--mg-stage-field-gap, 8px) + 196px) - var(--mg-stage-field-gap, 8px))';
const UPPER = `var(--golden-upper, ${USUAL})`;

/**
 * The upper part while the open question shows a preview: taller by a tenth of the window (40 to 120 px), so the
 * preview is larger and the field moves down a little with it (the owner, 2026-12-14, card argofab-22: "moving the
 * composer down but not too aggressively"). Every slide shares it while that question is open, so none jumps. The
 * usual layout's alone: Golden ratio keeps its own proportions.
 */
const UPPER_SHOWN = `var(--golden-upper, calc(${USUAL} + clamp(40px, 10vh, 120px)))`;

/** How long the bubbles hold their places after an answer is sent, for the agent's next question to come in. */
const ANSWERED_HOLD_MS = 1500;

export function Carousel({ ids, names, at, homeId, home, slide, foot, under, go, question, back, heading }: { ids: string[]; names: Record<string, string>; at: number; homeId: string; home: ComponentChildren; slide: (id: string) => ComponentChildren; foot: ComponentChildren; under?: ComponentChildren; go: (id: string) => void; question: Question | null; back: string; heading: (id: string) => string | null }) {
  const here = ids[at];
  const body = useRef<HTMLDivElement>(null);
  // Edit in the box under the stage, where the slide in view has an answer to edit (its own Edit is the one pressed).
  const [editable, setEditable] = useState(false);
  const shownSlide = () => body.current?.querySelector<HTMLElement>(`.mg-stage-slide > [data-slide="${CSS.escape(here ?? '')}"]`) ?? null;
  // Whether the one in view has an answer to edit: read as slides come and change.
  useLayoutEffect(() => {
    const all = body.current?.querySelector('.slides-track');
    if (!all) return;
    const read = () => setEditable(Boolean(shownSlide()?.querySelector('.past-change')));
    read();
    const watch = new MutationObserver(read);
    watch.observe(all, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [here, ids.length]);
  // A slide gone to, or a new question come in, is content the bubbles flow round from now on: the bubbles hold through
  // the crossfade and go round it once it has come to rest (moon glass's holdClear), never frame by frame. A question
  // just answered gives way to the agent's loader for a moment: the bubbles hold longer then, and move once.
  const asked = useRef(question?.id ?? null);
  useEffect(() => {
    const ms = parseFloat(getComputedStyle(body.current ?? document.body).getPropertyValue('--mg-motion-slow')) || 560;
    const answered = asked.current !== null && !question;
    asked.current = question?.id ?? null;
    holdClear(answered ? ANSWERED_HOLD_MS : ms);
  }, [here, question?.id]);
  const away = here !== homeId;
  const edit = () => shownSlide()?.querySelector<HTMLButtonElement>('.past-change')?.click();
  return (
    <div class={`slides ${question ? 'card' : ''}`} role={question ? 'group' : undefined} aria-labelledby={question ? `q-${question.id}` : undefined}>
      <div class="slides-body" ref={body} onTransitionEnd={(event) => event.propertyName === 'opacity' && (event.target as HTMLElement).classList.contains('mg-stage-slide') && refreshClear()}>
        <SlideStage
          at={at}
          onGo={(to) => ids[to] !== undefined && go(ids[to]!)}
          label="The interview"
          class="slides-track"
          column
          nav
          names={ids.map((id) => names[id] ?? id)}
          fit
          firstLine={{ from: '.session-head .segments' }}
          upper={question && (question.show || question.shows?.some(Boolean)) ? UPPER_SHOWN : UPPER}
          navAt="between"
          footWidth="page"
          foot={
            <div class="slides-foot">
              {/* One box under the stage: the field on the slide of the question open now, Back and Edit on any other,
                  crossfading in place. The field stays drawn while away, so what was half written is kept. */}
              <div class="slides-field">
                <div class={`slides-field-home ${away ? '' : 'is-here'}`} inert={away}>
                  {foot}
                </div>
                <div class={`slides-field-away ${away ? 'is-here' : ''}`} inert={!away}>
                  <button type="button" class="mg-button slides-back" onClick={() => go(homeId)}>
                    {back}
                  </button>
                  {editable && (
                    <button type="button" class="mg-button quiet slides-edit" onClick={edit} aria-keyshortcuts="E">
                      Edit
                    </button>
                  )}
                </div>
              </div>
              {/* What the agent said, and what the person asked it, under the field (the owner, 2026-12-13): the
                  question and the field keep their places, and a remark that comes as the person types moves nothing. */}
              {!away && under}
            </div>
          }
        >
          {ids.map((id, index) => (
            <section key={id} class={`slide ${id === homeId ? 'stage' : ''} ${id === homeId && !question ? 'is-status' : ''} ${index === at ? 'is-here' : index < at ? 'is-before' : 'is-after'}`} id={id === 'now' ? undefined : `obj-${id}`} data-slide={id} aria-live={id === homeId ? 'polite' : undefined}>
              {id === homeId ? (
                home
              ) : (
                <div class="stage-inner slide-inner">
                  {heading(id) && <p class="slide-objective">{heading(id)}</p>}
                  {slide(id)}
                </div>
              )}
            </section>
          ))}
        </SlideStage>
      </div>
    </div>
  );
}
