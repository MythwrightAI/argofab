// The choices of a question where they are many (argofab-14): under headings, as Mythwright's `decide` takes them, held
// to the most a question may offer, and when they are drawn as a long list. Pure, and tested alone.
//
// In a channel's interview how many is Mythwright's to say (its `decide.most`), and so is how the groups are read: it
// hands both beside the message (`fromchannel.ts`). In one kept in files the panel holds them itself, to `most_choices`
// in settings.toml.

/** The choices under one heading, in their order: as Mythwright says a decide's groups. */
export interface ChoiceGroup {
  name: string;
  choices: string[];
}

/** The most choices a question offers in an interview kept in files, where settings.toml says no other: Mythwright's own. */
export const MOST_CHOICES = 100;
/** Past this many choices a question is drawn as a long list, with a box to find one (Mythwright's `decide.find_after`). */
export const LONG_PAST = 12;
/** Past this many under no heading the agent is told headings would help (Mythwright's `decide.group_after`). */
export const GROUP_PAST = 10;
const LONGEST_HEADING = 80;

/** Groups said once each and by a name: those of one name are one, and those of no name are no group. */
export function groupsNamed(said: readonly ChoiceGroup[]): ChoiceGroup[] {
  const groups: ChoiceGroup[] = [];
  for (const { name, choices } of said) {
    if (!name || !choices.length) continue;
    const there = groups.find((one) => one.name === name);
    if (there) there.choices.push(...choices);
    else groups.push({ name, choices: [...choices] });
  }
  return groups;
}

/** Choices as they are written, a `group: <heading>` among them putting those after it under that heading. */
export function groupedOf(said: readonly string[]): { options: string[]; groups: ChoiceGroup[] } {
  const options: string[] = [];
  const groups: ChoiceGroup[] = [{ name: '', choices: [] }];
  for (const one of said) {
    const heading = one.match(/^group\s*:\s*(.*)$/);
    if (heading) groups.push({ name: heading[1]!.trim(), choices: [] });
    else {
      options.push(one);
      groups.at(-1)!.choices.push(one);
    }
  }
  return { options, groups: groupsNamed(groups) };
}

/** A question's choices and their groups as they are kept, or an Error saying what is wrong with them and what to do. */
export function choicesKept(options: readonly string[], groups: unknown, most: number): { options: string[]; groups?: ChoiceGroup[] } {
  const all = options.map((one) => one.trim()).filter(Boolean);
  if (all.length > most) throw new Error(`That is ${all.length} choices; a question offers at most ${most} (most_choices in the panel's settings.toml). Ask first what would narrow them, or offer the likeliest, under headings ("group: <heading>" among --options), and let the person say the rest in their own words.`);
  if (new Set(all).size !== all.length) throw new Error('Two choices say the same thing; give each once.');
  const under = new Set<string>();
  const kept = groupsNamed(
    (Array.isArray(groups) ? groups : []).map((one: { name?: unknown; choices?: unknown }) => {
      const name = String(one?.name ?? '').trim();
      if (!name || name.length > LONGEST_HEADING) throw new Error(`A group of choices stands under a heading of one to ${LONGEST_HEADING} characters, such as "group: Colour".`);
      const choices = (Array.isArray(one.choices) ? one.choices : []).map((choice) => String(choice).trim());
      for (const choice of choices) {
        if (!all.includes(choice)) throw new Error(`"${choice}", under "${name}", is not one of the choices.`);
        if (under.has(choice)) throw new Error(`"${choice}" is in two groups; put it under one.`);
        under.add(choice);
      }
      return { name, choices };
    }),
  );
  return { options: all, ...(kept.length ? { groups: kept } : {}) };
}

interface Offered {
  options: readonly string[];
  groups?: readonly ChoiceGroup[] | null;
  show?: string | null;
  shows?: readonly (string | null)[] | null;
  services?: unknown;
}

/** A question's choices stand in one column beside its picture: few of them, and in no groups. */
export function besidePicture({ options, groups, show, shows }: Offered): void {
  if (!show && !shows?.some(Boolean)) return;
  if (options.length > LONG_PAST || groups?.length) throw new Error(`A question with a picture offers at most ${LONG_PAST} choices, in no groups, since they stand beside it in one column. Ask this one without a picture (drop it and ask anew where it has one already), or offer fewer.`);
}

/** Whether a question is drawn as a long list: in groups, or of many choices; never with a picture or a service's card. */
export function isLong({ options, groups, show, shows, services }: Offered): boolean {
  return !services && !show && !shows?.some(Boolean) && (options.length > LONG_PAST || Boolean(groups?.length));
}

/** What is chosen of a long list, in the order it offers them, with how many first: one may be folded away or far down. */
export function chosenSaid({ options }: Offered, chosen: readonly string[]): string {
  const those = options.filter((one) => chosen.includes(one));
  return those.length > 1 ? `${those.length} chosen: ${those.join(', ')}` : those.length ? `Chosen: ${those[0]}` : '';
}
