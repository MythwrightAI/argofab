// "What we know so far", filled by the agent's notes, and the spec drawn as a document with Approve and Ask for
// changes. Approving marks it approved and stops there: this version builds nothing.

import { useRef, useState } from 'preact/hooks';
import type { About } from '../shared/session.ts';
import { ABOUTS } from '../shared/session.ts';
import { STEPS } from '../shared/steps.ts';
import type { Meta, Told } from './live.ts';
import { send } from './live.ts';
import { Markdown } from './markdown.tsx';

export function Known({ told }: { told: Told }) {
  const state = told.session?.state;
  const notes = state?.notes ?? [];
  // Notes already there when the panel opened are drawn still; one written while it is open is stamped in, once (its
  // animation plays as its element is made).
  const before = useRef<Set<string> | null>(null);
  if (!before.current) before.current = new Set(notes.map((one) => one.id));
  const fresh = (id: string) => !before.current!.has(id);
  if (!notes.length) return <div class="known empty">Nothing yet. What your agent learns shows here as you go.</div>;
  return (
    <div class="known">
      <h2 class="known-head">What we know so far</h2>
      {STEPS.map((step) => {
        const under = notes.filter((one) => one.step === step.id);
        if (!under.length) return null;
        return (
          <section key={step.id} class={`known-step ${state?.step === step.id ? 'is-now' : ''}`}>
            <h3>{step.name}</h3>
            <ul>
              {under.map((note) => (
                <li key={note.id} data-note={note.id} class={fresh(note.id) ? 'stamp' : undefined}>
                  {note.text}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function Spec({ told, meta }: { told: Told; meta: Meta }) {
  const session = told.session;
  const spec = session?.state.spec;
  if (!session || !spec) return <div class="spec empty">No spec yet. Your agent writes one at the end of the interview.</div>;
  return (
    <div class="spec">
      <Verdict told={told} meta={meta} what="spec" />
      <div class="spec-page">
        <Markdown source={spec.text} />
      </div>
    </div>
  );
}

const ABOUT_NAMES: Record<About, string> = { spec: 'The spec', prototype: 'The prototype', both: 'Both' };

/**
 * The bar over the spec and over the prototype: which version is shown, and the person's answer to both together:
 * Approve (the spec and the prototype beside it), or Ask for changes, to either or both.
 */
export function Verdict({ told, meta, what }: { told: Told; meta: Meta; what: 'spec' | 'prototype' }) {
  const session = told.session!;
  const state = session.state;
  const spec = state.spec;
  const prototype = state.prototype;
  const [asking, setAsking] = useState(false);
  const [about, setAbout] = useState<About>(what);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const act = (path: string, body: unknown) =>
    send(path, body).then(
      () => {
        setAsking(false);
        setText('');
        setError('');
      },
      (failed: Error) => setError(failed.message),
    );
  const shown = what === 'spec' ? spec : prototype;
  const folder = `${meta.data}/sessions/${session.id}`;
  return (
    <>
      <div class="spec-bar">
        <div class="spec-title">
          {what === 'spec' ? 'Spec' : 'Prototype'} <span class="dim">· version {shown?.version}</span>
          {what === 'prototype' && <span class="tag">A prototype: not the application</span>}
          {state.phase === 'changes' && <span class="tag">changes asked; your agent is on them</span>}
        </div>
        <div class="spec-actions">
          {what === 'prototype' && prototype && (
            <a class="mg-button quiet" href={`/prototype/${session.id}/${prototype.version}`} target="_blank" rel="noopener noreferrer">
              Open alone ↗
            </a>
          )}
          {state.phase === 'spec' && spec && !asking && (
            <>
              <button class="mg-button" onClick={() => setAsking(true)}>
                Ask for changes
              </button>
              <button class="mg-button primary" onClick={() => act('/api/approve', { version: spec.version, prototype: prototype?.version ?? null })}>
                {prototype ? 'Approve spec and prototype' : 'Approve'}
              </button>
            </>
          )}
        </div>
      </div>
      {state.phase === 'approved' && (
        <div class="approved" role="status">
          <strong>Approved.</strong> {meta.name} stops here in this version: nothing is built yet. Building from this spec is the wizard's second half, still to come. The spec
          {state.approvedPrototype ? ' and its prototype are' : ' is'} kept in <code class="code">{folder}</code>.
        </div>
      )}
      {asking && spec && (
        <form
          class="changes"
          onSubmit={(event) => {
            event.preventDefault();
            act('/api/changes', { version: spec.version, text, about });
          }}
        >
          {prototype && (
            <div class="about" role="radiogroup" aria-label="The changes are about">
              {ABOUTS.map((one) => (
                <button type="button" key={one} role="radio" aria-checked={about === one} class="about-choice" onClick={() => setAbout(one)}>
                  {ABOUT_NAMES[one]}
                </button>
              ))}
            </div>
          )}
          <textarea class="field" rows={3} placeholder="What should change?" value={text} onInput={(event) => setText((event.target as HTMLTextAreaElement).value)} autoFocus />
          <div class="card-actions">
            <button type="button" class="mg-button quiet" onClick={() => setAsking(false)}>
              Cancel
            </button>
            <button type="submit" class="mg-button primary" disabled={!text.trim()}>
              Send to your agent
            </button>
          </div>
        </form>
      )}
      {error && <p class="error">{error}</p>}
    </>
  );
}

/** The prototype, full size, in a frame that runs its scripts and reaches nothing else: no origin, no network. */
export function Prototype({ told, meta }: { told: Told; meta: Meta }) {
  const session = told.session;
  const prototype = session?.state.prototype;
  if (!session || !prototype) return <div class="spec empty">No prototype yet. Your agent makes one beside the spec, for you to try before approving.</div>;
  return (
    <div class="prototype">
      <Verdict told={told} meta={meta} what="prototype" />
      <iframe
        key={prototype.version}
        class="prototype-frame"
        title={`Prototype, version ${prototype.version}`}
        src={`/prototype/${session.id}/${prototype.version}`}
        sandbox="allow-scripts"
        referrerpolicy="no-referrer"
      />
    </div>
  );
}
