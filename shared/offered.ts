// The models an agent's program offers, as Mythwright lists them for it without asking the agent anything (argofab-60):
// which of Mythwright's packages an agent is by the name it gave, and which of the models listed is the one it says it
// runs on. Plain values and pure functions; server/offered.ts asks.

import type { Entry } from './said.ts';

/** A package of Mythwright's that runs agents: its name, its title and its program. */
export interface Package {
  name: string;
  title: string;
  program: string;
}

/** A model a program offers: what its program calls it, and the words it is shown by. */
export interface Offer {
  id: string;
  label: string;
}

const words = (said: string) => said.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/**
 * The package an agent is, by the name it gave when it connected: the one whose title, name or program its own name is
 * or begins with, word for word ("Acme Code (big)" is the package titled Acme Code); the longest such, and none where
 * two fit alike.
 */
export function packageOf(agent: string, packages: readonly Package[]): Package | null {
  const own = words(agent);
  const fits = (said: string) => {
    const each = words(said);
    return each.length > 0 && each.every((word, nth) => own[nth] === word) ? each.length : 0;
  };
  const found = packages.map((one) => ({ one, fit: Math.max(fits(one.title), fits(one.name), fits(one.program.split(/[\\/]/).at(-1) ?? '')) })).filter((each) => each.fit > 0);
  const most = Math.max(0, ...found.map((each) => each.fit));
  const best = found.filter((each) => each.fit === most);
  return best.length === 1 ? best[0]!.one : null;
}

/** The models as Mythwright says them (`{ id, label }`, or words alone), each once. */
export function offersOf(said: unknown): Offer[] {
  const out = new Map<string, Offer>();
  for (const one of Array.isArray(said) ? said : []) {
    const { id, label, name } = (typeof one === 'string' ? { id: one } : (one ?? {})) as { id?: unknown; label?: unknown; name?: unknown };
    const called = String(id ?? name ?? '').trim();
    if (called && !out.has(called)) out.set(called, { id: called, label: String(label ?? '').trim() || called });
  }
  return [...out.values()];
}

/**
 * Why the agent could not switch to the model last asked of it, in its own words, with how the person does it in its
 * program: what it said once it had been asked, while it still runs on another. Null where it switched, or has not
 * answered, or nothing was asked.
 */
export function cannotSwitch(entries: readonly Entry[], runsOn: string): string | null {
  const at = entries.findLastIndex((one) => one.kind === 'model' && one.model);
  const asked = entries[at];
  if (asked?.kind !== 'model' || asked.model === runsOn) return null;
  const said = entries.slice(at + 1).flatMap((one) => (one.kind === 'say' ? [one.text] : []));
  return said.find((one) => /model|switch/i.test(one)) ?? null;
}

/**
 * The model listed that the agent says it runs on, or null: the one of that name, else the one whose words are all in
 * what it said ("Acme Swift 2" is the listed "Swift"), the longest such; none where two fit alike, never guessed.
 */
export function inUse(said: string, offers: readonly Offer[]): string | null {
  const own = words(said);
  if (!own.length) return null;
  const same = offers.find((one) => one.id === said || one.label === said);
  if (same) return same.id;
  const fits = offers
    .map((one) => ({ one, fit: Math.max(...[one.id, one.label].map((each) => { const all = words(each); return all.length && all.every((word) => own.includes(word)) ? all.length : 0; })) }))
    .filter((each) => each.fit > 0);
  const most = Math.max(0, ...fits.map((each) => each.fit));
  const best = fits.filter((each) => each.fit === most);
  return best.length === 1 ? best[0]!.one.id : null;
}
