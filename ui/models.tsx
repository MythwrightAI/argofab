// The model on the agent's line (argofab-27): a quiet word button opening moon glass's menu of the models the agent says
// its program offers, the one it runs on checked. Choosing another asks the agent at its wait (the panel cannot change a
// running program's model); the line says so until the agent answers, with the model it runs on now or a word why it
// cannot. Every name is the agent's own: none is written here. Where none is named the menu says so and asks for them
// (argofab-42): of the agent, at its wait, or of Mythwright for one it started. An agent of the person's own that named
// none has them filled in as Mythwright lists them for its program (argofab-60), said so under them with Refresh.

import { useEffect, useRef } from 'preact/hooks';
import { shortModel } from '../shared/shortmodel.ts';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { MenuItem, Menus } from '../../moonglass/src/core/menu.ts';
import type { Told } from '../server/serve.ts';
import { send } from './live.ts';

export const MODELS_MENU = 'agent.models';

type Agent = NonNullable<Told['agent']>;

let menus: Menus | null = null;
let listing: Agent | null = null;
/** The button it was opened by: one in each screen with a composer. */
let from: HTMLElement | null = null;

const ask = (body: { model: string } | { list: true } | { refresh: true }) => void send('/api/model', body).catch((failed: Error) => alert(failed.message));

/** Whether the agent is neither listening nor at work: asked now, it hears it when it is back. */
let resting = false;
const askedSaid = () => ({ said: resting ? 'asked, for when it is back' : 'asked' });
/** A model by the words it is shown by: its program's, where Mythwright listed it. */
const called = (agent: Agent, model: string) => shortModel(agent.name, agent.offered?.labels[model] ?? model);

/** The menu's lines: the models named, the one in use checked; or the one in use, why there are no others, and the ask. */
function lines(agent: Agent | null): MenuItem[] {
  if (!agent) return [];
  const now: MenuItem[] = agent.model ? [{ id: 'model-now', label: called(agent, agent.model), checked: true, run: () => undefined }] : [];
  const cannot: MenuItem[] = agent.cannot ? [{ kind: 'heading', id: 'models-cannot', label: `${agent.name} said: ${agent.cannot}`, note: true }] : [];
  if (agent.models.length) {
    const using = agent.offered ? agent.offered.using : agent.model;
    return [
      ...(agent.offered && !using ? now : []),
      ...agent.models.map((one): MenuItem => ({
        id: `model-${one}`,
        label: called(agent, one),
        ...(one === agent.asked ? askedSaid() : {}),
        checked: one === using,
        run: () => ask({ model: one }),
      })),
      ...cannot,
      ...(agent.offered
        ? ([
            { kind: 'heading', id: 'models-by', label: `As ${agent.offered.by} lists them on this computer.`, note: true },
            { id: 'models-refresh', label: 'Refresh', quiet: true, ...(agent.asking ? { said: 'asking…' } : {}), run: () => ask({ refresh: true }) },
          ] as MenuItem[])
        : []),
    ];
  }
  const why = {
    agent: `${agent.name} hasn’t named the models it offers.`,
    mythwright: `Mythwright lists no other models for ${agent.name}.`,
    none: `${agent.name} is your own agent: choose its model in its own program.`,
  }[agent.lists ?? 'none'];
  // Asked while the agent is away, it is not asked into nothing: the line says when it will hear it.
  const ready = agent.lists === 'agent' && resting ? { said: 'when it is back' } : {};
  return [
    ...now,
    { kind: 'heading', id: 'models-why', label: agent.asking ? `Asking ${agent.name} which models it offers…` : why, note: true },
    ...cannot,
    ...(agent.lists ? [{ id: 'models-ask', label: agent.lists === 'agent' ? `Ask ${agent.name} which models it offers` : 'Ask Mythwright again', ...(agent.askedList ? askedSaid() : ready), run: () => ask({ list: true }) }] : []),
  ];
}

/** Registers the models' menu with the app's menus, which `Workbench` draws. */
export function wireModels(app: MoonGlass): void {
  menus = app.menus;
  app.menus.add({ id: MODELS_MENU, title: 'Models your agent offers', items: () => lines(listing) });
}

/** The model the agent runs on, always a button; nothing only where none is said and nobody can be asked. */
export function ModelButton({ agent, inactive }: { agent: Agent; inactive: boolean }) {
  // Open as the models come, the menu is drawn again with them, where it stands.
  const opened = useRef<(() => void) | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const told = JSON.stringify([agent.models, agent.offered, agent.asked, agent.asking]);
  useEffect(() => {
    if (from === button.current && menus?.open?.id === MODELS_MENU) opened.current?.();
  }, [told]);
  if (!agent.model && !agent.models.length && !agent.lists) return null;
  const open = (button: HTMLElement, byKeys: boolean) => {
    // Nothing listed yet: asked for as it opens, behind it (argofab-60).
    if (agent.lists === 'agent' && !agent.models.length) void send('/api/model', { opened: true }).catch(() => undefined);
    draw(button, byKeys);
  };
  const draw = (button: HTMLElement, byKeys: boolean) => {
    listing = agent;
    from = button;
    resting = inactive;
    const box = button.getBoundingClientRect();
    menus?.show(MODELS_MENU, { left: box.left, top: box.top, width: box.width, height: box.height }, null, byKeys);
  };
  opened.current = () => button.current && draw(button.current, false);
  return (
    <>
      <button
        ref={button}
        type="button"
        class="agent-line-model agent-line-models"
        aria-haspopup="menu"
        aria-label={`${agent.model || 'No model said'}: the models ${agent.name} offers`}
        onClick={(event) => open(event.currentTarget, event.detail === 0)}
      >
        {agent.model ? called(agent, agent.model) : 'Choose a model'} <span class="agent-line-twist" aria-hidden="true">▾</span>
      </button>
      {(agent.asked || agent.askedList) && (
        <span class="agent-line-asked" role="status">
          · {agent.asked ? called(agent, agent.asked) : 'models'} asked{inactive ? ', for when it is back' : ''}
        </span>
      )}
    </>
  );
}
