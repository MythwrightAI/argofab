// Past interviews: each session kept in the data folder, the newest first, with what it is called and where it
// stands; one chosen is opened again, and the panel and the agent work in it from then on. Opened from the header
// (Interviews, Alt+I); Esc or a click outside closes it.

import { useEffect, useRef, useState } from 'preact/hooks';
import { useAsked } from './keys.tsx';
import { send } from './live.ts';

interface Summary {
  id: string;
  title: string;
  phase: string;
  created: string;
  begun: boolean;
}

const PHASES: Record<string, string> = { interview: 'interviewing', spec: 'spec to approve', changes: 'changes asked', approved: 'approved' };

export function Interviews({ fresh }: { fresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<{ sessions: Summary[]; open: string | null } | null>(null);
  const [error, setError] = useState('');
  const holder = useRef<HTMLDivElement>(null);
  const before = useRef<Element | null>(null);
  useAsked('interviews', () => {
    before.current = document.activeElement;
    setOpen(true);
  });
  useEffect(() => {
    if (!open) return;
    setList(null);
    fetch('/api/sessions')
      .then((answer) => answer.json())
      .then(setList, () => setError('The interviews could not be read; try again.'));
    holder.current?.focus();
  }, [open]);
  if (!open) return null;
  const shut = () => {
    setOpen(false);
    (before.current as HTMLElement | null)?.focus?.();
  };
  const reopen = (id: string) =>
    send('/api/sessions/open', { id }).then(
      () => shut(),
      (failed: Error) => setError(failed.message),
    );
  return (
    <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()}>
      <div
        class="sheet interviews"
        role="dialog"
        aria-modal="true"
        aria-label="Interviews"
        tabIndex={-1}
        ref={holder}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            shut();
          }
        }}
      >
        <div class="sheet-head">
          <h2>Interviews</h2>
          <button
            class="mg-button primary"
            onClick={() => {
              shut();
              fresh();
            }}
          >
            New interview
          </button>
        </div>
        {error && <p class="error">{error}</p>}
        {!list ? (
          <p class="dim interviews-say">Reading…</p>
        ) : (
          <ul class="interviews-list">
            {list.sessions
              .filter((one) => one.begun || one.id === list.open)
              .map((one) => (
                <li key={one.id}>
                  <button class={`interviews-one ${one.id === list.open ? 'is-open' : ''}`} onClick={() => one.id !== list.open && void reopen(one.id)} aria-current={one.id === list.open ? 'true' : undefined}>
                    <span class="interviews-title">{one.begun ? one.title : 'A new interview'}</span>
                    <span class="dim">
                      {new Date(one.created).toLocaleString()} · {one.id === list.open ? 'open now' : PHASES[one.phase] ?? one.phase}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}
