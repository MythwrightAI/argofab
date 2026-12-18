// The wizard's panel. moon glass's dock holds one panel, chosen by where things stand: Connect your agent, or the
// session (the Interview, the Spec and the Prototype behind a segmented control). The whole width is the session.
// Every action has a key (keys.tsx). Everything shown comes from the server's events.

import { render } from 'preact';
import { useErrorBoundary } from 'preact/hooks';
import { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Dock } from '../../moonglass/src/core/dock.ts';
import { dock, group } from '../../moonglass/src/core/dock.ts';
import { applyTier, chooseTier } from '../../moonglass/src/core/tiers.ts';
import { AppDialogs, AppMenus, BackdropControls, DesktopChrome, hearKeys, Palette, Tips, Workbench } from '../../moonglass/src/preact/index.ts';
import { isDesktop } from '../../moonglass/src/core/desktop.ts';
import { Connect } from './connect.tsx';
import { Front } from './front.tsx';
import { begun, purposeAsked } from '../shared/session.ts';
import { Interview } from './interview.tsx';
import type { Meta, Told } from './live.ts';
import { follow, isLost, isStale, listen, meta as readMeta, now, send, setHostWord, signIn, useFollowing, useTold } from './live.ts';
import { SignIn } from './signin.tsx';
import { ask, Sheet, wireKeys } from './keys.tsx';
import { wireVersions } from './versions.tsx';
import { wireEarlierPins } from './earlier.tsx';
import { Pressed } from './tries.tsx';
import { BuildWindow } from './build.tsx';
import { ChatButton, SideDrawer } from './chat.tsx';
import { setWays } from './connecting.tsx';
import { draftsOf } from './drafts.ts';
import { wireKinds } from './kinds.tsx';
import { SimulationPlayer } from './simulation.tsx';
import { DevTools } from './devtools.tsx';
import { wireModels } from './models.tsx';
import { wireDesign } from './design.tsx';
import { Interviews, NewProject } from './sessions.tsx';
import { FrontColumn } from './column.tsx';
import { Help } from './help.tsx';
import { disconnectAgent, TookOver } from './agentline.tsx';
import { background, Bubbles, chooseBackground, listenBackground } from './bubbles.tsx';
import { animationsOff, chosenTier, listenAnimations, motionChoice, toggleAnimations } from './motion.ts';
import { followLook } from './look.ts';
import { layoutFromAddress } from './golden.ts';
import { StepsTable } from './stepstable.tsx';
import { Pane, SessionHead } from './session.tsx';
import { Plan } from './plan.tsx';
import { TeamView } from './team.tsx';
import { SetupView } from './setup.tsx';
import { Prototype, Spec } from './sides.tsx';
import type { ViewId } from './views.ts';
import { readyNow, sayReady } from './ready.ts';
import { stillMaking } from './shaping.tsx';
import { choose, chosenView, seenAll, track } from './views.ts';
import { WorkFoot } from './work.tsx';
import { noSpellCheck } from './spelling.ts';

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

// Layout, Usual or Golden ratio (decision 0039): as kept in this browser, or as `?layout=` says, on the root at once.
layoutFromAddress();
// No red lines under words: spell check is off on the page (index.html), and in a field that sets it on again.
noSpellCheck();

// A page not signed in here (decision 0036) is shown how to sign in and nothing else: no events followed, no keys
// heard, nothing of the interview asked for, until a link opens it again.
// A link pasted into a tab already open here changes only the address's fragment, which loads nothing: the page is
// loaded again, so the link is traded as it is when opened anew.
window.addEventListener('hashchange', () => new URLSearchParams(location.hash.slice(1)).has('open') && location.reload());
const refused = await signIn();
if (refused !== null) {
  render(<SignIn said={refused} />, document.getElementById('root')!);
  await new Promise<never>(() => {});
}
const meta: Meta = await readMeta();
setHostWord(meta.id);
document.title = meta.name;

const app = new MoonGlass(layoutFor('loading'));
// moon glass's places (addresses, walking back and forth, workspaces; its 0.29.0) are not the panel's: one session's
// views behind a pill, in one workspace. Their commands are taken away, so the palette offers nothing that does
// nothing, and Alt+Shift+W stays the agent's switch.
for (const id of ['place.back', 'place.forward', 'place.up', 'workspace.next']) app.commands.remove(id);
app.keymaps.remove('moonglass.places');

// Motion is what the person said (Help and settings, Alt+A), handed to moon glass, which every part of it follows
// (presence, the glide, the slide stage, the backdrop, `data-motion` on the root); `system` until they choose. Motion and
// look are apart (the owner, 2026-12-13: turning animations off took the glass off the composer): animations off is calm
// motion and no backdrop, and the tier stays what the graphics allow, the glass and all.
const retier = () => {
  app.setMotion(motionChoice());
  applyTier(document.documentElement, chosenTier() ?? chooseTier({ path: 'webgpu', reducedMotion: false }), animationsOff());
};
listenAnimations(retier);
retier();
const openSpec = () => choose('spec');
const openPrototype = () => choose('prototype');

/** The views draw from the server's state: each listens, and draws again when it changes. */
function Live({ draw }: { draw: (told: Told) => preact.ComponentChildren }) {
  const told = useTold();
  return told ? <>{draw(told)}</> : <div class="loading">Opening…</div>;
}

/** The session: its views behind the segmented control, each drawn always and shown when chosen. */
function SessionViews({ told }: { told: Told }) {
  draftsOf(told.session?.id ?? '');
  // Developer tools beside Chat, Design and Prototype, where the person turned them on in Profile (argofab-36).
  const views: ViewId[] = ['interview', 'spec', 'prototype', ...(told.profile?.developer ? (['devtools'] as const) : []), 'plan', 'setup', 'team'];
  return (
    <div class="session">
      <SessionHead told={told} views={views} />
      <SimulationPlayer told={told} meta={meta} />
      <Pressed told={told} />
      <div class="session-body">
        <Pane view="interview">
          <Interview told={told} openSpec={openSpec} openPrototype={openPrototype} />
        </Pane>
        <Pane view="spec">
          <Spec told={told} meta={meta} />
        </Pane>
        <Pane view="prototype">
          <Prototype told={told} meta={meta} />
        </Pane>
        {told.profile?.developer && (
          <Pane view="devtools">
            <DevTools told={told} />
          </Pane>
        )}
        <Pane view="plan">
          <Plan told={told} app={app} />
        </Pane>
        <Pane view="setup">
          <SetupView told={told} />
        </Pane>
        <Pane view="team">
          <TeamView told={told} connect={reconnect} />
        </Pane>
        {told.session && <ChatButton />}
        {told.session && <BuildWindow told={told} />}
        {told.session && <SideDrawer told={told} />}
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
          return <Connect meta={meta} brief={told.session?.state.brief ?? null} held={Boolean(told.channel?.held)} fresh={begunNow ? fresh : null} back={worked || !begunNow ? () => askConnect(false) : null} backTo={begunNow ? 'the interview' : 'the first question'} />;
        }}
      />
    ),
  },
});
app.views.add({ id: 'session', title: 'Session', body: { kind: 'custom', component: () => <Live draw={(told) => <SessionViews told={told} />} /> } });

let stage: Stage = 'loading';
/** A new project at once: the front screen's setup, this one kept. */
const startNew = () =>
  send('/api/sessions').then(
    () => askConnect(false),
    (failed: Error) => alert(failed.message),
  );
/** New project (Alt+N): asked first where this one has anything in it (sessions.tsx); at once where it has not. */
const fresh = () => {
  const told = now();
  if (told?.session?.entries.some((one) => one.from === 'person')) ask('new');
  else void startNew();
};
/** Connect agent, from the keys or another view: over the composer in front, or the Chat view's where none is; a page of
 *  its own where nothing is drawn to open it over, or the interview is held in a channel. */
const reconnect = () => {
  if (stage !== 'session' || now()?.channel) return askConnect(true);
  const there = () => [...document.querySelectorAll<HTMLElement>('.connects')].some((one) => one.offsetParent);
  if (!there()) choose('interview');
  requestAnimationFrame(() => requestAnimationFrame(() => (there() ? ask('connect') : askConnect(true))));
};
setWays(() => askConnect(true));
// The stage follows the person's asking too, not only the server.
heardConnect.add(() => {
  const next = stageOf(now());
  if (next !== stage) {
    app.setDock(() => layoutFor(next));
    stage = next;
  }
});
wireKeys(app, { connecting: () => stage !== 'session', fresh, disconnect: disconnectAgent, reconnect });
wireVersions(app);
wireEarlierPins(app);
wireModels(app);
wireDesign(app);
wireKinds(app);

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
  const ready = readyNow(told);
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
    else if (ready) {
      // Made whole: the spec comes forward where the person is still on the wait for it, and is marked new elsewhere.
      if (chosenView() === 'interview') choose('spec');
      sayReady(session?.state.title?.text ?? meta.name, meta.name);
    } else if (version > specVersion && !(told && stillMaking(told))) choose('spec');
    else if (tried > prototypeVersion && prototypeVersion > 0 && !(told && stillMaking(told))) choose('prototype');
  }
  stage = next;
  sessionId = session?.id ?? '';
  specVersion = version;
  prototypeVersion = tried;
  phase = session?.state.phase ?? '';
});


/** The header: what the panel says of the server and of its own build. Projects, settings and the keys are the left
 *  column's (column.tsx). */
function Bar() {
  return (
    <header class="bar">
      <div class="bar-brand" />
      <div class="bar-end">
        <TookOver />
        {isLost() && <span class="tag warn">The server is not answering; trying again</span>}
        {isStale() && (
          <button class="mg-button quiet" onClick={() => location.reload()} data-no-drag>
            The panel was updated: reload
          </button>
        )}
        {/* In moonglass-window (serve --window), the window's three buttons at the header's right end; in a browser,
            nothing (moon glass's DesktopChrome, its decision 0049). */}
        <DesktopChrome />
      </div>
    </header>
  );
}

/** In the window only: the header's empty parts (the left column's top row and the views' pill's row) move the window,
 *  a strip under everything pressed there; in a browser it is not drawn. */
function WindowTop() {
  return isDesktop() ? <div class="window-top" data-drag-region aria-hidden="true" /> : null;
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

/** What moon glass's small panel over the backdrop asks for where it is off (argofab-90; its key is in AGENTS.md alone). */
function turnOn(what: 'backdrop' | 'motion'): void {
  if (what === 'backdrop' && background() === 'none') chooseBackground('bubbles');
  if (animationsOff()) toggleAnimations();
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
      <Bubbles stage={stage} frames={app.frames} tokens={app.tokens} />
      <BackdropControls app={app} turnOn={turnOn} />
      <WindowTop />
      {stage !== 'loading' && <Bar />}
      {stage === 'front' && (
        <Guard>
          <FrontColumn />
          <Front connected={Boolean(told?.agent)} connect={reconnect} />
        </Guard>
      )}
      {(stage === 'connect' || stage === 'session') && (
        <Guard>
          <Dock />
        </Guard>
      )}
      {/* moon glass's Workbench draws the dialogs, the menus and the tooltip; with none drawn (the front screen), they are here. */}
      {stage !== 'connect' && stage !== 'session' && <AppDialogs dialogs={app.dialogs} />}
      {stage !== 'connect' && stage !== 'session' && <AppMenus app={app} />}
      <Tips />
      <Guard>
        <Palette app={app} />
        <Sheet app={app} />
        <Interviews />
        <NewProject start={() => void startNew()} />
        {stage !== 'loading' && <WorkFoot meta={meta} />}
        <Help app={app} meta={meta} />
          {told && <StepsTable told={told} />}
      </Guard>
    </div>
  );
}

hearKeys(app);
follow();
followLook(app, background, listenBackground);
render(<Shell />, document.getElementById('root')!);
