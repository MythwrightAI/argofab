// The interview's slides as a fixed stage (the owner, 2026-12-13: "moving through the carousel still feels weird; the
// content jumps around too much"). The stage is one box from the floor under the views' pill to the anchor over the
// field, the same size on every slide: each slide is laid out in it top-aligned, so the question's first line starts at
// the same height on every one, and a short slide leaves its room below. The ‹ and › stand at the stage's middle and
// just outside the widest slide, so they never move. Under the stage one box holds the field (on the slide of the
// question open now) or Back and Edit (on any other), crossfading in place. A slide too tall for the stage first has its
// question a type step smaller, then clamped to three lines with "more"; past that it scrolls inside the stage, with a
// thin bar and fades at its edges. The slides themselves are moon glass's SlideStage, each kept by its id: going to a
// slide is a crossfade and a short drift inside the stage alone, and nothing outside it is laid out again.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Question } from '../shared/session.ts';
import { holdClear, refreshClear } from './bubbles.tsx';
import { SlideStage } from '../../moonglass/src/preact/index.ts';

/** How long the bubbles hold their places after an answer is sent, for the agent's next question to come in. */
const ANSWERED_HOLD_MS = 1500;

/** How long a resize rests before the stage's fit is measured again. */
const RESIZE_REST_MS = 150;

/**
 * "more" under a question clamped to a few lines (a slide too tall for the stage): it opens the question whole, and the
 * slide may then scroll in the stage. Shown by slides.css only where the slide in view is clamped.
 */
export function More() {
  return (
    <button type="button" class="link q-more" onClick={(event) => event.currentTarget.dispatchEvent(new CustomEvent('slides-expand', { bubbles: true }))}>
      more
    </button>
  );
}

export function Carousel({ ids, names, at, homeId, home, slide, foot, under, go, question, back, heading }: { ids: string[]; names: Record<string, string>; at: number; homeId: string; home: ComponentChildren; slide: (id: string) => ComponentChildren; foot: ComponentChildren; under?: ComponentChildren; go: (id: string) => void; question: Question | null; back: string; heading: (id: string) => string | null }) {
  const here = ids[at];
  const view = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // How the slide in view fits the stage: 0 as it is, 1 its question a type step smaller, 2 clamped with "more"; and
  // whether, past that (or opened by "more"), it scrolls in the stage.
  const [fit, setFit] = useState(0);
  const [expanded, setExpanded] = useState(false);
  // Edit in the box under the stage, where the slide in view has an answer to edit (its own Edit is the one pressed).
  const [editable, setEditable] = useState(false);
  // How wide the widest slide stands: the chevrons stand just outside it, the same on every slide.
  const [wide, setWide] = useState(720);
  const [measured, setMeasured] = useState(0);
  useLayoutEffect(() => {
    setFit(0);
    setExpanded(false);
  }, [here]);
  useEffect(() => {
    let rest = 0;
    // A resize measures the stage again once, when it has rested.
    const again = () => {
      window.clearTimeout(rest);
      rest = window.setTimeout(() => {
        setFit(0);
        setMeasured((n) => n + 1);
      }, RESIZE_REST_MS);
    };
    window.addEventListener('resize', again);
    const at = body.current;
    const open = () => setExpanded(true);
    at?.addEventListener('slides-expand', open);
    return () => {
      window.clearTimeout(rest);
      window.removeEventListener('resize', again);
      at?.removeEventListener('slides-expand', open);
    };
  }, []);
  const shownSlide = () => view.current?.querySelector<HTMLElement>(`.mg-stage-slide > [data-slide="${CSS.escape(here ?? '')}"]`) ?? null;
  // The slide in view against the stage: a step smaller, then clamped; past that it scrolls (SlideStage's own).
  // "more" only where the question was cut short by the clamp.
  const [more, setMore] = useState(false);
  useLayoutEffect(() => {
    const holder = shownSlide()?.parentElement;
    if (!holder) return;
    if (holder.scrollHeight > holder.clientHeight + 1 && fit < 2 && !expanded) setFit(fit + 1);
    const question = shownSlide()?.querySelector<HTMLElement>('.card-question');
    setMore(fit >= 2 && Boolean(question && question.scrollHeight > question.clientHeight + 1));
  });
  // The widest slide, and whether the one in view has an answer to edit: read as slides come and change.
  useLayoutEffect(() => {
    const all = view.current;
    if (!all) return;
    // What is measured is watched too: a grid of choices takes its width as its slide is laid out.
    const sizes = new ResizeObserver(() => read());
    const read = () => {
      const measured = [...all.querySelectorAll<HTMLElement>('.card-question, .options, .q-shows, .past, .status')];
      for (const one of measured) sizes.observe(one);
      const widest = measured.reduce((most, one) => Math.max(most, one.getBoundingClientRect().width), 0);
      setWide(Math.max(widest, 320));
      setEditable(Boolean(shownSlide()?.querySelector('.past-change')));
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(all, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
      sizes.disconnect();
    };
  }, [here, ids.length, measured]);
  // A slide gone to, or a new question come in, is content the bubbles flow round from now on: the bubbles hold through
  // the crossfade and go round it once it has come to rest (moon glass's holdClear), never frame by frame. A question
  // just answered gives way to the agent's loader for a moment: the bubbles hold longer then, and move once.
  const asked = useRef(question?.id ?? null);
  useEffect(() => {
    const ms = parseFloat(getComputedStyle(view.current ?? document.body).getPropertyValue('--mg-motion-slow')) || 560;
    const answered = asked.current !== null && !question;
    asked.current = question?.id ?? null;
    holdClear(answered ? ANSWERED_HOLD_MS : ms);
  }, [here, question?.id]);
  const away = here !== homeId;
  const edit = () => shownSlide()?.querySelector<HTMLButtonElement>('.past-change')?.click();
  return (
    <div class={`slides ${question ? 'card' : ''} ${fit >= 1 ? 'is-cramped' : ''} ${fit >= 2 ? 'is-clamped' : ''} ${more ? 'has-more' : ''} ${expanded ? 'is-expanded' : ''}`} role={question ? 'group' : undefined} aria-labelledby={question ? `q-${question.id}` : undefined}>
      <div class="slides-body" ref={body}>
        <div class="slides-upper">
          <div class="slides-frame" style={{ '--slides-wide': `${wide}px` }}>
            {at > 0 && (
              <button type="button" class="slides-step is-before" onClick={() => go(ids[at - 1]!)} aria-label={`The slide before: ${names[ids[at - 1]!]}`} aria-keyshortcuts="ArrowLeft" data-tip={names[ids[at - 1]!]} data-tip-key="←">
                <svg class="slides-chevron" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M10.25 3.5 5.75 8l4.5 4.5" />
                </svg>
              </button>
            )}
            {at < ids.length - 1 && (
              <button type="button" class="slides-step is-after" onClick={() => go(ids[at + 1]!)} aria-label={`The slide after: ${names[ids[at + 1]!]}`} aria-keyshortcuts="ArrowRight" data-tip={names[ids[at + 1]!]} data-tip-key="→">
                <svg class="slides-chevron" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M5.75 3.5 10.25 8l-4.5 4.5" />
                </svg>
              </button>
            )}
            <div class="slides-view" ref={view} onTransitionEnd={(event) => event.propertyName === 'opacity' && refreshClear()}>
              {/* moon glass's SlideStage: each slide kept by its id, laid out top-aligned in the fixed stage, a crossfade
                  and a drift inside it; it says data-overflowing while the one in view is taller than it. */}
              <SlideStage at={at} label="The interview" class="slides-track">
                {ids.map((id, index) => (
                  <section key={id} class={`slide ${id === homeId ? 'stage' : ''} ${index === at ? 'is-here' : index < at ? 'is-before' : 'is-after'}`} id={id === 'now' ? undefined : `obj-${id}`} data-slide={id} aria-live={id === homeId ? 'polite' : undefined}>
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
        </div>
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
      </div>
    </div>
  );
}
