// The brief a building agent starts from, as data: the session's folder's `brief.toml`. What the person asked for,
// the objectives, the extensions chosen, and a card for each extension that points the building agent at moon glass's
// extension guide. Nothing here knows any service: an extension is its name, what it does and what the person
// supplies, and every card says the same thing of a different one.

import type { Folded } from '../shared/session.ts';
import { quote } from './stepsfile.ts';

/** Where the building agent reads how an extension is added to an editor built on moon glass. */
export const EXTENSION_GUIDE = 'moonglass/docs/extensions.md';

export function writeBrief(id: string, state: Folded): string {
  const lines = [
    "# What the interview came to, for the agent that builds the editor. Written from the session's transcript.",
    '',
    '[session]',
    `id = ${quote(id)}`,
    `asked = ${quote(state.brief ?? '')}`,
    `spec = ${state.spec?.version ?? 0}`,
    `prototype = ${state.prototype?.version ?? 0}`,
    `approved = ${state.approved !== null}`,
    '',
  ];
  state.steps.forEach((one, at) => lines.push('[[objective]]', `order = ${at + 1}`, `id = ${quote(one.id)}`, `name = ${quote(one.name)}`, `learn = ${quote(one.learn)}`, ''));
  for (const one of state.extensions)
    lines.push('[[extension]]', `name = ${quote(one.name)}`, `does = ${quote(one.does)}`, `supply = ${quote(one.supply)}`, '# Off until the person connects it with what they supply; never in the repository.', 'connected = false', '');
  for (const one of state.extensions)
    lines.push(
      '[[card]]',
      `title = ${quote(`Add the ${one.name} extension`)}`,
      `body = ${quote(`${one.does ? `In the app: ${one.does}. ` : ''}Add it as an extension, following ${EXTENSION_GUIDE}: off until the person connects it${one.supply ? ` with ${one.supply}` : ''}, which they supply and which is never kept in the repository.`)}`,
      `guide = ${quote(EXTENSION_GUIDE)}`,
      '',
    );
  return lines.join('\n');
}
