// The services the person named, a card each (argofab-77; shared/services.ts): what it is for here, what it could do to
// tick, what they would have to give and what would leave their machine, room for more words, and Remove. Add another
// names one more, which the agent then asks about; Done sends it all as the question's answer. The icon is the agent's
// file drawn as a picture, so nothing in it runs and nothing is fetched; without one, the first letter in a square.

import { useState } from 'preact/hooks';
import type { Service } from '../shared/services.ts';
import { choiceOf, meantOf, wordsOfServices } from '../shared/services.ts';
import type { Answering } from './interview.tsx';
import { shown as addressed, useTold } from './live.ts';

function Icon({ service }: { service: Service }) {
  const session = useTold()?.session?.id;
  const [failed, setFailed] = useState(false);
  return (
    <span class="service-icon" aria-hidden="true">
      {service.icon && session && !failed ? <img alt="" src={addressed(`/visual/${session}/${encodeURIComponent(service.icon.slice('visual:'.length))}`, 'frames')} onError={() => setFailed(true)} /> : service.name.charAt(0).toUpperCase()}
    </span>
  );
}

export function ServiceCards({ a, services }: { a: Answering; services: readonly Service[] }) {
  const [words, setWords] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const [name, setName] = useState('');
  a.extra.current = () => wordsOfServices(services, words, removed, added);
  const add = () => {
    const said = name.replace(/\s+/g, ' ').trim();
    if (said && ![...added, ...services.map((one) => one.name)].some((one) => one.toLowerCase() === said.toLowerCase())) setAdded([...added, said]);
    setName('');
  };
  const remove = (service: Service) => {
    setRemoved([...removed, service.name]);
    // What was ticked on it goes with it.
    for (const one of a.chosen.filter((each) => each.startsWith(`${service.name}: `) || each.startsWith(`${service.name} is `))) a.choose(one);
  };
  // One of `among` at most, where they are given: a name means one service.
  const tick = (choice: string, text: string, among: readonly string[] = []) => (
    <button key={choice} type="button" class="option" role={among.length ? 'radio' : 'checkbox'} aria-checked={a.chosen.includes(choice)} disabled={a.sending} onClick={() => [...among.filter((one) => one !== choice && a.chosen.includes(one)), choice].forEach((one) => a.choose(one))}>
      <span class="option-key" aria-hidden="true">
        {a.chosen.includes(choice) ? '✓' : ''}
      </span>
      <span class="option-text">{text}</span>
    </button>
  );
  return (
    <div class="services">
      {services.map((service) =>
        removed.includes(service.name) ? (
          <section key={service.name} class="service is-removed" aria-label={service.name}>
            <span>{service.name} is left out.</span>
            <button type="button" class="mg-button quiet" onClick={() => setRemoved(removed.filter((one) => one !== service.name))}>
              Put it back
            </button>
          </section>
        ) : (
          <section key={service.name} class="service" aria-label={service.name}>
            <header>
              <Icon service={service} />
              <h2>{service.name}</h2>
              <button type="button" class="mg-button quiet" onClick={() => remove(service)} aria-label={`Remove ${service.name}`}>
                Remove
              </button>
            </header>
            {service.line && <p class="service-line">{service.line}</p>}
            {service.trouble && <p class="service-trouble">{service.trouble}</p>}
            {service.which && (
              <div class="options cols-1" role="radiogroup" aria-label={`Which ${service.name}?`}>
                {service.which.map((one, _, all) => tick(meantOf(service, one), one, all.map((each) => meantOf(service, each))))}
              </div>
            )}
            {service.does.length > 0 && (
              <div class="options cols-1" role="group" aria-label={`What ${service.name} should do`}>
                {service.does.map((one) => tick(choiceOf(service, one), one))}
              </div>
            )}
            {(service.needs || service.leaves) && (
              <p class="service-gives">
                {service.needs && <>You give: {service.needs}. </>}
                {service.leaves && <>Leaves your machine: {service.leaves}.</>}
              </p>
            )}
            <input class="field" type="text" aria-label={`Something else for ${service.name}`} placeholder="Something else" value={words[service.name] ?? ''} onInput={(event) => setWords({ ...words, [service.name]: (event.target as HTMLInputElement).value })} />
          </section>
        ),
      )}
      {added.map((one) => (
        <section key={one} class="service is-removed" aria-label={one}>
          <span>{one}: a card for it comes once you are done here.</span>
          <button type="button" class="mg-button quiet" onClick={() => setAdded(added.filter((each) => each !== one))}>
            Remove
          </button>
        </section>
      ))}
      <div class="services-foot">
        <input
          class="field"
          type="text"
          aria-label="Add another service"
          placeholder="Add another"
          value={name}
          onInput={(event) => setName((event.target as HTMLInputElement).value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || !name.trim()) return;
            event.preventDefault();
            event.stopPropagation();
            add();
          }}
        />
        <button type="button" class="mg-button" disabled={!name.trim()} onClick={add}>
          Add
        </button>
        <button type="button" class="mg-button primary" disabled={a.sending} onClick={() => a.submit()} data-tip="Send these" data-tip-key={'Ctrl+Enter'}>
          Done
        </button>
      </div>
    </div>
  );
}
