// The wizard's panel: mostly blank and calm. moon glass's dock holds the views (Connect your agent; the interview;
// What we know so far; the spec), laid out for where the session stands, and its tabs are drawn as moon glass draws
// them. A slim bar along the top shows the steps. Everything shown comes from the server's events.

import { render } from 'preact';
import { useState } from 'preact/hooks';
import { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Binding } from '../../moonglass/src/core/commands.ts';
import type { Dock } from '../../moonglass/src/core/dock.ts';
import { activate, dock, group, groupOf, open, split } from '../../moonglass/src/core/dock.ts';
import { applyTier, chooseTier } from '../../moonglass/src/core/tiers.ts';
import { hearKeys, Palette, Workbench } from '../../moonglass/src/preact/index.ts';
import { stepIndex, STEPS } from '../shared/steps.ts';
import { Connect } from './connect.tsx';
import { Interview } from './interview.tsx';
import type { Meta, Told } from './live.ts';
import { follow, isLost, listen, meta as readMeta, now, send, useFollowing, useTold } from './live.ts';
import { applyLook, chosenLook, keptLook, LOOKS, nextLook } from './looks.ts';
import { Known, Prototype, Spec } from './sides.tsx';

type Stage = 'loading' | 'connect' | 'interview' | 'spec';

const stageOf = (told: Told | null): Stage => (!told ? 'loading' : !told.agent ? 'connect' : told.session?.state.spec ? 'spec' : 'interview');

// On a narrow screen (a phone) there is room for one group: What we know so far becomes a tab beside the rest.
const narrow = matchMedia('(max-width: 760px)');
const side = (main: Dock['root']) => split('s-side', 'row', { secondPx: 360 }, main, group('side', ['known']));
function layoutFor(stage: Stage, told: Told | null): Dock {
  const asked = Boolean(told?.session?.state.questions.length);
  const tabs = (views: string[], active = views[0]!) => (narrow.matches ? dock(group('main', [...views, 'known'], active)) : dock(side(group('main', views, active))));
  switch (stage) {
    case 'loading':
      // Nothing that acts until the server has said where things stand: Connect would make an invitation.
      return dock(group('main', ['interview']));
    case 'connect':
      return asked ? tabs(['connect', 'interview'], 'connect') : dock(group('main', ['connect']));
    case 'interview':
      return tabs(['interview']);
    case 'spec':
      return tabs(told?.session?.state.prototype ? ['spec', 'prototype', 'interview'] : ['spec', 'interview'], 'spec');
  }
}

const meta: Meta = await readMeta();
document.title = `${meta.name} · Describe your application`;

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const retier = () => applyTier(document.documentElement, chooseTier({ path: 'webgpu', reducedMotion: calm.matches }), calm.matches);
calm.addEventListener('change', retier);
retier();

let look = chosenLook(location.search, keptLook());
applyLook(look);
const lookHeard = new Set<() => void>();
const changeLook = () => {
  look = nextLook(look.id);
  applyLook(look);
  lookHeard.forEach((one) => one());
};

const app = new MoonGlass(layoutFor('loading', null));
const openSpec = () => app.setDock((was) => open(was, 'spec', 'main'));
const openPrototype = () => app.setDock((was) => open(was, 'prototype', 'main'));

/** The views draw from the server's state: each listens, and draws again when it changes. */
function Live({ draw }: { draw: (told: Told) => preact.ComponentChildren }) {
  const told = useTold();
  return told ? <>{draw(told)}</> : <div class="loading">Opening…</div>;
}

app.views.add({ id: 'connect', title: 'Connect your agent', body: { kind: 'custom', component: () => <Connect meta={meta} /> } });
app.views.add({ id: 'interview', title: 'Interview', body: { kind: 'custom', component: () => <Live draw={(told) => <Interview told={told} name={meta.name} openSpec={openSpec} openPrototype={openPrototype} />} /> } });
app.views.add({ id: 'known', title: 'What we know so far', body: { kind: 'custom', component: () => <Live draw={(told) => <Known told={told} />} /> } });
app.views.add({ id: 'prototype', title: 'Prototype', body: { kind: 'custom', component: () => <Live draw={(told) => <Prototype told={told} meta={meta} />} /> } });
app.views.add({ id: 'spec', title: 'Spec', body: { kind: 'custom', component: () => <Live draw={(told) => <Spec told={told} meta={meta} />} /> } });

app.commands.add({ id: 'view.interview', name: 'Show the interview', run: () => app.setDock((was) => open(was, 'interview', 'main')) });
app.commands.add({ id: 'view.known', name: 'Show what we know so far', run: () => app.setDock((was) => open(was, 'known')) });
app.commands.add({ id: 'view.spec', name: 'Show the spec', run: openSpec });
app.commands.add({ id: 'view.prototype', name: 'Show the prototype', run: openPrototype });
app.commands.add({ id: 'look.next', name: `Next look (${LOOKS.map((one) => one.name).join(', ')})`, run: changeLook });
for (const one of LOOKS)
  app.commands.add({
    id: `look.${one.id}`,
    name: `Look: ${one.name}, ${one.about}`,
    run: () => {
      look = one;
      applyLook(look);
      lookHeard.forEach((heard) => heard());
    },
  });
const bind = (pairs: Record<string, string>): Binding[] => Object.entries(pairs).map(([keys, command]) => ({ keys, command, context: 'anywhere', layer: 'builtin' }));
app.keymaps.add({ id: 'moonglass', bindings: bind({ 'mod+k': 'palette.open', 'mod+shift+p': 'palette.open' }) });
app.keymaps.add({ id: 'wizard', bindings: bind({ 'alt+1': 'view.interview', 'alt+2': 'view.known', 'alt+3': 'view.spec', 'alt+4': 'view.prototype', l: 'look.next' }) });

// The layout follows the stage, and a new version of the spec comes forward; within a stage, the person's own
// arrangement of the tabs is left as it is.
let stage: Stage = 'loading';
let specVersion = 0;
let prototypeVersion = 0;
listen(() => {
  const told = now();
  const next = stageOf(told);
  const version = told?.session?.state.spec?.version ?? 0;
  const tried = told?.session?.state.prototype?.version ?? 0;
  if (next !== stage) app.setDock(() => layoutFor(next, told));
  else if (version > specVersion) openSpec();
  // The first prototype joins the spec as a tab beside it, leaving the spec in front to be read first; a later one,
  // made for changes the person asked for, comes forward itself.
  else if (tried > prototypeVersion && prototypeVersion === 0 && version > 0) app.setDock((was) => activate(open(was, 'prototype', 'main'), groupOf(was.root, 'spec')?.active ?? 'spec'));
  else if (tried > prototypeVersion) openPrototype();
  stage = next;
  specVersion = version;
  prototypeVersion = tried;
});

narrow.addEventListener('change', () => app.setDock(() => layoutFor(stage, now())));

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
          <span class="step-num" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span class="step-name">{step.name}</span>
        </li>
      ))}
    </ol>
  );
}

function Bar() {
  const told = useTold();
  useFollowing(
    (heard) => {
      lookHeard.add(heard);
      return () => lookHeard.delete(heard);
    },
    () => look,
  );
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
        <button class="mg-button quiet look-button" onClick={changeLook} title="Change the look (L)" aria-label={`Look: ${look.name}. Change the look`}>
          <span class="look-word">Look: </span>
          {look.name} <kbd>L</kbd>
        </button>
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
  const told = useTold();
  return told ? <Steps told={told} /> : null;
}

/**
 * The dock, drawn again whenever it changes. moon glass's Workbench listens from an effect, after its first drawing,
 * so a change made in between (the server's first state arriving at once) went unseen and the page kept its first
 * layout; this listens as it is laid out and catches up on anything it missed.
 */
function Dock() {
  useFollowing((heard) => app.listen(heard), () => app.dock);
  return <Workbench app={app} />;
}

function Shell() {
  return (
    <div class="shell">
      <Bar />
      <StepStrip />
      <Dock />
      <Palette app={app} />
    </div>
  );
}

hearKeys(app);
follow();
render(<Shell />, document.getElementById('root')!);
