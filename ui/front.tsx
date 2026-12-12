// The front screen: the dark ground, one line asking what the person wants to build, and one field below it. Nothing
// else is drawn; a layer behind the line is kept for a visual later. What is sent becomes the answer to the purpose
// question of a new interview; the panel then shows the next screen (Connect your agent, or the interview).

import { useEffect, useRef, useState } from 'preact/hooks';
import { send } from './live.ts';

export function Front() {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);
  // The field grows with what is typed, up to a third of the screen, and scrolls after that.
  useEffect(() => {
    const at = field.current;
    if (!at) return;
    at.style.height = 'auto';
    at.style.height = `${Math.min(at.scrollHeight, window.innerHeight / 3)}px`;
  }, [text]);
  const begin = () => {
    if (sending || !text.trim()) return;
    setSending(true);
    send('/api/begin', { text }).catch((failed: Error) => {
      setError(failed.message);
      setSending(false);
    });
  };
  return (
    <main class="front">
      <div class="front-art" aria-hidden="true" />
      <div class="front-inner">
        <label class="front-line" for="front-field">
          What do you want to build today?
        </label>
        <textarea
          id="front-field"
          ref={field}
          class="front-field"
          rows={1}
          value={text}
          disabled={sending}
          aria-label="What do you want to build today? Enter to start, Shift and Enter for a new line"
          onInput={(event) => setText((event.target as HTMLTextAreaElement).value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
              event.preventDefault();
              begin();
            }
          }}
        />
        {error && (
          <p class="front-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
