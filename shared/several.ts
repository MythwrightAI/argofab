// Taking more than one choice of a question (argofab-75): where a choice stands alone ("Keep both as they are"), taking
// it lets the others go and taking another lets it go; and what `ask` says where choices of a question of one answer
// look as if they could be wanted together. Plain values and pure functions.

/** What is chosen once `option` is pressed: `several` where more than one may be taken. */
export function pressed(was: readonly string[], option: string, several: boolean, alone: readonly string[] = []): string[] {
  if (was.includes(option)) return was.filter((one) => one !== option);
  if (!several || alone.includes(option)) return [option];
  return [...was.filter((one) => !alone.includes(one)), option];
}

/** Why these may not be taken together, as a sentence; null where they may. */
export function apart(chosen: readonly string[], alone: readonly string[] = []): string | null {
  const one = chosen.length > 1 ? chosen.find((each) => alone.includes(each)) : undefined;
  return one === undefined ? null : `"${one}" stands alone: it is taken without the other choices.`;
}

const SMALL = new Set(['a', 'an', 'the', 'my', 'in', 'on', 'to', 'for', 'no', 'it', 'one']);

/** The word two or more choices begin with ("Change the light look", "Change the dark look"); null where none do. */
export function alike(options: readonly string[]): string | null {
  const first = options.map((one) => one.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') ?? '');
  return options[first.findIndex((one, at) => one && !SMALL.has(one) && options[at]!.trim().includes(' ') && first.indexOf(one) !== first.lastIndexOf(one))]?.trim().split(/\s+/)[0] ?? null;
}
