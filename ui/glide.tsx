// The one active pane of a row of segments (the views' pill) that glides from the segment chosen before to the one
// chosen now (the owner, 2026-12-13: "the active selection container slides over to the newly selected one"), as
// Mythwright's client slides its tabs' one mark. It is one element at the row's start, placed by its transform and as
// wide as the chosen segment: the segments are never drawn again to move it. It is told, never looking: the chosen
// segment changing (`aria-selected`), a segment changing size (a version or a count come) and the window moving it;
// on first paint it is put in place at once. With animations off, or calm motion, it moves at once. The plain part,
// where it stands for a segment, is `glideTo`; the component is small and keeps nothing of this panel's, to lift into
// moon glass (its plain parts in glide.ts).

import { useLayoutEffect, useRef } from 'preact/hooks';
import { GLIDE_EASE, GLIDE_MS, glideTo, glides } from './glide.ts';

/** Whether the page asks for no motion: animations off, calm motion, or the system's reduced motion. */
const still = () => document.documentElement.dataset.motion === 'calm' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The pane, first in the row it glides in (the row is `position: relative`); `chosen` finds the chosen segment. */
export function Glide({ chosen = '[aria-selected="true"]', class: own = 'glide' }: { chosen?: string; class?: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const at = mark.current;
    const row = at?.parentElement;
    if (!at || !row) return;
    return follow(row, at, chosen);
  }, [chosen]);
  return <span class={own} aria-hidden="true" ref={mark} />;
}

/** Keeps `mark` on the segment of `row` that `chosen` finds, until what this answers is called. */
function follow(row: HTMLElement, mark: HTMLElement, chosen: string): () => void {
  let under: Element | null = null;
  let moving: Animation | null = null;
  const place = () => {
    const tab = row.querySelector(chosen);
    if (!tab || tab === mark) {
      mark.style.display = 'none';
      under = null;
      return;
    }
    const frame = row.getBoundingClientRect();
    const to = glideTo(tab.getBoundingClientRect(), { left: frame.left, top: frame.top, width: frame.width, height: frame.height, clientLeft: row.clientLeft, clientTop: row.clientTop, scrollLeft: row.scrollLeft });
    const shown = mark.style.display === 'block';
    const other = tab !== under;
    under = tab;
    const transform = `translate(${to.left}px, ${to.top}px)`;
    const width = `${to.width}px`;
    if (shown && !other && mark.style.transform === transform && mark.style.width === width) return;
    // Where it is drawn now, part of the way along a glide: the next goes on from there.
    const from = moving ? { transform: getComputedStyle(mark).transform, width: getComputedStyle(mark).width } : { transform: mark.style.transform, width: mark.style.width };
    const wasMoving = moving !== null;
    moving?.cancel();
    moving = null;
    Object.assign(mark.style, { display: 'block', transform, width, height: `${to.height}px` });
    if (!glides({ shown, other, moving: wasMoving, still: still() }) || typeof mark.animate !== 'function') return;
    const going = mark.animate([from, { transform, width }], { duration: GLIDE_MS, easing: GLIDE_EASE });
    moving = going;
    going.onfinish = () => {
      if (moving === going) moving = null;
    };
  };
  const sizes = new ResizeObserver(() => place());
  for (const one of [row, ...row.children]) if (one !== mark) sizes.observe(one);
  const changes = new MutationObserver(() => {
    for (const one of row.children) if (one !== mark) sizes.observe(one);
    place();
  });
  changes.observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-pressed'] });
  place();
  return () => {
    sizes.disconnect();
    changes.disconnect();
    moving?.cancel();
  };
}
