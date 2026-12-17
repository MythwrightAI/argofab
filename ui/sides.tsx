// The spec drawn as a document beside its steps bar, the prototype beside it, and the bar over both with Approve: what
// should change is said in Chat, beside them (chat.tsx). Approving hands the build to Mythwright, where the plan is made (decision 0019).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { pointing, setPlacing, usePinAsked } from './pointed.tsx';
import type { PinFolded, Spot } from '../shared/session.ts';
import type { ComponentChildren } from 'preact';
import type { Pin } from '../../moonglass/src/core/pins.ts';
import { Pins } from '../../moonglass/src/preact/index.ts';
import type { Meta, Told } from './live.ts';
import { pageKey, send, shown as addressed, upload } from './live.ts';
import { useKeeping, writesTo } from './keeping.ts';
import { Markdown } from './markdown.tsx';
import { mac } from '../../moonglass/src/preact/index.ts';
import { useAsked } from './keys.tsx';
import { CommentedPicture } from './picture.tsx';
import { usePlace } from './side.ts';
import { SpecIndex } from './specindex.tsx';
import { SpecWords } from './specwords.tsx';
import { indexOf, inView, linesOf } from './contents.ts';
import { choose, listenViews } from './views.ts';
import { useLayoutHeard } from './layout.tsx';
import { hearAlong } from './along.ts';
import { animationsOff } from './motion.ts';
import { isDesktop } from '../../moonglass/src/core/desktop.ts';
import { useAtWork } from './atwork.ts';
import { usePinFiles } from './pinfiles.tsx';
import { usePalettes } from './palette.tsx';
import { VersionButton } from './versions.tsx';
import { EarlierPins } from './earlier.tsx';
import { DraftSpec } from './shaping.tsx';
import { PlayButton } from './simulation.tsx';

import { Saves, useSaves } from './saves.tsx';
import { TriesButton, TriesDrawer } from './tries.tsx';
import type { Versions } from './versions.tsx';

export function Spec({ told, meta }: { told: Told; meta: Meta }) {
  const session = told.session;
  const spec = session?.state.spec;
  const scroller = useRef<HTMLDivElement>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  // The column is the spec's index (argofab-43), of the version shown.
  const index = useMemo(() => indexOf(spec?.text ?? ''), [spec?.text]);
  // A heading pressed stays marked, though a last section too short to reach the page's top leaves another in view,
  // until the person scrolls the page themselves.
  const held = useRef<string | null>(null);
  // The heading in view: the last at or above the top of the page, under the sticky bar.
  const looking = useRef(() => {});
  const spy = () => {
    const at = scroller.current;
    if (!at || !at.clientHeight) return;
    if (held.current) return setViewing(held.current);
    const drawn = [...at.querySelectorAll<HTMLElement>('.doc [data-section]')];
    setViewing(inView(index, drawn.map((one) => one.getBoundingClientRect().top), at.getBoundingClientRect().top + 80));
  };
  looking.current = spy;
  useEffect(spy, [index]);
  // It may have come while another view was in front (argofab-79): looked at again as this one is shown.
  useEffect(() => listenViews(() => requestAnimationFrame(() => looking.current())), []);
  const letGo = () => {
    held.current = null;
  };
  const heading = linesOf(index).find((one) => one.id === viewing)?.text ?? '';
  usePlace('spec', () => `the spec${spec ? `, version ${spec.version}` : ''}${heading ? `, at "${heading}"` : ''}`);
  if (session && !spec && told.progress.draft.sections.length) return <DraftSpec told={told} />;
  if (!session || !spec) return <div class="spec empty">No spec yet. Your agent writes one at the end of the interview.</div>;
  const jump = (id: string) => {
    const one = linesOf(index).find((each) => each.id === id);
    if (!one) return;
    const heading = scroller.current?.querySelectorAll<HTMLElement>('.doc [data-section]')[one.at];
    held.current = id;
    setViewing(id);
    heading?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: animationsOff() ? 'auto' : 'smooth' });
  };
  return (
    <div class="with-rail">
      <SpecIndex state={session.state} index={index} viewing={viewing} jump={jump} />
      <div class="spec" ref={scroller} onScroll={spy} onWheel={letGo} onPointerDown={letGo} onTouchStart={letGo} onKeyDown={letGo}>
        <Verdict told={told} meta={meta} what="spec" />
        <div class="spec-page">
          <SpecWords told={told} scroller={scroller}>
            <Markdown
              source={spec.text}
              resolve={(src) => {
                // A figure the spec names, kept with its version; the page asks again as that figure arrives after it, and
                // only then: never as anything else happens, which drew it again under the pointer (argofab-56).
                const name = src.split('/').pop() ?? '';
                return (spec.figures ?? []).includes(name) ? addressed(`/api/figures/${session.id}/${spec.version}/${encodeURIComponent(name)}?at=${spec.seq}-${told.figured?.[`${spec.version}/${name}`] ?? 0}`) : null;
              }}
              wrap={(src, picture) => (
                <CommentedPicture told={told} name={src.split('/').pop() ?? ''} version={spec.version}>
                  {picture}
                </CommentedPicture>
              )}
            />
          </SpecWords>
        </div>
      </div>
    </div>
  );
}

/**
 * The bar over the spec and over the prototype: which version is shown, and the person's answer to both together:
 * Approve (the spec and the prototype beside it). What should change is said in Chat, which opens beside the view.
 */
export function Verdict({
  told,
  meta,
  what,
  commenting,
  setCommenting,
  versions,
  onRun,
  earlier,
  kept,
  tries,
}: {
  told: Told;
  meta: Meta;
  what: 'spec' | 'prototype';
  commenting?: boolean;
  setCommenting?: (on: boolean) => void;
  /** The prototype's versions, the one shown and how another is chosen (argofab-26). */
  versions?: Versions;
  /** ▶ Run: the version shown as an application of its own (argofab-44). */
  onRun?: () => void;
  /** Comments made on earlier versions of the prototype, listed where the latest is shown (argofab-48). */
  earlier?: ComponentChildren;
  /** Start over, where the prototype has kept something (decision 0046). */
  kept?: ComponentChildren;
  /** You can try: what works in the prototype, as the agent tried it (argofab-81). */
  tries?: ComponentChildren;
}) {
  const session = told.session!;
  const state = session.state;
  const spec = state.spec;
  const prototype = state.prototype;
  const [error, setError] = useState('');
  const act = (path: string, body: unknown) =>
    send(path, body).then(
      () => setError(''),
      (failed: Error) => setError(failed.message),
    );
  const shown = what === 'spec' ? spec : prototype;
  // Changes asked: sent, seen by the agent, or the agent at work on them, until a new version answers (argofab-25).
  const asked = state.phase === 'changes' ? session.entries.findLast((one) => one.kind === 'changes' && one.from === 'person') : undefined;
  const [onChanges] = useAtWork(told, asked ? [{ seq: asked.seq, answered: false }] : []);
  const latest = prototype?.version ?? 0;
  const older = what === 'prototype' && versions !== undefined && versions.shown < latest;
  const bar = useRef<HTMLDivElement>(null);
  // A key asks the Verdict of the view in front: the one whose bar can be seen.
  const inFront = () => Boolean(bar.current && bar.current.offsetParent !== null);
  useEffect(() => {
    if (commenting !== undefined && inFront()) setPlacing(commenting);
  }, [commenting]);
  const approve = () => spec && act('/api/approve', { version: spec.version, prototype: prototype?.version ?? null });
  useAsked('approve', () => inFront() && state.phase === 'spec' && approve());
  useAsked('comment', () => setCommenting && inFront() && setCommenting(!commenting));
  const folder = `${meta.data}/sessions/${session.id}`;
  return (
    <>
      <div class="spec-bar" ref={bar}>
        <div class="spec-title">
          {what === 'spec' ? 'Spec' : 'Prototype'}{' '}
          {what === 'prototype' && versions && versions.all.length > 1 ? (
            // Every version the agent wrote, in moon glass's menu; an earlier one is shown as it was, read only.
            <span class="dim">
              · <VersionButton versions={versions} latest={latest} />
            </span>
          ) : (
            <span class="dim">· version {shown?.version}</span>
          )}
          <PlayButton state={state} />
          {older ? (
            <span class="tag older">
              an earlier version, not the latest{' '}
              <button class="mg-button quiet" onClick={() => versions!.choose(null)} title="Back to the latest version">
                Latest
              </button>
            </span>
          ) : (
            what === 'prototype' && <span class="tag">A prototype: not the application</span>
          )}
          {state.phase === 'changes' && (
            <span class="tag" data-agent-with={onChanges?.state ?? undefined}>
              changes asked{onChanges?.words ? ` · ${onChanges.words}` : ''}
            </span>
          )}
        </div>
        <div class="spec-actions">
          {setCommenting &&
            (state.phase === 'approved' ? (
              // Never just absent (argofab-48): there, but saying why it cannot be pressed.
              <button class="mg-button quiet comment-off" aria-disabled="true" data-tip="The spec is approved: comments now go on the plan's cards, in the Plan">
                Comment
              </button>
            ) : (
              <button class={`mg-button ${commenting ? 'primary' : 'quiet'}`} aria-pressed={commenting} onClick={() => setCommenting(!commenting)} title={older ? `Comment on a spot of version ${versions!.shown} (M)` : 'Comment on a spot (M)'}>
                {commenting ? 'Commenting: click a spot' : 'Comment'}
              </button>
            ))}
          {earlier}
          {kept}
          {tries}
          {what === 'prototype' && prototype && onRun && (
            <button class="mg-button primary run-button" onClick={onRun} title="Run it as an application of its own (R)">
              <svg class="run-icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M5 3.5v9l7.5-4.5z" />
              </svg>
              Run
            </button>
          )}
          {state.phase === 'spec' && spec && (
            <>
              <button class={`mg-button ${what === 'prototype' ? '' : 'primary'}`} onClick={() => void approve()} title={`Approve (${mac ? '⌘' : 'Ctrl'}+Enter)`}>
                {state.plan ? (prototype ? 'Approve spec, prototype and plan' : 'Approve spec and plan') : prototype ? 'Approve spec and prototype' : 'Approve'}
              </button>
            </>
          )}
        </div>
      </div>
      {state.phase === 'approved' && (
        <div class="approved" role="status">
          <strong>Approved.</strong> From here the build is made with Mythwright{state.project ? <>, in project <code class="code">{state.project}</code></> : ''}: the plan is on its board, shown in the Plan, and your agent proposes the team that builds it, in the Team. The spec
          {state.approvedPrototype ? ' and its prototype are' : ' is'} kept in <code class="code">{folder}</code>.{' '}
          {told.making && (
            <button class="mg-button quiet" onClick={() => choose('plan')}>
              Show the plan
            </button>
          )}
        </div>
      )}
      {error && <p class="error">{error}</p>}
    </>
  );
}

/** The prototype, full size, in a frame that runs its scripts and reaches nothing else: no origin, no network. */
export function Prototype({ told, meta }: { told: Told; meta: Meta }) {
  const session = told.session;
  const prototype = session?.state.prototype;
  const [commenting, setCommenting] = useState(false);
  // The version shown: the latest unless an earlier one is chosen (argofab-26); one chosen stays as later ones come.
  const [viewing, setViewing] = useState<number | null>(null);
  const [alone, setAlone] = useState(false);
  // A comment of an earlier version, chosen from the list on the latest: opened once its version is shown.
  const [openPin, setOpenPin] = useState<string | null>(null);
  const asked = useRef<(pin: PinFolded) => unknown>(() => undefined);
  usePinAsked((pin) => void asked.current(pin));
  const frame = useRef<HTMLIFrameElement>(null);
  const held = useRef<HTMLDivElement>(null);
  // The colours the person set beside a question, worn here too (decision 0040).
  usePalettes(held, false);
  const latest = prototype?.version ?? 0;
  const version = viewing !== null && viewing < latest ? viewing : latest;
  const aloneAt = useMemo(() => (alone && session && prototype ? addressed(`/prototype/${session.id}/${version}`, 'frames') : ''), [alone, version]);
  usePlace('prototype', async () => {
    const { view } = await whatIsAt(frame.current, 0.5, 0.5);
    return `the prototype, version ${version}${view ? `, its ${view} view` : ''}`;
  });
  const layoutTold = useLayoutHeard(frame, version, Boolean(prototype?.template) && session?.state.phase !== 'approved' && version === latest);
  const of = session && prototype ? `${session.id}/${version}` : '';
  const write = useMemo(() => writesTo(`/api/prototype-kept/${session?.id}`, pageKey), [session?.id]);
  const keeping = useKeeping(frame, of, write);
  // Where it is drawn from, said anew only as it is drawn anew: what an address carries of the sign-in changes as another
  // window of this browser signs in, and the page would begin again under the person's hands.
  // This frame alone is given what was made in it before (`open`, decision 0046); the others of this page begin empty.
  // Drawn again, it is the same frame sent to an address that is another (`again`), so what the page carried in its name
  // comes with it; only Start over and another version are a frame of their own (`keeping.fresh`).
  const address = useMemo(() => of && `${addressed(`/prototype/${of}`, 'frames')}&open=1${keeping.drawn ? `&again=${keeping.drawn}` : ''}`, [of, keeping.drawn]);
  const saves = useSaves(frame);
  useEffect(() => hearAlong(() => frame.current), []);
  useAsked('save-file', saves.save);
  useAsked('leave-file', saves.leave);
  const startOver = () => confirm('Start the prototype over? What you made in it is taken away.') && keeping.startOver();
  useAsked('start-over', () => keeping.kept && startOver());
  // Where no window to run it in is found: Run's own address in a new tab of a browser, so what is made there is kept all
  // the same; in the panel's own window, which opens no tab, the prototype alone filling it (argofab-26).
  const openAlone = (at: string) => {
    if (isDesktop()) setAlone(true);
    else window.open(at, '_blank', 'noopener,noreferrer');
  };
  // ▶ Run (argofab-44, decision 0043): the version shown written out as its own folder and started in moon glass's window
  // as a program of its own; what came of it said under the prototype until another version is shown.
  const [ran, setRan] = useState<{ version: number; said: string } | null>(null);
  const run = () => {
    if (!address) return;
    const shownNow = version;
    send<{ folder: string; ran?: boolean; missing?: string; address?: string }>('/api/run', { version: shownNow }).then(
      (answer) => {
        setRan({ version: shownNow, said: answer.missing ?? `Version ${shownNow} runs in a window of its own. It is saved in ${answer.folder}.` });
        if (answer.address) openAlone(answer.address);
      },
      (failed: Error) => setRan({ version: shownNow, said: failed.message }),
    );
  };
  useAsked('run', run);
  const [trying, setTrying] = useState(false);
  useAsked('tries', () => setTrying((was) => !was));
  // The frame is shown once its page has loaded, so one still coming is never seen half drawn (argofab-50); one that
  // never says so is shown all the same after a while.
  const drawing = `${address} ${keeping.drawn}`;
  const [loaded, setLoaded] = useState('');
  useEffect(() => {
    if (!address || loaded === drawing) return;
    const late = setTimeout(() => setLoaded(drawing), 3000);
    return () => clearTimeout(late);
  }, [drawing, loaded]);
  useEffect(() => {
    if (!alone) return;
    const key = (event: KeyboardEvent) => event.key === 'Escape' && setAlone(false);
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [alone]);
  if (!session || !prototype) return <div class="spec empty">No prototype yet. Your agent makes one beside the spec, for you to try before approving.</div>;
  // Each version's comments are drawn on it alone (argofab-48); those of earlier versions still open are listed on the
  // latest, a press going to the version and its thread.
  const pins = session.state.pins.filter((one) => one.target === 'prototype' && one.version === version);
  const before = version === latest ? session.state.pins.filter((one) => one.target === 'prototype' && one.version < latest && !one.resolved) : [];
  const goTo = (pin: PinFolded) => {
    setCommenting(false);
    setViewing(pin.version);
    setOpenPin(pin.id);
  };
  // A comment on another version, pressed in the conversation: that version, with its thread open.
  asked.current = (pin) => pin.target === 'prototype' && pin.version !== version && goTo(pin);
  const versions = session.entries.filter((one) => one.kind === 'prototype').map((one) => ({ version: (one as { version: number }).version, at: String((one as { at?: string }).at ?? '') }));
  return (
    <div class="prototype" ref={held}>
      <Verdict told={told} meta={meta} what="prototype" commenting={commenting} setCommenting={setCommenting} versions={{ all: versions, shown: version, choose: (one) => (setCommenting(false), setViewing(one)) }} onRun={run} earlier={before.length ? <EarlierPins pins={before} go={goTo} /> : null} kept={keeping.kept && <button type="button" class="mg-button quiet start-over" onClick={startOver} data-tip="Take away what you made in the prototype" data-tip-key="Alt+O">Start over</button>} tries={<TriesButton told={told} version={version} open={trying} toggle={() => setTrying(!trying)} />} />
      <PinsOn
        told={told}
        pins={pins}
        current={version}
        commenting={commenting}
        openPin={openPin}
        opened={() => setOpenPin(null)}
        done={() => setCommenting(false)}
        target={{ target: 'prototype' }}
        look={(x, y) => whatIsAt(frame.current, x, y)}
        lookIn={(area) => whatIsIn(frame.current, area)}
      >
        <iframe
          key={`${version}-${keeping.fresh}`}
          ref={frame}
          class={`prototype-frame ${loaded === drawing ? '' : 'is-coming'}`}
          onLoad={() => (setLoaded(drawing), keeping.loaded())}
          title={`Prototype, version ${version}`}
          src={address}
          sandbox="allow-scripts"
          referrerpolicy="no-referrer"
          data-version={version}
          data-of={version === latest ? 'prototype' : undefined}
        />
      </PinsOn>
      {alone && (
        <div class="prototype-alone" role="dialog" aria-label={`The prototype alone, version ${version}`}>
          <div class="prototype-alone-bar">
            <span>
              Prototype · version {version}
              {version < latest ? ', an earlier version' : ''}
            </span>
            <button class="mg-button" onClick={() => setAlone(false)} autoFocus title="Back (Esc)">
              Back
            </button>
          </div>
          <iframe class="prototype-alone-frame" title={`Prototype, version ${version}, alone`} src={aloneAt} sandbox="allow-scripts" referrerpolicy="no-referrer" />
        </div>
      )}
      {keeping.blank && keeping.kept && (
        <div class="prototype-blank" role="status">
          <p>Version {version} shows nothing. It may not get on with what you made in an earlier one.</p>
          <button type="button" class="mg-button primary" onClick={keeping.startOver}>
            Start over
          </button>
        </div>
      )}
      <Saves saves={saves} title={session.state.title?.text ?? 'The prototype'} />
      <TriesDrawer told={told} version={version} open={trying} close={() => setTrying(false)} frame={frame} />
      <p class="run-told" role="status" aria-live="polite" hidden={ran?.version !== version}>
        {ran?.version === version && ran.said}
      </p>
      <p class="layout-told" role="status" aria-live="polite" hidden={!layoutTold}>
        {layoutTold && `Your agent was told: ${layoutTold}.`}
      </p>
    </div>
  );
}

/** An area of a surface, in fractions of it: its top left corner, its width and its height. */
type Area = { x: number; y: number; w: number; h: number };

/** Asks the prototype's helper what lies in an area (fractions of its frame): the elements wholly or mostly inside it. */
function whatIsIn(frame: HTMLIFrameElement | null, area: Area): Promise<Spot[]> {
  const target = frame?.contentWindow;
  if (!target) return Promise.resolve([]);
  const id = Math.random().toString(36).slice(2);
  return new Promise((done) => {
    const heard = (event: MessageEvent) => {
      if (event.source !== target || event.data?.type !== 'argofab:in' || event.data.id !== id) return;
      window.removeEventListener('message', heard);
      done(Array.isArray(event.data.inside) ? event.data.inside.filter((one: unknown) => typeof one === 'object' && one !== null).slice(0, 12) : []);
    };
    window.addEventListener('message', heard);
    target.postMessage({ type: 'argofab:in', id, x: area.x, y: area.y, w: area.w, h: area.h }, '*');
    window.setTimeout(() => {
      window.removeEventListener('message', heard);
      done([]);
    }, 800);
  });
}

/** Asks the prototype's helper what is at a spot (fractions of its frame): its element and the view it shows. */
function whatIsAt(frame: HTMLIFrameElement | null, x: number, y: number): Promise<{ spot: Spot | null; view: string }> {
  const target = frame?.contentWindow;
  if (!target) return Promise.resolve({ spot: null, view: '' });
  const id = Math.random().toString(36).slice(2);
  return new Promise((done) => {
    const heard = (event: MessageEvent) => {
      if (event.source !== target || event.data?.type !== 'argofab:at' || event.data.id !== id) return;
      window.removeEventListener('message', heard);
      done({ spot: event.data.spot ?? null, view: String(event.data.view ?? '') });
    };
    window.addEventListener('message', heard);
    target.postMessage({ type: 'argofab:at', id, x, y }, '*');
    window.setTimeout(() => {
      window.removeEventListener('message', heard);
      done({ spot: null, view: '' });
    }, 800);
  });
}

/**
 * moon glass's Pins over a surface of the session's (the prototype's frame, a figure of the spec): comments posted
 * there are pinned with what is at the spot, answered in their threads by the agent, resolved by the person.
 */
export function PinsOn({
  told,
  pins,
  current,
  commenting,
  done,
  target,
  look,
  lookIn,
  openPin,
  opened,
  children,
}: {
  told: Told;
  pins: PinFolded[];
  current: number;
  commenting: boolean;
  done: () => void;
  target: { target: 'prototype' | 'figure' | 'plan'; figure?: string };
  look?: (x: number, y: number) => Promise<{ spot: Spot | null; view: string }>;
  /** What lies in an area of it, the largest first (argofab-46); none where it cannot be asked. */
  lookIn?: (area: Area) => Promise<Spot[]>;
  /** A pin to open, once it is drawn; `opened` is told it was. */
  openPin?: string | null;
  opened?: () => void;
  children: ComponentChildren;
}) {
  // Under each thread whose last word is the person's: sent, seen by the agent, or the agent at work on it (argofab-25).
  const last = pins.map((one) => one.thread.at(-1));
  const status = useAtWork(
    told,
    last.map((said) => ({ seq: said?.seq ?? 0, answered: !said || said.who !== 'person' || said.seq === undefined })),
  );
  const shown: Pin[] = pins.map((one, at) => {
    const note = [one.version < current ? `Made on version ${one.version}.` : '', status[at]?.words ?? ''].filter(Boolean).join(' ');
    return {
      id: one.id,
      number: one.number,
      x: one.x,
      y: one.y,
      ...(one.w && one.h ? { w: one.w, h: one.h } : {}),
      resolved: one.resolved,
      thread: one.thread.map((said) => ({ who: said.who, text: said.text, at: said.at })),
      ...(note ? { note } : {}),
    };
  });
  // moon glass's Pins keeps a resolved pin's thread open, hidden, with its Esc listener still taking every first Esc
  // (a menu's, the slides'): drawn again on a resolve, nothing is left open (argofab-30).
  const [resolves, setResolves] = useState(0);
  const files = usePinFiles(told.session?.id ?? '', pins, resolves);
  const kept = useKeptOpen();
  useEffect(() => {
    if (!openPin) return;
    kept.open(openPin);
    opened?.();
  }, [openPin]);
  usePinAsked((pin) => {
    if (!pins.some((one) => one.id === pin.id)) return;
    kept.open(pin.id);
  });
  const post = async (path: string, body: Record<string, unknown>, attached: File[] = []) => {
    try {
      // Its files first: where one cannot be sent nothing is, and the words and files stay in the box.
      const ids = await Promise.all(attached.map(upload));
      return await send<{ entry?: { id?: string } }>(path, ids.length ? { ...body, files: ids } : body);
    } catch (failed) {
      alert((failed as Error).message);
      return null;
    }
  };
  return (
    <Pins
      key={resolves}
      pins={shown}
      active={commenting}
      names={{ person: 'You', agent: told.agent?.name ?? 'Your agent' }}
      label="Comments pinned here"
      onCreate={async ({ x, y, w, h }, sent) => {
        const seen = look ? await look(x, y) : { spot: null, view: '' };
        // Drawn as a box (moon glass's Pins draws it, its 0.180), the comment is on that area, with what lies in it
        // (argofab-46, argofab-59).
        const area = w && h ? { x, y, w, h } : null;
        const inside = area && lookIn ? await lookIn(area) : [];
        const made = await post('/api/pin', { ...target, version: current, x, y, ...(area ? { w: area.w, h: area.h, inside } : {}), view: seen.view, spot: seen.spot, text: sent.text }, sent.files);
        if (!made) return false;
        // Its thread opens where the box was, with the words just sent in it (argofab-47); pointed at from the drawer
        // beside the view, it is in the conversation there, where the keyboard goes back.
        const listed = pointing();
        done();
        if (made.entry?.id && !listed) kept.open(made.entry.id);
        return true;
      }}
      onReply={async (id, sent) => Boolean(await post('/api/pin-reply', { pin: id, text: sent.text }, sent.files))}
      onResolve={(id, resolved) => {
        if (resolved) setResolves((was) => was + 1);
        void post('/api/pin-resolve', { pin: id, resolved });
      }}
    >
      {files}
      {kept.anchor}
      {children}
    </Pins>
  );
}

/**
 * A pin's thread kept open after Send (argofab-47): moon glass's Pins closes the box a new comment is written in, so the
 * new pin's thread is opened in its place as the pin arrives, with the keyboard in its Answer box for a second line.
 * An open thread closes on a press outside it, on the keyboard going into the prototype's frame (a press there, which
 * the panel never hears), on leaving the view, and as before on Esc and on another pin opened.
 */
function useKeptOpen(): { open: (id: string) => void; anchor: ComponentChildren } {
  const anchor = useRef<HTMLSpanElement>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const layer = () => anchor.current?.closest<HTMLElement>('.mg-pins') ?? null;
  const marker = (id: string) => layer()?.querySelector<HTMLElement>(`.mg-pin[data-pin="${CSS.escape(id)}"]`) ?? null;
  const shut = () => layer()?.querySelector<HTMLElement>('.mg-pins-layer > .mg-pin.is-open')?.click();
  useEffect(() => {
    const one = opening && marker(opening);
    if (!one) return;
    setOpening(null);
    one.scrollIntoView({ block: 'nearest' });
    if (!one.classList.contains('is-open')) one.click();
    requestAnimationFrame(() => layer()?.querySelector<HTMLTextAreaElement>('.mg-pin-dialog textarea')?.focus());
  });
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const at = event.target as Element | null;
      if (!layer()?.querySelector('.mg-pin.is-open') || at?.closest('.mg-pin-dialog, .mg-pin, .mg-viewer, .lightbox, .mg-menu-layer')) return;
      shut();
    };
    // A press in a frame moves the keyboard there, out of this window: the only word the panel has of it.
    const away = () => requestAnimationFrame(() => {
      const there = document.activeElement;
      if (there instanceof HTMLIFrameElement && layer()?.contains(there)) shut();
    });
    // Esc while a box is being dragged leaves it (argofab-46): moon glass's Pins lets the drag go, but the click the
    // press ends with would then place a spot, which is not what was asked.
    let leftDrag = false;
    const escaped = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && layer()?.querySelector('.mg-pin-area.is-drawing')) leftDrag = true;
    };
    const swallow = (event: MouseEvent) => {
      if (!leftDrag) return;
      leftDrag = false;
      if (!(event.target as Element | null)?.closest('.mg-pins-layer') || !layer()?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    // A press begun after it is a new one, whose click is its own.
    const pressed = () => void (leftDrag = false);
    window.addEventListener('keydown', escaped, true);
    document.addEventListener('click', swallow, true);
    document.addEventListener('pointerdown', pressed, true);
    const gone = listenViews(() => {
      const held = layer();
      if (held && held.offsetParent === null) shut();
    });
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('blur', away);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', escaped, true);
      document.removeEventListener('click', swallow, true);
      document.removeEventListener('pointerdown', pressed, true);
      window.removeEventListener('blur', away);
      gone();
    };
  }, []);
  return { open: setOpening, anchor: <span ref={anchor} hidden /> };
}
