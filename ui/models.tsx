// The model on the agent's line (argofab-27): a quiet word button opening moon glass's menu of the models the agent says
// its program offers, the one it runs on checked. Choosing another asks the agent at its wait (the panel cannot change a
// running program's model); the line says so until the agent answers, with the model it runs on now or a word why it
// cannot. Every name is the agent's own: none is written here. Where none is named the menu says so and asks for them
// (argofab-42): of the agent, at its wait, or of Mythwright for one it started.

import { shortModel } from '../shared/shortmodel.ts';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { MenuItem, Menus } from '../../moonglass/src/core/menu.ts';
import type { Told } from '../server/serve.ts';
import { send } from './live.ts';

export const MODELS_MENU = 'agent.models';

type Agent = NonNullable<Told['agent']>;

let menus: Menus | null = null;
let listing: Agent | null = null;

const ask = (body: { model: string } | { list: true }) => void send('/api/model', body).catch((failed: Error) => alert(failed.message));

/** The menu's lines: the models named, the one in use checked; or the one in use, why there are no others, and the ask. */
function lines(agent: Agent | null): MenuItem[] {
  if (!agent) return [];
  if (agent.models.length) {
    return agent.models.map((one) => ({
      id: `model-${one}`,
      label: shortModel(agent.name, one),
      ...(one === agent.asked ? { said: 'asked' } : {}),
      checked: one === agent.model,
      run: () => ask({ model: one }),
    }));
  }
  const why = {
    agent: `${agent.name} hasn’t named the models it offers.`,
    mythwright: `Mythwright lists no other models for ${agent.name}.`,
    none: `${agent.name} is your own agent: choose its model in its own program.`,
  }[agent.lists ?? 'none'];
  return [
    ...(agent.model ? [{ id: 'model-now', label: shortModel(agent.name, agent.model), checked: true, run: () => undefined }] : []),
    { kind: 'heading', id: 'models-why', label: why, note: true },
    ...(agent.lists ? [{ id: 'models-ask', label: agent.lists === 'agent' ? `Ask ${agent.name} which models it offers` : 'Ask Mythwright again', ...(agent.askedList ? { said: 'asked' } : {}), run: () => ask({ list: true }) }] : []),
  ];
}

/** Registers the models' menu with the app's menus, which `Workbench` draws. */
export function wireModels(app: MoonGlass): void {
  menus = app.menus;
  app.menus.add({ id: MODELS_MENU, title: 'Models your agent offers', items: () => lines(listing) });
}

/** The model the agent runs on, always a button; nothing only where none is said and nobody can be asked. */
export function ModelButton({ agent }: { agent: Agent }) {
  if (!agent.model && !agent.models.length && !agent.lists) return null;
  const open = (button: HTMLElement, byKeys: boolean) => {
    listing = agent;
    const box = button.getBoundingClientRect();
    menus?.show(MODELS_MENU, { left: box.left, top: box.top, width: box.width, height: box.height }, null, byKeys);
  };
  return (
    <>
      <button
        type="button"
        class="agent-line-model agent-line-models"
        aria-haspopup="menu"
        aria-label={`${agent.model || 'No model said'}: the models ${agent.name} offers`}
        onClick={(event) => open(event.currentTarget, event.detail === 0)}
      >
        {agent.model ? shortModel(agent.name, agent.model) : 'Choose a model'} <span class="agent-line-twist" aria-hidden="true">▾</span>
      </button>
      {(agent.asked || agent.askedList) && (
        <span class="agent-line-asked" role="status">
          · {agent.asked ?? 'models'} asked
        </span>
      )}
    </>
  );
}
