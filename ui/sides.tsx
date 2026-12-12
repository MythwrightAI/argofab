// "What we know so far", filled by the agent's notes, and the spec drawn as a document with Approve and Ask for
// changes. Approving marks it approved and stops there: this version builds nothing.

import { useState } from 'preact/hooks';
import { STEPS } from '../shared/steps.ts';
import type { Meta, Told } from './live.ts';
import { send } from './live.ts';
import { Markdown } from './markdown.tsx';

export function Known({ told }: { told: Told }) {
  const state = told.session?.state;
  const notes = state?.notes ?? [];
  if (!notes.length) return <div class="known empty">Nothing yet. What your agent learns shows here as you go.</div>;
  return (
    <div class="known">
      {STEPS.map((step) => {
        const under = notes.filter((one) => one.step === step.id);
        if (!under.length) return null;
        return (
          <section key={step.id} class={`known-step ${state?.step === step.id ? 'is-now' : ''}`}>
            <h3>{step.name}</h3>
            <ul>
              {under.map((note) => (
                <li key={note.id} data-note={note.id}>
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
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  if (!session || !spec) return <div class="spec empty">No spec yet. Your agent writes one at the end of the interview.</div>;
  const state = session.state;
  const act = (path: string, body: unknown) =>
    send(path, body).then(
      () => {
        setAsking(false);
        setText('');
        setError('');
      },
      (failed: Error) => setError(failed.message),
    );
  const where = `${meta.data}/sessions/${session.id}/spec.md`;
  return (
    <div class="spec">
      <div class="spec-bar">
        <div class="spec-title">
          Spec <span class="dim">· version {spec.version}</span>
          {state.phase === 'changes' && <span class="tag">changes asked; your agent is revising it</span>}
        </div>
        {state.phase === 'spec' && !asking && (
          <div class="spec-actions">
            <button class="mg-button" onClick={() => setAsking(true)}>
              Ask for changes
            </button>
            <button class="mg-button primary" onClick={() => act('/api/approve', { version: spec.version })}>
              Approve
            </button>
          </div>
        )}
      </div>
      {state.phase === 'approved' && (
        <div class="approved" role="status">
          <strong>Approved.</strong> {meta.name} stops here in this version: nothing is built yet. Building from this spec is the wizard's second half, still to come. The spec is kept
          in <code class="code">{where}</code>.
        </div>
      )}
      {asking && (
        <form
          class="changes"
          onSubmit={(event) => {
            event.preventDefault();
            act('/api/changes', { version: spec.version, text });
          }}
        >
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
      <div class="spec-page">
        <Markdown source={spec.text} />
      </div>
    </div>
  );
}
