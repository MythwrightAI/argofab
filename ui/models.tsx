// The model on the agent's line (argofab-27): where the agent says the models its program offers, a quiet word button
// opening moon glass's menu of them, the one it runs on checked. Choosing another asks the agent at its wait (the
// panel cannot change a running program's model); the line says so until the agent answers, with the model it runs
// on now or a word why it cannot. Every name is the agent's own: none is written here.

import { shortModel } from '../shared/shortmodel.ts';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Menus } from '../../moonglass/src/core/menu.ts';
import { send } from './live.ts';

export const MODELS_MENU = 'agent.models';

interface Offered {
  model: string;
  models: string[];
  asked: string | null;
}

let menus: Menus | null = null;
let listing: (Offered & { name: string }) | null = null;

/** Registers the models' menu with the app's menus, which `Workbench` draws. */
export function wireModels(app: MoonGlass): void {
  menus = app.menus;
  app.menus.add({
    id: MODELS_MENU,
    title: 'Models your agent offers',
    items: () =>
      (listing?.models ?? []).map((one) => ({
        id: `model-${one}`,
        label: listing ? shortModel(listing.name, one) : one,
        ...(one === listing?.asked ? { said: 'asked' } : {}),
        checked: one === listing?.model,
        run: () => void send('/api/model', { model: one }).catch((failed: Error) => alert(failed.message)),
      })),
  });
}

/** The model the agent runs on, as a button where it offers others; plain words where it offers none. */
export function ModelButton({ agent }: { agent: Offered & { name: string } }) {
  if (!agent.models.length) return agent.model ? <span class="agent-line-model" aria-label={agent.model}>{shortModel(agent.name, agent.model)}</span> : null;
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
        aria-label={`${agent.model || 'No model said'}: choose another model ${agent.name} offers`}
        data-tip={`The models ${agent.name} offers`}
        onClick={(event) => open(event.currentTarget, event.detail === 0)}
      >
        {agent.model ? shortModel(agent.name, agent.model) : 'Choose a model'} <span class="agent-line-twist" aria-hidden="true">▾</span>
      </button>
      {agent.asked && (
        <span class="agent-line-asked" role="status">
          · {agent.asked} asked
        </span>
      )}
    </>
  );
}
