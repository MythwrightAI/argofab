// Saying something to the agent beside the answers: a small field opened by `/` (or "Say something to your agent" in
// the palette and the ? sheet), over whatever is showing. Enter sends it and it closes; Esc closes it unsent. There is
// no permanent second box: the question's own answer box is the one place to type an answer.

import { useEffect, useRef, useState } from 'preact/hooks';
import { useAsked } from './keys.tsx';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { send, upload } from './live.ts';

export function Say() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const holder = useRef<HTMLDivElement>(null);
  const before = useRef<Element | null>(null);
  useAsked('say', () => {
    before.current = document.activeElement;
    setOpen(true);
  });
  useEffect(() => {
    if (open) holder.current?.querySelector<HTMLElement>('textarea')?.focus();
  }, [open]);
  if (!open) return null;
  const shut = () => {
    setOpen(false);
    setError('');
    (before.current as HTMLElement | null)?.focus?.();
  };
  const say = async ({ text, files }: Sent): Promise<boolean> => {
    try {
      const ids = await Promise.all(files.map(upload));
      await send('/api/message', { text, files: ids });
      shut();
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      return false;
    }
  };
  return (
    <div
      class="say"
      role="dialog"
      aria-label="Say something to your agent"
      ref={holder}
      onKeyDownCapture={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          shut();
        }
      }}
    >
      <p class="say-label">Say something to your agent</p>
      <Composer label="Say something to your agent" placeholder="A question, a thought, a change of mind" rows={6} onSend={say} />
      <p class="say-hint">{error || 'Enter sends · Esc closes'}</p>
    </div>
  );
}
