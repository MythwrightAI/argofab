// The agent over the person's Send: its name and the model it runs on, as it said them (never guessed), with its dot,
// small and quiet, over the field's right end, "working" alone over its left (argofab-78), on each screen with a composer. The dot is lit while the agent
// listens (a `wait` held open, or within the grace after one); it breathes, and the line says working, while the agent is
// at work on what it was handed; grey and "(inactive)" only once it has been silent for longer than `working_for`, with
// when it last listened in its title (argofab-39). The name opens a small popover with Disconnect. Nothing while no agent is connected
// on the front screen; in an interview the line says that none is, and when the one that went silent was last there
// (argofab-104), Connect agent in Send's place (connecting.tsx).

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { mac, presenceProps, usePresence } from '../../moonglass/src/preact/index.ts';
import { send, useTold } from './live.ts';
import { useDots } from './atwork.ts';
import { useAsked } from './keys.tsx';
import { nobodyThere } from './connecting.tsx';
import { ModelButton } from './models.tsx';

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

/**
 * Switch agent: the few lines to paste to another agent, with a fresh invitation. The agent there now stays connected
 * until the new one connects, then stops; the new one picks up the session. Later, agents a factory can start for the
 * person ("Run one for me") join this list as other ways; for now the lines are the one way.
 */
function SwitchLines() {
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    send<{ instructions: string }>('/api/invitation').then(
      (made) => setText(made.instructions),
      (failed: Error) => setError(failed.message),
    );
  }, []);
  return (
    <div class="agent-switch">
      <p class="agent-pop-note">Paste these to the new agent. This one stays connected until it connects.</p>
      <div class="front-lines-head">
        <button type="button" class="front-lines-copy" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))} disabled={!text}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre class="front-lines-text" tabIndex={0}>
        {text || 'Making an invitation…'}
      </pre>
      {error && <p class="error">{error}</p>}
    </div>
  );
}

/** How long "took over from" is said after a switch. */
const TOOK_MS = 10 * 60 * 1000;

/** "<new> took over from <old>", quietly at the top right for a while after a switch, wherever the person is. */
export function TookOver() {
  const told = useTold();
  const agent = told?.agent;
  if (!agent?.tookOver || Date.now() - Date.parse(agent.joined) >= TOOK_MS) return null;
  return (
    <span class="agent-took" role="status">
      {agent.name} took over from {agent.tookOver}
    </span>
  );
}

export function AgentLine({ front = false }: { front?: boolean }) {
  const told = useTold();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const pop = usePresence(open, { kind: 'pop', origin: 'bottom right' });
  // Switch agent (Alt+Shift+W, the palette): the popover opens with the lines for a new agent.
  useAsked('switch', () => {
    if (!holder.current?.offsetParent) return;
    setSwitching(true);
    setOpen(true);
  });
  useEffect(() => {
    if (!open) setSwitching(false);
  }, [open]);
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
  const nobody = !front && nobodyThere(told);
  // How long ago it was last there is said anew each minute.
  const [, again] = useState(0);
  useEffect(() => {
    if (!nobody || !agent) return;
    const minute = window.setInterval(() => again((n) => n + 1), 60_000);
    return () => window.clearInterval(minute);
  }, [nobody, Boolean(agent)]);
  // At work before listening: a wait that just brought it something is over, and its grace says nothing.
  const working = Boolean(told?.working);
  const dots = useDots(Boolean(agent) && working);
  if (!agent)
    return nobody ? (
      <div class="agent-line is-gone" ref={holder}>
        <span class="dot" aria-hidden="true" />
        <span class="agent-line-none" role="status">
          No agent connected
        </span>
      </div>
    ) : null;
  const menu = pop.rendered && (
    <div {...presenceProps(pop, `agent-pop ${switching ? 'is-switching' : ''}`)} role="menu" aria-label={agent.name}>
      <p class="agent-pop-head">
        {agent.name}
        {agent.model && <span> {agent.model}</span>}
      </p>
      {switching ? (
        <SwitchLines />
      ) : (
        <>
          <button type="button" role="menuitem" class="agent-pop-item" onClick={() => setSwitching(true)}>
            <span>Switch agent…</span>
            <kbd>{mac ? '⌥⇧W' : 'Alt+Shift+W'}</kbd>
          </button>
          <button
            type="button"
            role="menuitem"
            class="agent-pop-item"
            onClick={() => {
              setOpen(false);
              disconnectAgent();
            }}
          >
            <span>Disconnect</span>
            <kbd>{mac ? '⌥⇧D' : 'Alt+Shift+D'}</kbd>
          </button>
        </>
      )}
    </div>
  );
  // Gone silent: none is there, and this one may be switched for another from its name.
  if (nobody)
    return (
      <div class="agent-line is-gone" ref={holder}>
        <span class="dot" aria-hidden="true" />
        <span class="agent-line-none" role="status">
          No agent connected;
        </span>{' '}
        <button type="button" class="agent-line-name" aria-expanded={open} aria-haspopup="menu" data-tip={`${agent.name}: switch or disconnect`} onClick={() => setOpen(!open)}>
          {agent.name}
        </button>{' '}
        <span class="agent-line-none">was last here {ago(agent.lastListening ?? agent.joined, Date.now())}</span>
        {menu}
      </div>
    );
  const listening = !working && Boolean(told?.listening);
  const said = working ? 'Your agent is working; it reads what you send when it next listens' : listening ? 'Your agent is listening' : agent.lastListening ? `Inactive, last listening ${ago(agent.lastListening, Date.now())}` : 'Inactive: not listening yet';
  return (
    <div class={`agent-line ${working ? 'is-working' : listening ? 'is-listening' : ''}`} ref={holder}>
      <span class="dot" role="img" aria-label={said} data-tip={said} />
      <button type="button" class="agent-line-name" aria-expanded={open} aria-haspopup="menu" data-tip={`${agent.name}: switch or disconnect`} onClick={() => setOpen(!open)}>
        {agent.name}
      </button>
      {' '}
      <ModelButton agent={agent} inactive={!listening && !working} />
      {working && (
        <>
          {' '}
          <span class="agent-line-state is-working">
            working<span class="agent-line-dots" aria-hidden="true">{dots}</span>
          </span>
        </>
      )}
      {!listening && !working && (
        <>
          {' '}
          <span class="agent-line-state">(inactive)</span>
        </>
      )}
      {menu}
    </div>
  );
}
