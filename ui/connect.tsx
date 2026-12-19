// First run: connect your agent. A few lines to paste to it (interview me and build nothing, and the connect command
// with an invitation inside, which works once and is shown here once: made only as the person presses Create invitation
// or New invitation, never as this opens (argofab-67), since each ends the one before and, held in a channel, invites an
// agent into the project); everything else the agent is told comes through the command line as it connects, and
// "See everything your agent will be told" shows that same text here (decision 0022). Then a wait until the agent has
// connected, which the server's events say.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Meta } from './live.ts';
import { get, send } from './live.ts';
import { useAsked } from './keys.tsx';

export function Connect({ meta, brief, held = false, fresh, back, backTo = 'the interview' }: { meta: Meta; brief: string | null; held?: boolean; fresh: (() => void) | null; back: (() => void) | null; backTo?: string }) {
  const [text, setText] = useState('');
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [full, setFull] = useState<{ version: string; text: string } | null>(null);
  const [version, setVersion] = useState('');
  // Held in a channel (decision 0031): the agent programs the factory could start instead, found on this machine.
  const [start, setStart] = useState<{ name: string; title: string }[] | null>(null);
  const [starting, setStarting] = useState('');
  // And from an app over MCP (Mythwright's one MCP tool), the same invitation another way.
  const [app, setApp] = useState<{ join: string; config: string; say: string } | null>(null);
  const startIt = (adapter: string) => {
    setStarting(adapter);
    send('/api/agent-start', { adapter }).catch((failed: Error) => {
      setStarting('');
      setError(failed.message);
    });
  };
  const seeAll = () =>
    get<{ version: string; text: string }>('/api/instructions').then(setFull, () => setError('The instructions could not be read; try again.'));

  const make = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => make.current?.focus({ preventScroll: true }), []);
  const [making, setMaking] = useState(false);
  const copyButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!making && document.activeElement === document.body) (text ? copyButton : make).current?.focus();
  }, [making, text]);
  const invite = () => {
    if (making) return;
    setCopied(false);
    setMaking(true);
    send<{ code: string; instructions: string; version: string; start?: { name: string; title: string }[]; app?: { join: string; config: string; say: string } }>('/api/invitation')
      .then((made) => {
        setStart(made.start ?? null);
        setApp(made.app ?? null);
        setText(made.instructions);
        setCode(made.code);
        setVersion(made.version);
        setError('');
      })
      .catch((failed: Error) => setError(failed.message))
      .finally(() => setMaking(false));
  };
  // As it opens, only what Mythwright could start, held in a channel; nothing is made until a press.
  useEffect(() => {
    send<{ interview: string; programs: { name: string; title: string }[] }>('/api/programs').then(
      (said) => setStart(said.interview === 'channel' ? said.programs : null),
      (failed: Error) => setError(failed.message),
    );
  }, []);
  useAsked('copy', () => {
    if (text) void copy();
  });
  useAsked('invite', invite);

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setError('The browser would not copy; select the text and copy it yourself.'),
    );

  return (
    <div class="connect">
      <div class="connect-inner">
        {brief && (
          <blockquote class="connect-brief">
            <span class="connect-brief-label">You want to build{held && <span class="dim"> · waiting for your agent</span>}</span>
            {brief}
          </blockquote>
        )}
        <p class="connect-ways">
          {fresh && (
            <button class="mg-button quiet" onClick={fresh}>
              Start a new interview instead
            </button>
          )}
          {back && (
            <button class="mg-button quiet" onClick={back}>
              Back to {backTo}
            </button>
          )}
        </p>
        <h1>{brief ? 'Now connect your agent' : 'Connect your agent'}</h1>
        {!brief && <p class="lede">Once it has connected, the panel asks what kind of editor you need; your agent waits for your answer and goes on from there.</p>}
        <p class="lede">
          {start?.length
            ? `${meta.name} runs no agent of its own: Mythwright starts one for you, on a program found on this machine, or the coding agent you already use joins the project. It asks about the application you want in the project's channel, and ends with a spec for you to approve.`
            : `${meta.name} runs no agent of its own. The coding agent you already use runs the interview, through a small command line on this machine. It asks about the application you want, and ends with a spec for you to approve.`}
        </p>
        <ol class="connect-steps">
          {start && (
            <li class="connect-start">
              <div class="connect-step-head">
                <span>{start.length ? 'Run one for me: Mythwright starts your agent behind its wall, on a program found on this machine.' : 'Mythwright found no agent program on this machine to start; use your own below.'}</span>
                <span class="connect-buttons">
                  {start.map((one) => (
                    <button key={one.name} class="mg-button primary" disabled={Boolean(starting)} onClick={() => startIt(one.name)}>
                      {starting === one.name ? `Starting ${one.title}…` : `Start ${one.title}`}
                    </button>
                  ))}
                </span>
              </div>
            </li>
          )}
          <li>
            <div class="connect-step-head">
              <span>{!text ? 'Create an invitation to get instructions for your agent.' : start ? 'Or use your own agent: paste these lines to it. It joins the project as an agent of its own.' : 'Copy these lines and paste them to your agent. Everything else it is told reaches it as it connects.'}</span>
              <span class="connect-buttons">
                <button class="mg-button quiet" onClick={() => void seeAll()} title="See everything your agent will be told">
                  See everything your agent will be told
                </button>
                <button ref={copyButton} class="mg-button primary" onClick={copy} disabled={!text} title="Copy (C)">
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </span>
            </div>
            {text ? (
              <pre class="instructions" tabIndex={0} aria-label="Instructions for your agent">
                {text}
              </pre>
            ) : (
              <p class="connect-make-line">
                <button ref={make} class="mg-button primary connect-make" onClick={invite} disabled={making} title="Create invitation (N)">
                  {making ? 'Making an invitation…' : 'Create invitation'}
                </button>
                <span>One agent can use it once within an hour. Creating it cancels your previous invitation.</span>
              </p>
            )}
          </li>
          {app && <FromAnApp app={app} />}
          {code && (
            <li>
              <div class="connect-step-head">
                <span>
                  Its invitation, <code class="code">{code}</code>, lets one agent in, once, within an hour. It is shown here once.
                </span>
                <button class="mg-button" onClick={invite} disabled={making} title="New invitation (N)">
                  New invitation
                </button>
              </div>
            </li>
          )}
          <li>
            <span class="waiting-line">
              <span class="pulse" aria-hidden="true" /> Waiting for your agent to connect…
            </span>
          </li>
        </ol>
        {error && <p class="error">{error}</p>}
      </div>
      {full && <Everything full={full} close={() => setFull(null)} pasted={version} />}
    </div>
  );
}

/**
 * From an app over MCP (a chat app on the desktop), shown only where the factory is at the interview: one action, Copy
 * instructions for MCP, which puts all of it on the clipboard (joined once from a terminal, Mythwright's one MCP tool
 * as that agent, and the first words to say), and See the full instructions beside it, which shows what is copied
 * (the owner, 2026-12-13: no long text inline). Coding agents run the command line itself, and are given the lines.
 */
export function mcpText(app: { join: string; config: string; say: string }): string {
  return [`Once, in a terminal of your own on this machine:\n${app.join}`, `Then give the app this tool, in its settings for MCP servers:\n${app.config}`, `And say this to it:\n${app.say}`].join('\n\n');
}

function FromAnApp({ app }: { app: { join: string; config: string; say: string } }) {
  const [copied, setCopied] = useState(false);
  const [seen, setSeen] = useState(false);
  const text = mcpText(app);
  return (
    <li class="connect-app">
      <div class="connect-step-head">
        <span>From an app over MCP, such as a chat app on the desktop: only where it cannot run a command.</span>
        <span class="connect-buttons">
          <button class="mg-button quiet connect-app-all" onClick={() => setSeen(true)}>
            See the full instructions
          </button>
          <button class="mg-button connect-app-copy" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}>
            {copied ? 'Copied' : 'Copy instructions for MCP'}
          </button>
        </span>
      </div>
      {seen && <Everything full={{ version: '', text }} close={() => setSeen(false)} pasted="" title="The full instructions for MCP" />}
    </li>
  );
}

/** Everything the agent is told, as the command line prints it to the agent: read only, the same version. */
export function Everything({ full, close, pasted, copied, title = 'Everything your agent will be told' }: { full: { version: string; text: string }; close: () => void; pasted: string; copied?: string; title?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const sheet = holder.current;
    sheet?.focus();
    return () => {
      // Restore once, on close. Leave a control the person has already reached alone.
      if (document.activeElement === document.body || sheet?.contains(document.activeElement)) opener?.focus();
    };
  }, []);
  // Esc closes it wherever the keyboard is, heard first: pressed the moment it opened, before the keyboard reached it,
  // it was lost (the lines it opened from leave it to this, and the field would let go).
  useLayoutEffect(() => {
    const away = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    };
    window.addEventListener('keydown', away, true);
    return () => window.removeEventListener('keydown', away, true);
  }, []);
  return (
    <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && close()}>
      <div class="sheet everything" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={holder}>
        <div class="sheet-head">
          <h2>
            {title}
            {full.version && <span class="dim"> · version {full.version}</span>}
          </h2>
          <button class="mg-button quiet" onClick={close}>
            Close
          </button>
        </div>
        {pasted && pasted !== full.version && <p class="error everything-say">These changed since the lines you copied were made (version {pasted}): make a new invitation to copy them again.</p>}
        {copied && (
          <>
            <h3 class="everything-part">What Copy agent instructions puts on the clipboard</h3>
            <pre class="everything-copied" tabIndex={0}>
              {copied}
            </pre>
            <h3 class="everything-part">What your agent is told as it connects</h3>
          </>
        )}
        <pre class="everything-text" tabIndex={0}>
          {full.text}
        </pre>
      </div>
    </div>
  );
}
