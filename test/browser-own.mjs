// The browser check's parts that have a server of their own, called by browser.mjs at its end, each played as
// test/again.toml says (test/again.mjs): again where it fails, or twice over where it guards safety.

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
import { signInByLink } from './browser-signin.mjs';
import { bubblesGoRound } from './browser-jitter.mjs';
import { noFlash } from './browser-flash.mjs';
import { played, rules } from './again.mjs';
import { rig } from './rig.mjs';

/** The panel's own sign-in, on a server of its own, so that it may be played twice over. */
async function signedIn({ said, shots }) {
  const { url, link, unsigned, end } = await rig();
  try {
    await signInByLink({ unsigned, url, link, said, shots });
  } finally {
    await end();
  }
}

export async function onTheirOwn({ said, shots, interview }) {
  const asked = rules();
  const names = new Set();
  const play = (name, run) => (names.add(name), played(name, run, said, asked));
  await play('interview', interview);
  await play('signedIn', (heard) => signedIn({ said: heard, shots }));
  await play('bubblesGoRound', (heard) => bubblesGoRound({ said: heard }));
  await play('noFlash', (heard) => noFlash({ said: heard }));
  await play('runOneForMe', (heard) => runOneForMe({ said: heard, shots }));
  await play('servicesAsked', (heard) => servicesAsked({ said: heard, shots }));
  await play('nothingLeaves', (heard) => nothingLeaves({ said: heard }));
  await play('pressHeld', (heard) => pressHeld({ said: heard }));
  await play('prototypeKeeps', (heard) => prototypeKeeps({ said: heard, shots }));
  await play('wordsCommented', (heard) => wordsCommented({ said: heard, shots }));
  await play('kitsColours', (heard) => kitsColours({ said: heard, shots }));
  await play('chatBeside', (heard) => chatBeside({ said: heard, shots }));
  await play('longChoices', (heard) => longChoices({ said: heard, shots }));
  await play('afterApproved', (heard) => afterApproved({ said: heard, shots }));
  await play('buildStopped', (heard) => buildStopped({ said: heard, shots }));
  await play('buildWaits', (heard) => buildWaits({ said: heard, shots }));
  await play('agentAway', (heard) => agentAway({ said: heard, shots }));
  await play('teamOfTwo', (heard) => teamOfTwo({ said: heard, shots }));
  await play('designOwn', (heard) => designOwn({ said: heard, shots }));
  await play('goneServer', (heard) => goneServer({ said: heard }));
  await play('workAtTheFoot', (heard) => workAtTheFoot({ said: heard, shots }));
  await play('workNotThere', (heard) => workNotThere({ said: heard }));
  await play('waitsShown', (heard) => waitsShown(heard, join(shots, 'waiting')));
  // A guard the list names that is played nowhere guards nothing: said, never passed over.
  for (const one of asked.guards.filter((name) => !names.has(name))) said(false, `test/again.toml names the guard ${one}, which no part of the browser check is called`);
}
