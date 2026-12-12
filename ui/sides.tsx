// The spec drawn as a document beside its steps bar, the prototype beside it, and the bar over both with Approve and
// Ask for changes. Approving marks them approved and stops there: this version builds nothing.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { About } from '../shared/session.ts';
import { ABOUTS } from '../shared/session.ts';
import { sectionOfStep, sectionSlug, stepOfSection } from '../shared/steps.ts';
import type { Meta, Told } from './live.ts';
import { send } from './live.ts';
import { Markdown } from './markdown.tsx';
import { mac } from '../../moonglass/src/preact/index.ts';
import { useAsked } from './keys.tsx';
import { StepRail } from './steprail.tsx';

export function Spec({ told, meta }: { told: Told; meta: Meta }) {
  const session = told.session;
  const spec = session?.state.spec;
  const scroller = useRef<HTMLDivElement>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  // The section in view: the last heading at or above the top of the page, under the sticky bar.
  const spy = () => {
    const at = scroller.current;
    if (!at || !at.clientHeight) return;
    const top = at.getBoundingClientRect().top + 80;
    let found: string | null = null;
    for (const heading of at.querySelectorAll<HTMLElement>('.doc h3')) {
      if (heading.getBoundingClientRect().top > top) break;
      found = stepOfSection(heading.textContent ?? '', session?.state.steps) ?? found;
    }
    setViewing(found ?? session?.state.steps[0]?.id ?? null);
  };
  useEffect(spy, [spec?.text]);
  if (!session || !spec) return <div class="spec empty">No spec yet. Your agent writes one at the end of the interview.</div>;
  const jump = (step: string) => {
    const one = session.state.steps.find((each) => each.id === step);
    const want = sectionSlug(one ? sectionOfStep(one) : '');
    const heading = [...(scroller.current?.querySelectorAll<HTMLElement>('.doc [data-section]') ?? [])].find((one) => (one.dataset.section ?? '').startsWith(want));
    heading?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setViewing(step);
  };
  return (
    <div class="with-rail">
      <StepRail state={session.state} viewing={viewing} jump={jump} label="Steps, and the sections of the spec they fed" />
      <div class="spec" ref={scroller} onScroll={spy}>
        <Verdict told={told} meta={meta} what="spec" />
        <div class="spec-page">
          <Markdown
            source={spec.text}
            resolve={(src) => {
              // A figure the spec names, kept with its version; the page asks again as figures arrive after it.
              const name = src.split('/').pop() ?? '';
              return (spec.figures ?? []).includes(name) ? `/api/figures/${session.id}/${spec.version}/${encodeURIComponent(name)}?at=${session.state.last}` : null;
            }}
          />
        </div>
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
  const bar = useRef<HTMLDivElement>(null);
  // A key asks the Verdict of the view in front: the one whose bar can be seen.
  const inFront = () => Boolean(bar.current && bar.current.offsetParent !== null);
  const approve = () => spec && act('/api/approve', { version: spec.version, prototype: prototype?.version ?? null });
  useAsked('approve', () => inFront() && state.phase === 'spec' && approve());
  useAsked('changes', () => inFront() && state.phase === 'spec' && setAsking(true));
  const folder = `${meta.data}/sessions/${session.id}`;
  return (
    <>
      <div class="spec-bar" ref={bar}>
        <div class="spec-title">
          {what === 'spec' ? 'Spec' : 'Prototype'} <span class="dim">· version {shown?.version}</span>
          {what === 'prototype' && <span class="tag">A prototype: not the application</span>}
          {state.phase === 'changes' && <span class="tag">changes asked; your agent is on them</span>}
        </div>
        <div class="spec-actions">
          {what === 'prototype' && prototype && (
            <a class="mg-button quiet" href={`/prototype/${session.id}/${prototype.version}`} target="_blank" rel="noopener noreferrer" title="Open alone (O)">
              Open alone ↗
            </a>
          )}
          {state.phase === 'spec' && spec && !asking && (
            <>
              <button class="mg-button" onClick={() => setAsking(true)} title="Ask for changes (C)">
                Ask for changes
              </button>
              <button class="mg-button primary" onClick={approve} title={`Approve (${mac ? '⌘' : 'Ctrl'}+Enter)`}>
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
            if (text.trim()) act('/api/changes', { version: spec.version, text, about });
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              setAsking(false);
            } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              (event.currentTarget as HTMLFormElement).requestSubmit();
            }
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
