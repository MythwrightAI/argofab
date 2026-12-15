// The services the person named, a card each (argofab-77): what each is for here, two to four things it could do in this
// application to tick, what they would have to give, and what would leave their machine. The agent writes them after it
// has read which the person wants; it never offers a service of its own. An answer to them is an answer to a question
// where several may be chosen: each thing is one of its choices, under its service's name. Plain values, pure functions.

export interface Service {
  name: string;
  /** What it is for in this workspace, in one line. */
  line: string;
  /** Its picture, sent as a visual (`visual:<name>`): shown as a picture and never as markup. */
  icon?: string;
  /** What it could do here, each to tick. */
  does: string[];
  /** What the person will have to give to connect it. */
  needs?: string;
  /** What would leave their machine. */
  leaves?: string;
  /** Why it cannot be connected that way, or that the agent does not know it: said, and never made up. */
  trouble?: string;
  /** The services a name could mean, asked on its card. */
  which?: string[];
}

export const MOST_SERVICES = 12;
export class ServicesRefused extends Error {}

const line = (value: unknown, most: number, what: string): string => {
  const said = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (said.length > most) throw new ServicesRefused(`${what} is ${said.length} characters long; keep it under ${most}.`);
  return said;
};

/** A name as the person typed it, begun with a capital; one with a capital or a digit in it is written its own way. */
const named = (name: string) => (/[\p{Lu}\d]/u.test(name) ? name : name.charAt(0).toUpperCase() + name.slice(1));

/** The cards held to their shape, as the agent hands them; the first thing wrong, as a sentence. */
export function servicesOf(given: unknown): Service[] {
  if (!Array.isArray(given) || !given.length) throw new ServicesRefused('The services are a list, one for each the person named: { "name", "line", "does": ["…", "…"], "needs", "leaves", "icon" }.');
  if (given.length > MOST_SERVICES) throw new ServicesRefused(`That is ${given.length} services; keep it to ${MOST_SERVICES}, those the person named.`);
  const all = given.map((one: unknown): Service => {
    const said = (one ?? {}) as Record<string, unknown>;
    const name = named(line(said.name, 60, 'A service\'s name'));
    if (!name) throw new ServicesRefused('Each service has its name, as the person said it.');
    const listed = (value: unknown, what: string) => (Array.isArray(value) ? value.map((each) => line(each, 100, `${name}'s ${what}`)).filter(Boolean) : []);
    const does = listed(said.does, 'suggestion');
    const which = listed(said.which, 'which');
    const trouble = line(said.trouble, 240, `${name}'s trouble`);
    if (!trouble && !which.length && (does.length < 2 || does.length > 4)) throw new ServicesRefused(`${name} has ${does.length} things it could do; give two to four, fitted to this application, or say its "trouble" where it cannot be connected or you do not know it, or "which" where the name could be two things.`);
    if (which.length === 1) throw new ServicesRefused(`${name} could be one thing only: say "which" with two or more.`);
    if (new Set(does).size !== does.length) throw new ServicesRefused(`${name} says the same thing twice.`);
    const icon = typeof said.icon === 'string' && /^visual:[^/]+\.(svg|png|jpe?g|webp|gif)$/i.test(said.icon) ? said.icon : undefined;
    return { name, line: line(said.line, 160, `${name}'s line`), does: trouble ? [] : does, ...(icon ? { icon } : {}), ...(line(said.needs, 160, `what ${name} needs`) ? { needs: line(said.needs, 160, '') } : {}), ...(line(said.leaves, 160, `what leaves for ${name}`) ? { leaves: line(said.leaves, 160, '') } : {}), ...(trouble ? { trouble } : {}), ...(which.length ? { which } : {}) };
  });
  const twice = all.find((one, at) => all.findIndex((other) => other.name.toLowerCase() === one.name.toLowerCase()) !== at);
  if (twice) throw new ServicesRefused(`"${twice.name}" is given twice.`);
  return all;
}

/** A thing a service could do, as the choice it is. */
export const choiceOf = (service: Pick<Service, 'name'>, does: string): string => `${service.name}: ${does}`;
/** Which of two a name means, as the choice it is. */
export const meantOf = (service: Pick<Service, 'name'>, which: string): string => `${service.name} is ${which}`;
/** Every choice of the cards, in order. */
export const choicesOfServices = (services: readonly Service[]): string[] => services.flatMap((one) => [...(one.which ?? []).map((which) => meantOf(one, which)), ...one.does.map((does) => choiceOf(one, does))]);

/** What the person did to the cards beside ticking, as the words that go with their answer. */
export function wordsOfServices(services: readonly Service[], said: Readonly<Record<string, string>>, removed: readonly string[], added: readonly string[]): string {
  return [
    ...services.filter((one) => !removed.includes(one.name) && said[one.name]?.trim()).map((one) => `${one.name}: ${said[one.name]!.trim()}`),
    ...(removed.length ? [`Leave out ${removed.join(', ')}.`] : []),
    ...(added.length ? [`Also connect ${added.join(', ')}.`] : []),
  ].join('\n');
}
