// A picture of the spec, commented on as its words are (argofab-86): pointed at or reached by Tab, a Comment button
// stands at its corner; pressed, the whole picture is what the comment is on, and a drag over it an area of it. The
// comment is a pin on the picture, as it ever was, so those there stay where they are.

import type { VNode } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Composer } from '../../moonglass/src/preact/index.ts';
import type { Told } from './live.ts';
import { send, upload } from './live.ts';
import { PinsOn } from './sides.tsx';

export function CommentedPicture({ told, name, version, children }: { told: Told; name: string; version: number; children: VNode }) {
  const [on, setOn] = useState(false);
  const [openPin, setOpenPin] = useState<string | null>(null);
  const [failed, setFailed] = useState('');
  const holder = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const state = told.session!.state;
  useEffect(() => {
    if (!on) return;
    holder.current?.querySelector<HTMLTextAreaElement>('.picture-whole textarea')?.focus({ preventScroll: true });
    const away = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      setOn(false);
      button.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', away);
    return () => window.removeEventListener('keydown', away);
  }, [on]);
  return (
    <div class={`picture ${on ? 'is-commented' : ''}`} ref={holder}>
      <PinsOn told={told} pins={state.pins.filter((one) => one.target === 'figure' && one.figure === name)} current={version} commenting={on} done={() => setOn(false)} target={{ target: 'figure', figure: name }} openPin={openPin} opened={() => setOpenPin(null)}>
        {children}
      </PinsOn>
      {state.phase !== 'approved' && (
        <button ref={button} type="button" class="mg-button picture-comment" aria-pressed={on} onClick={() => (setFailed(''), setOn(!on))}>
          Comment
        </button>
      )}
      {on && (
        <div class="picture-whole" role="group" aria-label="A comment on this picture">
          <p class="dim">On the whole picture. Drag over it to comment on a part.</p>
          <Composer
            label="Your comment on this picture"
            placeholder="What should change here?"
            rows={2}
            onSend={async (sent) => {
              try {
                const files = await Promise.all(sent.files.map(upload));
                const made = await send<{ entry?: { id?: string } }>('/api/pin', { target: 'figure', figure: name, version, x: 0, y: 0, w: 1, h: 1, text: sent.text, ...(files.length ? { files } : {}) });
                setOn(false);
                setOpenPin(made.entry?.id ?? null);
                return true;
              } catch (error) {
                setFailed((error as Error).message);
                return false;
              }
            }}
          />
          {failed && (
            <p class="error" role="alert">
              {failed}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
