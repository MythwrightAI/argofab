// What can be tried in the prototype (argofab-81), beside it in moon glass's drawer: what the agent did in it and found
// to work, a press going there; what is only shown, with why; and the spec's must-haves that are neither. With it, the
// copy of each version no one sees, in which every control is pressed once and those nothing comes of are told to the
// agent: a page held as the prototype is, that takes no keyboard and no press.

import { giveBack, whenQuiet } from './using.ts';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Drawer } from '../../moonglass/src/preact/index.ts';
import type { Try } from '../shared/tries.ts';
import { leftOut } from '../shared/tries.ts';
import { useUnderBar } from './pointed.tsx';
import type { Told } from './live.ts';
import { send, shown as addressed } from './live.ts';

/** Asks the prototype to show one of them, pressing its way there; whether it is there. */
function goIn(frame: HTMLIFrameElement | null, at: string): Promise<boolean> {
  const target = frame?.contentWindow;
  if (!target) return Promise.resolve(false);
  const id = Math.random().toString(36).slice(2);
  return new Promise((done) => {
    const end = (there: boolean) => {
      window.removeEventListener('message', heard);
      window.clearTimeout(late);
      done(there);
    };
    const heard = (event: MessageEvent) => Boolean(target) && event.source === target && event.data?.type === 'argofab:go' && event.data.id === id && end(event.data.there === true);
    const late = window.setTimeout(() => end(false), 6_000);
    window.addEventListener('message', heard);
    target.postMessage({ type: 'argofab:go', id, at }, '*');
  });
}

/** You can try, on the prototype's bar, with how many work; nothing where the agent said none for this version. */
export function TriesButton({ told, version, open, toggle }: { told: Told; version: number; open: boolean; toggle: () => void }) {
  const tries = told.session!.state.tries?.[String(version)];
  if (!tries) return null;
  return (
    <button type="button" class="mg-button quiet tries-button" aria-expanded={open} onClick={toggle} data-tip="What works in it, and what is only shown" data-tip-key="Y">
      You can try {tries.filter((one) => one.works).length}
    </button>
  );
}

export function TriesDrawer({ told, version, open, close, frame }: { told: Told; version: number; open: boolean; close: () => void; frame: { current: HTMLIFrameElement | null } }) {
  const state = told.session!.state;
  const tries = state.tries?.[String(version)] ?? [];
  const missing = state.spec && version === state.prototype?.version && tries.length ? leftOut(state.spec.text, tries) : [];
  const [lost, setLost] = useState('');
  const { under: top } = useUnderBar(open, 'prototype', '.prototype');
  useEffect(() => setLost(''), [version, open]);
  const go = async (one: Try) => setLost(!one.at || (await goIn(frame.current, one.at)) ? '' : one.what);
  return (
    <div class="tries-over" style={{ top: `${top}px` }}>
      <Drawer open={open && tries.length > 0} onClose={close} label="what you can try" side="right" modal={false} closes="collapse" size="min(340px, calc(100vw - 24px))" class="view-drawer" header={<h2>You can try</h2>}>
        <ul class="tries-list">
          {tries
            .filter((one) => one.works)
            .map((one) => (
              <li key={one.what}>
                <button type="button" onClick={() => void go(one)}>
                  {one.what}
                  {lost === one.what && <span class="dim"> It is not on the page as it stands.</span>}
                </button>
              </li>
            ))}
        </ul>
        {tries.some((one) => !one.works) && (
          <>
            <h3 class="tries-head">Shown only</h3>
            <ul class="tries-list">
              {tries
                .filter((one) => !one.works)
                .map((one) => (
                  <li key={one.what} class="tries-shown">
                    {one.what}
                    <span class="dim"> {one.why}</span>
                  </li>
                ))}
            </ul>
          </>
        )}
        {missing.length > 0 && (
          <>
            <h3 class="tries-head">In the spec, and not here yet</h3>
            <ul class="tries-list">
              {missing.map((one) => (
                <li key={one} class="tries-shown">
                  {one}
                </li>
              ))}
            </ul>
          </>
        )}
      </Drawer>
    </div>
  );
}

/** How long after a version comes its copy is pressed, so the one on show is drawn first. */
const SETTLES_MS = 2_000;

/** The copy of the latest version no one sees, until its controls were pressed once. A page in the background draws
 *  nothing, and so says nothing of it: it is pressed as the window comes forward. It is made, and each control of it
 *  pressed, only in a quiet moment (using.ts): it stops between two as the person begins, and goes on after (argofab-112). */
export function Pressed({ told }: { told: Told }) {
  const session = told.session;
  const state = session?.state;
  const version = state?.prototype?.version ?? 0;
  const due = Boolean(session && version && told.agent && state!.phase !== 'approved' && !state!.pressed?.[String(version)]);
  const key = session ? `${session.id}/${version}` : '';
  const [pressing, setPressing] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (!due) return setPressing('');
    let off = () => {};
    const timer = window.setTimeout(() => (off = whenQuiet(() => setPressing(key))), SETTLES_MS);
    return () => {
      window.clearTimeout(timer);
      off();
    };
  }, [due, key]);
  useEffect(() => {
    if (pressing !== key || !due) return;
    let off = () => {};
    const took: string[] = [];
    const heard = (event: MessageEvent) => {
      const said = event.data as { type?: unknown; pressed?: unknown; dead?: unknown; label?: unknown } | null;
      // Taken only from the frame, and only where there is one: without it both sides would be nothing, and alike.
      const from = frame.current?.contentWindow;
      if (!from || event.source !== from) return;
      if (said?.type === 'argofab:may') {
        off();
        off = whenQuiet(() => from.postMessage({ type: 'argofab:press' }, '*'));
      }
      if (said?.type === 'argofab:took') {
        // A fault of ours, kept with what the presses found: which control took the keyboard.
        giveBack();
        took.push(String(said.label ?? ''));
      }
      if (said?.type === 'argofab:pressed') void send('/api/prototype-pressed', { version, pressed: said.pressed, dead: said.dead, took }).catch(() => undefined);
    };
    window.addEventListener('message', heard);
    return () => {
      off();
      window.removeEventListener('message', heard);
    };
  }, [pressing, key, due]);
  if (!due || pressing !== key) return null;
  return <iframe ref={frame} class="prototype-pressed" title="" aria-hidden="true" inert tabIndex={-1} src={`${addressed(`/prototype/${session!.id}/${version}`, 'frames')}&press=1`} sandbox="allow-scripts" referrerpolicy="no-referrer" />;
}
