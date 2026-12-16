// What the agent said, or the person asked it, under the interview's field.

import { useEffect, useState } from 'preact/hooks';
import { presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';

/** A remark longer than this is drawn as two lines with "more" (the agent's command line warns it, too). */
const LONG_REMARK = 200;

/** A window short enough that what was said stands as one line that opens (slides.css holds the same). */
const SHORT = '(max-height: 640px)';

/**
 * What was said since the person last answered, under the field: a quiet, compact block that comes in by presence. A
 * long one, or any where the window is short (slides.css), stands clamped ("Claude: All twelve together is a lot… ▸")
 * and opens in place on a click.
 */
export function Remark({ who, text, kind }: { who: string; text: string; kind: 'agent' | 'person' }) {
  const [open, setOpen] = useState(false);
  const shown = usePresence(true, { kind: 'slide-down' });
  // Only where the window is short (slides.css) is it a button that opens; a button to the backdrop too, so a click on
  // it is never taken for a bubble passing behind (moon glass's inspector, which leaves a press on a button be).
  const [short, setShort] = useState(() => matchMedia(SHORT).matches);
  useEffect(() => {
    const query = matchMedia(SHORT);
    const heard = () => setShort(query.matches);
    query.addEventListener('change', heard);
    // Read again as it starts to listen: a window made short between the remark's first drawing and this effect (a
    // busy machine) said so to nobody, and the remark stayed one that does not open.
    heard();
    return () => query.removeEventListener('change', heard);
  }, []);
  // A long remark (over LONG_REMARK characters) stands as two lines with "more", in any window.
  const long = text.length > LONG_REMARK;
  const opens = short || long;
  return (
    <p
      {...presenceProps(shown, `remark said ${kind} ${open ? 'is-open' : ''} ${long ? 'is-long' : ''}`)}
      role={opens ? 'button' : undefined}
      tabIndex={opens ? 0 : undefined}
      // Asked as it is clicked: a window just made short is told so a frame later.
      onClick={() => (opens || matchMedia(SHORT).matches) && setOpen(!open)}
      onKeyDown={(event) => {
        if (opens && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          setOpen(!open);
        }
      }}
      aria-expanded={opens ? open : undefined}
    >
      <span class="remark-who">{who}</span>
      <span class="remark-text">{text}</span>
      {long && !open && <span class="remark-more">more</span>}
    </p>
  );
}
