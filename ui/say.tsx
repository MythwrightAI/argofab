// Saying something to the agent beside the answers: a small field opened by `/` (or "Say something to your agent" in
// the palette and the ? sheet), over whatever is showing. Enter sends it and it closes; Esc closes it unsent. There is
// no permanent second box: the question's own answer box is the one place to type an answer.

import { useEffect, useRef, useState } from 'preact/hooks';
import { useAsked } from './keys.tsx';
import { send } from './live.ts';

export function Say() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(null);
  useAsked('say', () => {
    before.current = document.activeElement;
    setOpen(true);
  });
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);
  if (!open) return null;
  const shut = () => {
    setOpen(false);
    setText('');
    setError('');
    (before.current as HTMLElement | null)?.focus?.();
  };
  const submit = (event: Event) => {
    event.preventDefault();
    if (!text.trim()) return;
    send('/api/message', { text }).then(shut, (failed: Error) => setError(failed.message));
  };
  return (
    <div class="say" role="dialog" aria-label="Say something to your agent">
    <form onSubmit={submit} onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), shut())}>
      <label class="say-label" for="say-field">
        Say something to your agent
      </label>
      <div class="say-row">
        <input id="say-field" ref={field} class="field" value={text} placeholder="A question, a thought, a change of mind" onInput={(event) => setText((event.target as HTMLInputElement).value)} />
        <button class="mg-button primary" type="submit" disabled={!text.trim()}>
          Send
        </button>
      </div>
      <p class="say-hint">{error || 'Enter sends · Esc closes'}</p>
    </form>
    </div>
  );
}
