// First run: connect your agent. The instructions to paste to it, with an invitation inside that works once and is
// shown here once (a new one is made each time this opens, and the one before stops working), and a wait until the
// agent has connected, which the server's events say.

import { useEffect, useState } from 'preact/hooks';
import type { Meta } from './live.ts';
import { send } from './live.ts';
import { useAsked } from './keys.tsx';

export function Connect({ meta, brief, fresh, back }: { meta: Meta; brief: string | null; fresh: () => void; back: (() => void) | null }) {
  const [text, setText] = useState('');
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const invite = () => {
    setCopied(false);
    send<{ code: string; instructions: string }>('/api/invitation')
      .then((made) => {
        setText(made.instructions);
        setCode(made.code);
        setError('');
      })
      .catch((failed: Error) => setError(failed.message));
  };
  useEffect(invite, []);
  useAsked('copy', () => copy());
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
            <span class="connect-brief-label">You want to build</span>
            {brief}
          </blockquote>
        )}
        <p class="connect-ways">
          <button class="mg-button quiet" onClick={fresh}>
            Start a new interview instead
          </button>
          {back && (
            <button class="mg-button quiet" onClick={back}>
              Back to the interview
            </button>
          )}
        </p>
        <h1>{brief ? 'Now connect your agent' : 'Connect your agent'}</h1>
        <p class="lede">
          {meta.name} runs no agent of its own. The coding agent you already use runs the interview, through a small command line on this machine. It asks about the application you
          want, and ends with a spec for you to approve.
        </p>
        <ol class="connect-steps">
          <li>
            <div class="connect-step-head">
              <span>Copy these instructions and paste them to your agent.</span>
              <button class="mg-button primary" onClick={copy} disabled={!text} title="Copy (C)">
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre class="instructions" tabIndex={0} aria-label="Instructions for your agent">
              {text || 'Making an invitation…'}
            </pre>
          </li>
          <li>
            <div class="connect-step-head">
              <span>
                Its invitation, <code class="code">{code || '…'}</code>, lets one agent in, once, within an hour. It is shown here once.
              </span>
              <button class="mg-button" onClick={invite} title="New invitation (N)">
                New invitation
              </button>
            </div>
          </li>
          <li>
            <span class="waiting-line">
              <span class="pulse" aria-hidden="true" /> Waiting for your agent to connect…
            </span>
          </li>
        </ol>
        {error && <p class="error">{error}</p>}
      </div>
    </div>
  );
}
