// Connectors and extensions, the last of Help and settings (argofab-62): what this panel is connected to, each with its
// state and the one thing to do where it is not; then what may be added to the panel, drawn by moon glass's own view of
// its extensions (each off until it is turned on, nothing reaching a network before), and what was chosen for the editor
// in this interview, which is the editor's and not the panel's. Only what is so is listed: the Mythwright inside the
// panel is nothing to connect, and no credential, nor any part of one, is ever shown.

import { useEffect, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import { ExtensionsView, mac } from '../../moonglass/src/preact/index.ts';
import type { ConnectedTold } from '../server/serve.ts';
import { get, useTold } from './live.ts';

/** One thing the panel may be connected to: its name, its state in a few words, and what to do or know. */
function Row({ id, name, state, on, children }: { id: string; name: string; state: string; on: boolean; children?: preact.ComponentChildren }) {
  return (
    <li class={`connector ${on ? 'is-on' : ''}`} data-connector={id} tabIndex={0} aria-label={`${name}: ${state}`}>
      <span class="connector-name">{name}</span>
      <span class="connector-state">{state}</span>
      {children && <div class="connector-more">{children}</div>}
    </li>
  );
}

function Agent() {
  const told = useTold();
  const agent = told?.agent;
  if (!agent)
    return (
      <Row id="agent" name="Your agent" state="not connected" on={false}>
        Connect it over the field: Connect agent ({mac ? '⌥⇧C' : 'Alt+Shift+C'}).
      </Row>
    );
  const state = told.working ? 'connected, working' : told.listening ? 'connected, listening' : 'connected, inactive';
  const named = agent.models.map((one) => agent.offered?.labels[one] ?? one);
  return (
    <Row id="agent" name={agent.name} state={state} on>
      {agent.model ? `Runs on ${agent.model}.` : 'It has not said which model it runs on.'}
      {named.length > 0 && ` ${agent.offered ? `${agent.offered.by} lists` : 'It offers'} ${named.join(', ')}.`}
    </Row>
  );
}

/** A Mythwright the person runs, in place of the one inside: optional, and said so. */
function Theirs() {
  const told = useTold();
  const [theirs, setTheirs] = useState<ConnectedTold | null | undefined>(undefined);
  useEffect(() => {
    get<{ mythwright: ConnectedTold | null }>('/api/connectors').then((answer) => setTheirs(answer.mythwright), () => setTheirs(null));
  }, [Boolean(told?.engine)]);
  if (theirs === undefined) return null;
  if (!theirs)
    return (
      <Row id="mythwright" name="A Mythwright of your own" state="not connected, optional" on={false}>
        Builds run in the one inside this app, which needs nothing from you. To build in one you run already, write its address as <code>factory_url</code> in the data folder's <code>settings.toml</code>.
      </Row>
    );
  const state = !theirs.reached ? 'does not answer' : theirs.granted ? 'connected' : 'answers, no key granted';
  return (
    <Row id="mythwright" name="A Mythwright of your own" state={state} on={theirs.reached && theirs.granted}>
      <code>{theirs.address}</code>
      {!theirs.reached && ' Start it, or take factory_url out of settings.toml to build with the one inside this app.'}
      {theirs.reached && !theirs.granted && (
        <>
          {' '}
          Give this panel a key to it once, in a terminal: <code>{theirs.grant}</code>
        </>
      )}
    </Row>
  );
}

export function Connectors({ app }: { app: MoonGlass }) {
  const told = useTold();
  const [, again] = useState(0);
  useEffect(() => app.extensions.available.listen(() => again((n) => n + 1)), [app]);
  const chosen = told?.session?.state.extensions ?? [];
  return (
    <div class="help-settings connectors">
      <section class="help-field" aria-label="Connectors">
        <span>Connectors</span>
        <ul class="connector-list">
          <Agent />
          <Theirs />
        </ul>
      </section>
      <section class="help-field" aria-label="Extensions of this panel">
        <span>Extensions of this panel</span>
        {app.extensions.available.list().length ? <ExtensionsView app={app} /> : <small class="dim connectors-none">None yet. One made for this panel is listed here, off until you turn it on.</small>}
      </section>
      <section class="help-field" aria-label="Extensions of your editor">
        <span>Extensions of your editor</span>
        {chosen.length ? (
          <>
            <small class="dim">Chosen in this interview for the editor being made, not for this panel.</small>
            <ul class="connector-list">
              {chosen.map((one) => (
                <li key={one.name} class="connector" data-extension={one.name} tabIndex={0} aria-label={one.name}>
                  <span class="connector-name">{one.name}</span>
                  <span class="connector-state">your editor's</span>
                  <div class="connector-more">
                    {one.does}
                    {one.supply && <> You supply: {one.supply}</>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <small class="dim connectors-none">None chosen yet. Your agent asks which your editor should have near the end of the interview.</small>
        )}
      </section>
    </div>
  );
}
