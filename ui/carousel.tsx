// The interview's slides as a fixed stage (the owner, 2026-12-13: "moving through the carousel still feels weird; the
// content jumps around too much"), on moon glass's SlideStage framed (its decision 0052): the content column, the
// first line's inset, ‹ and › outside the column, the fit of a slide too tall, and the foot under the stage. The stage
// is one box from the floor under the views' pill to the anchor over the field, the same size on every slide: each
// slide is laid out in it top-aligned, so the question's first line starts at the same height on every one, and a short
// slide leaves its room below; where the interview stands with no question open, its short group is centred between
// the first line and the field. The ‹ and › stand just outside the field's edges, a little over its top line (argofab-63;
// slides.css), under the stage, so no slide's content reaches them and they never move. In the foot
// stands the one composer (argofab-71, decision 0045): the same on every slide, where it is and as it is, with what is
// half written in it, whichever slide is in view. On an earlier slide a small "Back to the question" stands over its
// left end, on the agent's line. What was said is shown on the stage as words (history.tsx); changed, the change is
// written in that same place, the composer's own words kept under it until it is sent or left, and the line over it
// says what is being changed. A slide too tall for the stage has its question (moon glass's FitText) a type step smaller, then clamped with
// "more"; past that it scrolls inside the stage, with fades at its edges. Going to a slide is a crossfade and a short
// drift inside the stage alone, and nothing outside it is laid out again.
//
// The first line is the lower of look.toml's gap under the views' pill and its share of the window (the kit's
// `firstLine`); the stage's height is held (`upper`), so the field stays at the front screen's height whatever stands
// under it; ‹ and › stand midway between the first line and the field (`navAt`) only where the window has no room for
// them beside it; the foot is as wide as the page
// (`footWidth`), the field in the front screen's column inside it. slides.css draws ‹ and › as round glass.

import type { ComponentChildren } from 'preact';
import { createContext, render } from 'preact';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Question } from '../shared/session.ts';
import { holdClear, refreshClear } from './bubbles.tsx';
import { SlideStage } from '../../moonglass/src/preact/index.ts';

/** The upper part's height: from the slides' first line to a notch over the field, at the front screen's height, and
 *  never so short that a question has no room. Its size is the window's alone. Golden ratio (golden.css) sets its own,
 *  `--golden-upper`, on an element round the stage. */
const USUAL = 'calc(max(50% - 12px + 1vh, var(--mg-stage-first-line) + var(--mg-stage-field-gap, 8px) + 196px) - var(--mg-stage-field-gap, 8px))';
const UPPER = `var(--golden-upper, ${USUAL})`;

/**
 * The upper part while the open question shows a preview: taller by look.toml's `preview_room`, 16 hundredths of the
 * window (40 to 180 px; argofab-74), so the preview is larger and the field moves down a little with it (the owner, 2026-12-14, card argofab-22: "moving the
 * composer down but not too aggressively"). Every slide shares it while that question is open, so none jumps. The
 * usual layout's alone: Golden ratio keeps its own proportions.
 */
const UPPER_SHOWN = `var(--golden-upper, calc(${USUAL} + clamp(0px, min(var(--look-preview-room, 16) * 1vh, 180px), 180px)))`;

/** The answer being changed, for the slides: which, how one begins and is left, and where its field is drawn. */
export const Editing = createContext<{ editing: string | null; edit: (slide: string) => void; leave: () => void; slot: { current: HTMLElement | null } }>({ editing: null, edit: () => undefined, leave: () => undefined, slot: { current: null } });

/** Drawn in the composer's place in the foot, from the slide whose answer is being changed. */
export function InField({ children }: { children: ComponentChildren }) {
  const { slot } = useContext(Editing);
  useLayoutEffect(() => {
    if (slot.current) render(<>{children}</>, slot.current);
  });
  useLayoutEffect(() => {
    const at = slot.current;
    return () => {
      if (at) render(null, at);
    };
  }, []);
  return null;
}

/** How long the bubbles hold their places after an answer is sent, for the agent's next question to come in. */
const ANSWERED_HOLD_MS = 1500;

export function Carousel({ ids, names, at, homeId, home, slide, foot, under, go, question, back, heading }: { ids: string[]; names: Record<string, string>; at: number; homeId: string; home: ComponentChildren; slide: (id: string) => ComponentChildren; foot: ComponentChildren; under?: ComponentChildren; go: (id: string) => void; question: Question | null; back: string; heading: (id: string) => string | null }) {
  const here = ids[at];
  const body = useRef<HTMLDivElement>(null);
  // The answer being changed, by its slide: its field is drawn in the composer's place (`InField`) while that slide is
  // in view, and keeps what was written in it while another is.
  const [editing, setEditing] = useState<string | null>(null);
  const slot = useRef<HTMLDivElement>(null);
  const changing = editing !== null && editing === here;
  const leave = () => {
    setEditing(null);
    requestAnimationFrame(() => body.current?.querySelector<HTMLElement>('.slide.is-here .past-change')?.focus({ preventScroll: true }));
  };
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
  return (
    <Editing.Provider value={{ editing, edit: setEditing, leave, slot }}>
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
              {/* The one composer, drawn on every slide. While an answer is changed its words are written in the same
                  place, and what was half written is there again after. */}
              <div class="slides-field">
                <div class={`slides-field-home ${changing ? '' : 'is-here'}`} inert={changing}>
                  {foot}
                </div>
                <div class={`slides-field-edit ${changing ? 'is-here' : ''}`} inert={!changing} ref={slot} />
                {changing ? (
                  <div class="slides-over">
                    <span class="slides-changing" role="status">
                      Changing: {names[here] ?? ''}
                    </span>
                    <button type="button" class="slides-leave" onClick={leave} data-tip="Leave it as it was" data-tip-key="Esc">
                      Cancel
                    </button>
                  </div>
                ) : (
                  away && (
                    <div class="slides-over">
                      <button type="button" class="slides-back" onClick={() => go(homeId)} data-tip={back} data-tip-key="Esc">
                        {back}
                      </button>
                    </div>
                  )
                )}
              </div>
              {/* What the agent said, and what the person asked it, under the field (the owner, 2026-12-13): the
                  question and the field keep their places, and a remark that comes as the person types moves nothing. */}
              {under}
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
    </Editing.Provider>
  );
}
