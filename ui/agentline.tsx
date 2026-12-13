// The agent over the person's Send: its name and the model it runs on, as it said them (never guessed), with its dot,
// small and quiet, right-aligned over the field, on each screen with a composer. The dot is lit while the agent
// listens (a `wait` held open, or within the grace after one); grey and "(inactive)" while it does not, with when it
// last listened in its title. The name opens a small popover with Disconnect. Nothing while no agent is connected
// (Connect agent stands in Send's place then).

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { mac, presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';
import { send, useTold } from './live.ts';

/** How long ago, as a person says it: "just now", "12 min ago", "3 h ago", "2 days ago". */
export function ago(at: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(at)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / (24 * 60))} days ago`;
}

/** Disconnect your agent (its name's popover, Alt+Shift+D, the palette): asked first; its credential stops working. */
export function disconnectAgent(): void {
  if (confirm('Disconnect your agent? Its credential stops working; you can connect it again.')) send('/api/disconnect').catch((failed: Error) => alert(failed.message));
}

export function AgentLine() {
  const told = useTold();
  const [open, setOpen] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const pop = usePresence(open, { kind: 'pop', origin: 'bottom right' });
  // A click anywhere else, or Esc, puts the popover away.
  useLayoutEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => !holder.current?.contains(event.target as Node) && setOpen(false);
    const away = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      holder.current?.querySelector<HTMLElement>('.agent-line-name')?.focus();
    };
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', away, true);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', away, true);
    };
  }, [open]);
  const agent = told?.agent;
  if (!agent) return null;
  const listening = Boolean(told?.listening);
  const said = listening ? 'Your agent is listening' : agent.lastListening ? `Inactive, last listening ${ago(agent.lastListening, Date.now())}` : 'Inactive: not listening yet';
  return (
    <div class={`agent-line ${listening ? 'is-listening' : ''}`} title={said} ref={holder}>
      <span class="dot" role="img" aria-label={said} title={said} />
      <button type="button" class="agent-line-name" aria-expanded={open} aria-haspopup="menu" title={`${agent.name}: disconnect`} onClick={() => setOpen(!open)}>
        {agent.name}
      </button>
      {agent.model && (
        <>
          {' '}
          <span class="agent-line-model">{agent.model}</span>
        </>
      )}
      {!listening && (
        <>
          {' '}
          <span class="agent-line-state">(inactive)</span>
        </>
      )}
      {pop.rendered && (
        <div {...presenceProps(pop, 'agent-pop')} role="menu" aria-label={agent.name}>
          <button
            type="button"
            role="menuitem"
            class="agent-pop-item"
            onClick={() => {
              setOpen(false);
              disconnectAgent();
            }}
          >
            <span>Disconnect your agent</span>
            <kbd>{mac ? '⌥⇧D' : 'Alt+Shift+D'}</kbd>
          </button>
        </div>
      )}
    </div>
  );
}
