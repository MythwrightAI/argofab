// The browser check's parts that have a server of their own, called by browser.mjs at its end.

import { join } from 'node:path';
import { runOneForMe } from './browser-run.mjs';
import { wordsCommented } from './browser-comments.mjs';
import { servicesAsked } from './browser-services.mjs';
import { nothingLeaves } from './browser-leaks.mjs';
import { agentAway } from './browser-away.mjs';
import { kitsColours } from './browser-kit.mjs';
import { pressHeld } from './browser-model.mjs';
import { prototypeKeeps } from './browser-keeps.mjs';
import { chatBeside } from './browser-side.mjs';
import { longChoices } from './browser-long.mjs';
import { afterApproved } from './browser-after.mjs';
import { buildStopped } from './browser-stopped.mjs';
import { buildWaits } from './browser-gates.mjs';
import { teamOfTwo } from './browser-team.mjs';
import { waitsShown } from './waiting.mjs';
import { designOwn } from './browser-design.mjs';
import { goneServer } from './browser-gone.mjs';
import { workAtTheFoot, workNotThere } from './browser-work.mjs';

export async function onTheirOwn({ said, shots }) {
  await runOneForMe({ said, shots });
  await servicesAsked({ said, shots });
  await nothingLeaves({ said });
  await pressHeld({ said });
  await prototypeKeeps({ said, shots });
  await wordsCommented({ said, shots });
  await kitsColours({ said, shots });
  await chatBeside({ said, shots });
  await longChoices({ said, shots });
  await afterApproved({ said, shots });
  await buildStopped({ said, shots });
  await buildWaits({ said, shots });
  await agentAway({ said, shots });
  await teamOfTwo({ said, shots });
  await designOwn({ said, shots });
  await goneServer({ said });
  await workAtTheFoot({ said, shots });
  await workNotThere({ said });
  await waitsShown(said, join(shots, 'waiting'));
}
