// The wizard's panel. moon glass's dock holds one panel, chosen by where things stand: Connect your agent, or the
// session (the Interview, the Spec and the Prototype behind a segmented control). The whole width is the session.
// Every action has a key (keys.tsx). Everything shown comes from the server's events.

import { render } from 'preact';
import { useErrorBoundary } from 'preact/hooks';
import { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Dock } from '../../moonglass/src/core/dock.ts';
import { dock, group } from '../../moonglass/src/core/dock.ts';
import { applyTier, chooseTier } from '../../moonglass/src/core/tiers.ts';
import { hearKeys, Palette, Workbench } from '../../moonglass/src/preact/index.ts';
import { Connect } from './connect.tsx';
import { Front } from './front.tsx';
import { begun, purposeAsked } from '../shared/session.ts';
import { Interview } from './interview.tsx';
import type { Meta, Told } from './live.ts';
import { follow, isLost, isStale, listen, meta as readMeta, now, send, useFollowing, useTold } from './live.ts';
import { Sheet, wireKeys } from './keys.tsx';
import { Interviews } from './sessions.tsx';
import { chosenTier, Hamburger, SideNav } from './sidenav.tsx';
import { Bubbles } from './bubbles.tsx';
import { animationsOff, listenAnimations } from './motion.ts';
import { StepsTable } from './stepstable.tsx';
import { Pane, SessionHead } from './session.tsx';
import { Plan } from './plan.tsx';
import { TeamView } from './team.tsx';
import { SetupView } from './setup.tsx';
import { Prototype, Spec } from './sides.tsx';
import type { ViewId } from './views.ts';
import { choose, seenAll, track } from './views.ts';

type Stage = 'loading' | 'front' | 'connect' | 'session';

/** Whether the person asked to connect an agent (Reconnect, Connect your agent): the connect screen is theirs to open. */
let connectAsked = false;
const heardConnect = new Set<() => void>();
const askConnect = (on: boolean) => {
  connectAsked = on;
  heardConnect.forEach((one) => one());
};

/**
 * Where the page stands: the front screen until an interview has begun (the person wrote what they want to build, or
 * the agent asked something); then the session. Connect your agent comes for an interview no agent has joined yet, and
 * when the person asks for it; an agent that disconnects leaves the session as it was, readable, never a trap.
 */
const stageOf = (told: Told | null): Stage => {
  if (!told) return 'loading';
  // Connect your agent may come first, before anything is written: once it has joined, the front screen again.
  // The purpose still being asked (nothing written yet, even where an agent connected first and asked it) is the front
  // screen, whatever asked it: one look for the first question.
  if (!told.session || !begun(told.session.state) || purposeAsked(told.session.state)) return connectAsked && !told.agent ? 'connect' : 'front';
  if (told.agent) return 'session';
  if (connectAsked) return 'connect';
  // An interview an agent has worked in (it joined it, or said or asked something there) stays in view.
  return told.session.entries.some((one) => one.kind === 'connected' || one.from === 'agent') ? 'session' : 'connect';
};

// The dock holds one panel, the whole width: Connect your agent, or the session (its views behind a segmented
// control).
function layoutFor(stage: Stage): Dock {
  return dock(group('main', [stage === 'connect' ? 'connect' : 'session']));
}

// An address from an earlier version may carry `?look=`; there is one look now, so it is dropped.
if (new URLSearchParams(location.search).has('look')) {
  const url = new URL(location.href);
  url.searchParams.delete('look');
  history.replaceState(null, '', url);
}

const meta: Meta = await readMeta();
document.title = meta.name;

// The tier the person chose in the menu's settings wins; else what the machine and their settings allow. Motion is
// calm while animations are off (the menu's setting, else the system's reduced motion).
const retier = () => applyTier(document.documentElement, chosenTier() ?? chooseTier({ path: 'webgpu', reducedMotion: animationsOff() }), animationsOff());
listenAnimations(retier);
retier();

const app = new MoonGlass(layoutFor('loading'));
const openSpec = () => choose('spec');
const openPrototype = () => choose('prototype');

/** The views draw from the server's state: each listens, and draws again when it changes. */
function Live({ draw }: { draw: (told: Told) => preact.ComponentChildren }) {
  const told = useTold();
  return told ? <>{draw(told)}</> : <div class="loading">Opening…</div>;
}

/** The session: its views behind the segmented control, each drawn always and shown when chosen. */
function SessionViews({ told }: { told: Told }) {
  const views: ViewId[] = ['interview', 'spec', 'prototype', 'plan', 'setup', 'team'];
  return (
    <div class="session">
      {!told.agent && (
        <div class="away" role="status">
          <span>
            <strong>Your agent disconnected.</strong> The interview is kept as it was; read it, or go on.
          </span>
          <button class="mg-button primary" onClick={reconnect}>
            Reconnect
          </button>
          <button class="mg-button quiet" onClick={fresh}>
            New interview
          </button>
        </div>
      )}
      <SessionHead told={told} views={views} />
      <div class="session-body">
        <Pane view="interview">
          <Interview told={told} name={meta.name} openSpec={openSpec} openPrototype={openPrototype} />
        </Pane>
        <Pane view="spec">
          <Spec told={told} meta={meta} />
        </Pane>
        <Pane view="prototype">
          <Prototype told={told} meta={meta} />
        </Pane>
        <Pane view="plan">
          <Plan told={told} app={app} />
        </Pane>
        <Pane view="setup">
          <SetupView told={told} />
        </Pane>
        <Pane view="team">
          <TeamView told={told} />
        </Pane>
      </div>
    </div>
  );
}

// The panels are chosen by where things stand, never opened by hand: moon glass's own "Open view" commands for them
// are taken by these, which the palette does not offer.
for (const id of ['connect', 'session']) app.commands.add({ id: `view.open.${id}`, name: id, run: () => false, shown: () => false });
app.views.add({
  id: 'connect',
  title: 'Connect your agent',
  body: {
    kind: 'custom',
    component: () => (
      <Live
        draw={(told) => {
          const begunNow = Boolean(told.session && begun(told.session.state));
          const worked = Boolean(told.session?.entries.some((one) => one.kind === 'connected' || one.from === 'agent'));
          // Back: to the interview an agent worked in, or to the front screen where nothing is written yet.
          return <Connect meta={meta} brief={told.session?.state.brief ?? null} fresh={begunNow ? fresh : null} back={worked || !begunNow ? () => askConnect(false) : null} backTo={begunNow ? 'the interview' : 'the first question'} />;
        }}
      />
    ),
  },
});
app.views.add({ id: 'session', title: 'Session', body: { kind: 'custom', component: () => <Live draw={(told) => <SessionViews told={told} />} /> } });

let stage: Stage = 'loading';
const fresh = () => {
  const told = now();
  if (!told?.session?.entries.some((one) => one.from === 'person') || confirm('Start a new interview? This one is kept, and Interviews opens it again.'))
    send('/api/sessions').then(
      () => askConnect(false),
      (failed: Error) => alert(failed.message),
    );
};
const reconnect = () => askConnect(true);
// The stage follows the person's asking too, not only the server.
heardConnect.add(() => {
  const next = stageOf(now());
  if (next !== stage) {
    app.setDock(() => layoutFor(next));
    stage = next;
  }
});
const disconnect = () => {
  if (confirm('Disconnect your agent? Its credential stops working; you can connect it again.')) send('/api/disconnect').catch((failed: Error) => alert(failed.message));
};
wireKeys(app, { connecting: () => stage !== 'session', fresh, disconnect, reconnect, menu: () => setMenu(!menuOpen) });

// The layout follows the stage; a new spec comes forward, as does a prototype made for changes the person asked for.
// The first prototype joins as a segment marked new, leaving the spec in front to be read first.
let specVersion = 0;
let prototypeVersion = 0;
let phase = '';
let sessionId = '';
listen(() => {
  const told = now();
  // An agent that has joined puts away the asking to connect: the next disconnect leaves the session in view.
  if (told?.agent && connectAsked) connectAsked = false;
  const next = stageOf(told);
  const session = told?.session;
  const version = session?.state.spec?.version ?? 0;
  const tried = session?.state.prototype?.version ?? 0;
  if (next !== stage) app.setDock(() => layoutFor(next));
  if (session && session.id !== sessionId) {
    // A page opened, or a new interview: it has seen what is there; the spec is in front if there is one.
    track(told);
    seenAll();
    choose(session.state.phase === 'approved' && session.state.plan ? 'plan' : version ? 'spec' : 'interview');
  } else {
    track(told);
    // Approving brings the board forward (the team comes next); a plan drafted during the interview is marked new.
    if (session?.state.phase === 'approved' && phase !== 'approved' && phase !== '' && session.state.plan) choose('plan');
    else if (version > specVersion) choose('spec');
    else if (tried > prototypeVersion && prototypeVersion > 0) choose('prototype');
  }
  stage = next;
  sessionId = session?.id ?? '';
  specVersion = version;
  prototypeVersion = tried;
  phase = session?.state.phase ?? '';
});


/** Whether the menu is open: the hamburger, its key (Alt+M) and Esc share it. */
let menuOpen = false;
const heardMenu = new Set<() => void>();
const setMenu = (open: boolean) => {
  menuOpen = open;
  heardMenu.forEach((one) => one());
};

function Bar() {
  const told = useTold();
  const agent = told?.agent;
  useFollowing(
    (heard) => {
      heardMenu.add(heard);
      return () => heardMenu.delete(heard);
    },
    () => menuOpen,
  );
  return (
    <header class="bar">
      <div class="bar-brand">
        <Hamburger open={menuOpen} toggle={() => setMenu(!menuOpen)} />
      </div>
      <div class="bar-end">
        {isLost() && <span class="tag warn">The server is not answering; trying again</span>}
        {isStale() && (
          <button class="mg-button quiet" onClick={() => location.reload()}>
            The panel was updated: reload
          </button>
        )}
      </div>
      <SideNav
        open={menuOpen}
        close={() => setMenu(false)}
        retier={retier}
        items={[
          { label: 'New interview', keys: 'Alt+N', run: fresh },
          { label: 'Interviews', keys: 'Alt+I', run: () => app.run('interviews.show') },
          ...(agent ? [{ label: 'Disconnect your agent', keys: 'Alt+Shift+D', run: disconnect }] : stageOf(told) !== 'connect' ? [{ label: 'Connect your agent', keys: 'Alt+Shift+C', run: reconnect }] : []),
          { label: 'Keyboard shortcuts', keys: '?', run: () => app.run('keys.show') },
        ]}
      />
    </header>
  );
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

/**
 * Whatever goes wrong drawing a part of the panel, the page still draws: the part says so in a sentence, with a way
 * to draw it again, and the rest of the page and the keys go on working.
 */
function Guard({ children }: { children: preact.ComponentChildren }) {
  const [failed, reset] = useErrorBoundary((error: unknown) => console.error(error));
  if (!failed) return <>{children}</>;
  return (
    <div class="guard" role="alert">
      <p>This part of the panel could not be drawn: {failed instanceof Error ? failed.message : String(failed)}.</p>
      <p>Your interview is safe on disk. Reload the page, or try drawing it again.</p>
      <button class="mg-button" onClick={reset}>
        Draw it again
      </button>
    </div>
  );
}

function Shell() {
  const told = useTold();
  useFollowing(
    (heard) => {
      heardConnect.add(heard);
      return () => heardConnect.delete(heard);
    },
    () => connectAsked,
  );
  const stage = stageOf(told);
  return (
    <div class="shell">
      {/* One header for every stage, so the menu it holds lives on (and slides out) as the stage changes under it. */}
      <Bubbles stage={stage} frames={app.frames} />
      {stage !== 'loading' && <Bar />}
      {stage === 'front' && (
        <Guard>
          <Front connected={Boolean(told?.agent)} connect={reconnect} />
        </Guard>
      )}
      {(stage === 'connect' || stage === 'session') && (
        <Guard>
          <Dock />
        </Guard>
      )}
      <Guard>
        <Palette app={app} />
        <Sheet app={app} />
        <Interviews fresh={fresh} />
          {told && <StepsTable told={told} />}
      </Guard>
    </div>
  );
}

hearKeys(app);
follow();
render(<Shell />, document.getElementById('root')!);
