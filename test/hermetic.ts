// A check signs in to its stand-in factory alone (MW_TOKEN, set by the check), never as whoever runs it: the runner's
// own Mythwright credential and address (an agent's slot sets MW_TOKEN_FILE and MW_URL, which `reach` prefers) are
// taken out of the environment before anything reads them. Imported first by each check that reaches a factory. It also
// says this is a check to what it starts, so no window is opened on anyone's screen (cli/window.ts).

import { envName } from '../shared/brand.ts';

export const RUNNERS_OWN = ['MW_TOKEN_FILE', 'MW_URL', 'MW_PROJECT', 'MW_SLOT'] as const;

for (const name of RUNNERS_OWN) delete process.env[name];
process.env[envName('CHECK')] = '1';
