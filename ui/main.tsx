// The wizard's panel: mostly blank and calm. moon glass's dock holds the views (Connect your agent; the interview;
// What we know so far; the spec), laid out for where the session stands, and its tabs are drawn as moon glass draws
// them. A slim bar along the top shows the steps. Everything shown comes from the server's events.

import { render } from 'preact';
import { useState } from 'preact/hooks';
import { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Binding } from '../../moonglass/src/core/commands.ts';
import type { Dock } from '../../moonglass/src/core/dock.ts';
import { dock, group, open, split } from '../../moonglass/src/core/dock.ts';
import { applyTier, chooseTier } from '../../moonglass/src/core/tiers.ts';
import { hearKeys, Palette, useHeard, Workbench } from '../../moonglass/src/preact/index.ts';
import { stepIndex, STEPS } from '../shared/steps.ts';
import { Connect } from './connect.tsx';
import { Interview } from './interview.tsx';
import type { Meta, Told } from './live.ts';
import { follow, isLost, listen, meta as readMeta, now, send } from './live.ts';
import { Known, Spec } from './sides.tsx';

type Stage = 'loading' | 'connect' | 'interview' | 'spec';

const stageOf = (told: Told | null): Stage => (!told ? 'loading' : !told.agent ? 'connect' : told.session?.state.spec ? 'spec' : 'interview');

const side = (main: Dock['root']) => split('s-side', 'row', { secondPx: 340 }, main, group('side', ['known']));
function layoutFor(stage: Stage, told: Told | null): Dock {
  const asked = Boolean(told?.session?.state.questions.length);
  switch (stage) {
    case 'loading':
    case 'connect':
      return dock(asked ? side(group('main', ['connect', 'interview'], 'connect')) : group('main', ['connect']));
    case 'interview':
      return dock(side(group('main', ['interview'])));
    case 'spec':
      return dock(side(group('main', ['spec', 'interview'], 'spec')));
  }
}

const meta: Meta = await readMeta();
document.title = `${meta.name} · Describe your application`;

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const retier = () => applyTier(document.documentElement, chooseTier({ path: 'webgpu', reducedMotion: calm.matches }), calm.matches);
calm.addEventListener('change', retier);
retier();

const app = new MoonGlass(layoutFor('loading', null));
const openSpec = () => app.setDock((was) => open(was, 'spec', 'main'));

/** The views draw from the server's state: each listens, and draws again when it changes. */
function Live({ draw }: { draw: (told: Told) => preact.ComponentChildren }) {
  useHeard(listen);
  const told = now();
  return told ? <>{draw(told)}</> : <div class="loading">Opening…</div>;
}

app.views.add({ id: 'connect', title: 'Connect your agent', body: { kind: 'custom', component: () => <Connect meta={meta} /> } });
app.views.add({ id: 'interview', title: 'Interview', body: { kind: 'custom', component: () => <Live draw={(told) => <Interview told={told} name={meta.name} openSpec={openSpec} />} /> } });
app.views.add({ id: 'known', title: 'What we know so far', body: { kind: 'custom', component: () => <Live draw={(told) => <Known told={told} />} /> } });
app.views.add({ id: 'spec', title: 'Spec', body: { kind: 'custom', component: () => <Live draw={(told) => <Spec told={told} meta={meta} />} /> } });

app.commands.add({ id: 'view.interview', name: 'Show the interview', run: () => app.setDock((was) => open(was, 'interview', 'main')) });
app.commands.add({ id: 'view.known', name: 'Show what we know so far', run: () => app.setDock((was) => open(was, 'known')) });
app.commands.add({ id: 'view.spec', name: 'Show the spec', run: openSpec });
const bind = (pairs: Record<string, string>): Binding[] => Object.entries(pairs).map(([keys, command]) => ({ keys, command, context: 'anywhere', layer: 'builtin' }));
app.keymaps.add({ id: 'moonglass', bindings: bind({ 'mod+k': 'palette.open', 'mod+shift+p': 'palette.open' }) });
app.keymaps.add({ id: 'wizard', bindings: bind({ 'alt+1': 'view.interview', 'alt+2': 'view.known', 'alt+3': 'view.spec' }) });

// The layout follows the stage, and a new version of the spec comes forward; within a stage, the person's own
// arrangement of the tabs is left as it is.
let stage: Stage = 'loading';
let specVersion = 0;
listen(() => {
  const told = now();
  const next = stageOf(told);
  const version = told?.session?.state.spec?.version ?? 0;
  if (next !== stage) app.setDock(() => layoutFor(next, told));
  else if (version > specVersion) openSpec();
  stage = next;
  specVersion = version;
});

function Steps({ told }: { told: Told }) {
  const state = told.session?.state;
  if (!state || !told.agent) return <ol class="steps" />;
  const at = stepIndex(state.step);
  const finished = state.phase === 'approved';
  return (
    <ol class="steps" aria-label="Steps">
      {STEPS.map((step, index) => (
        <li key={step.id} class={finished || index < at ? 'is-done' : index === at ? 'is-now' : ''} aria-current={index === at ? 'step' : undefined}>
          <span class="dot" aria-hidden="true" />
          {step.name}
        </li>
      ))}
    </ol>
  );
}

function Bar() {
  useHeard(listen);
  const told = now();
  const [error, setError] = useState('');
  const agent = told?.agent;
  const fresh = () => {
    if (!told?.session?.entries.some((one) => one.from === 'person') || confirm('Start a new interview? This one is kept in its folder.')) send('/api/sessions').catch((failed: Error) => setError(failed.message));
  };
  const disconnect = () => confirm('Disconnect your agent? Its credential stops working; you can connect it again.') && send('/api/disconnect').catch((failed: Error) => setError(failed.message));
  return (
    <header class="bar">
      <div class="bar-brand">
        <span class="bar-name">{meta.name}</span>
        <span class="bar-sub">{told?.session?.state.notes.find((one) => one.step === 'purpose')?.text ?? 'Describe the application you want'}</span>
      </div>
      <div class="bar-end">
        {isLost() && <span class="tag warn">The server is not answering; trying again</span>}
        {error && <span class="tag warn">{error}</span>}
        {agent && (
          <span class={`bar-agent ${told?.waiting ? 'is-waiting' : ''}`} title={`Connected ${new Date(agent.joined).toLocaleString()}`}>
            <span class="dot" aria-hidden="true" />
            {agent.name}
          </span>
        )}
        {agent && (
          <button class="mg-button quiet" onClick={fresh}>
            New interview
          </button>
        )}
        {agent && (
          <button class="mg-button quiet" onClick={disconnect}>
            Disconnect
          </button>
        )}
      </div>
    </header>
  );
}

function StepStrip() {
  useHeard(listen);
  const told = now();
  return told ? <Steps told={told} /> : null;
}

function Shell() {
  return (
    <div class="shell">
      <Bar />
      <StepStrip />
      <Workbench app={app} />
      <Palette app={app} />
    </div>
  );
}

hearKeys(app);
follow();
render(<Shell />, document.getElementById('root')!);
