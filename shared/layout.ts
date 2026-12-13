// A prototype's layout, as a moon glass template says it (its docs/templates.md): a dock of panels, split in rows and
// columns, each group a row of tabs. The panel hears it from the prototype's frame as the person drags, docks,
// hides and resizes panels, and the agent is told what changed in words ("moved Inspector to the left, hid Effects")
// with the layout itself, to take into the spec and keep when it makes the prototype again. Pure, and tested alone.

export interface DockGroup {
  kind: 'group';
  id: string;
  tabs: string[];
  active: string | null;
}

export interface DockSplit {
  kind: 'split';
  id: string;
  dir: 'row' | 'column';
  sizing: { ratio?: number; firstPx?: number; secondPx?: number };
  first: DockNode;
  second: DockNode;
}

export type DockNode = DockGroup | DockSplit;

/** The layout as the template gives it: `{ template, version, dock }`, the dock's root a group or a split. */
export interface Layout {
  template: string;
  version: number;
  dock: { root: DockNode; [more: string]: unknown };
}

/** The longest layout taken, as JSON: a dock of a few dozen panels is a few kilobytes. */
export const MOST_LAYOUT = 20_000;

/** A layout read from what the panel sent, held to its shape; a mistake is thrown as a sentence. */
export function readLayout(given: unknown): Layout {
  const plain = (one: unknown): one is Record<string, unknown> => typeof one === 'object' && one !== null && !Array.isArray(one);
  if (!plain(given) || !plain(given.dock)) throw new Error('A layout is { "template", "version", "dock" }, as the template says it.');
  const template = String(given.template ?? '');
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(template)) throw new Error('A layout names its template by its id, as video-editor.');
  if (JSON.stringify(given).length > MOST_LAYOUT) throw new Error(`That layout is longer than ${MOST_LAYOUT} characters as JSON.`);
  const seen = new Set<string>();
  const node = (one: unknown, depth: number): DockNode => {
    if (!plain(one) || typeof one.id !== 'string' || depth > 30) throw new Error('A part of the layout is not a group or a split with an id.');
    if (one.kind === 'group') {
      if (!Array.isArray(one.tabs) || one.tabs.some((tab) => typeof tab !== 'string')) throw new Error(`The group "${one.id}" has no list of tabs.`);
      const tabs = one.tabs as string[];
      for (const tab of tabs) {
        if (seen.has(tab)) throw new Error(`The panel "${tab}" is in the layout twice.`);
        seen.add(tab);
      }
      return { kind: 'group', id: one.id, tabs: [...tabs], active: typeof one.active === 'string' && tabs.includes(one.active) ? one.active : (tabs[0] ?? null) };
    }
    if (one.kind === 'split' && (one.dir === 'row' || one.dir === 'column')) {
      const sizing = plain(one.sizing) ? one.sizing : {};
      const number = (key: string) => (typeof sizing[key] === 'number' && Number.isFinite(sizing[key]) ? { [key]: sizing[key] as number } : {});
      return { kind: 'split', id: one.id, dir: one.dir, sizing: { ...number('ratio'), ...number('firstPx'), ...number('secondPx') }, first: node(one.first, depth + 1), second: node(one.second, depth + 1) };
    }
    throw new Error(`The part "${one.id}" is of no kind a layout has; each is a "group" or a "split".`);
  };
  return { ...(given as object), template, version: Number(given.version) || 1, dock: { ...(given.dock as object), root: node(given.dock.root, 0) } } as Layout;
}

/** Where a panel is: a box of fractions of the window, its group and that group's other panels, and whether it shows. */
interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
  group: string;
  others: string[];
  front: boolean;
}

/** The window a size in pixels is read against, where a split says one: a laptop's, near enough for words. */
const WINDOW = { w: 1440, h: 900 };

function placesOf(root: DockNode): Map<string, Place> {
  const all = new Map<string, Place>();
  const walk = (node: DockNode, x: number, y: number, w: number, h: number) => {
    if (node.kind === 'group') {
      for (const tab of node.tabs) all.set(tab, { x, y, w, h, group: node.id, others: node.tabs.filter((one) => one !== tab), front: node.active === tab });
      return;
    }
    const row = node.dir === 'row';
    const along = (row ? w * WINDOW.w : h * WINDOW.h) || 1;
    const { ratio, firstPx, secondPx } = node.sizing;
    const said = ratio ?? (firstPx !== undefined ? firstPx / along : secondPx !== undefined ? 1 - secondPx / along : 0.5);
    const part = Math.min(0.95, Math.max(0.05, said));
    if (row) {
      walk(node.first, x, y, w * part, h);
      walk(node.second, x + w * part, y, w * (1 - part), h);
    } else {
      walk(node.first, x, y, w, h * part);
      walk(node.second, x, y + h * part, w, h * (1 - part));
    }
  };
  walk(root, 0, 0, 1, 1);
  return all;
}

/** Where a box is, in words: "the left", "the top right", "the middle". */
function region(place: Place): string {
  const cx = place.x + place.w / 2;
  const cy = place.y + place.h / 2;
  const across = cx < 0.34 ? 'left' : cx > 0.66 ? 'right' : '';
  const down = cy < 0.34 ? 'top' : cy > 0.66 ? 'bottom' : '';
  return across && down ? `the ${down} ${across}` : across || down ? `the ${across || down}` : 'the middle';
}

/** A panel's id as a person reads it: `inspector` is Inspector, `media-bin` Media bin. */
export function panelName(id: string): string {
  const words = id.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The words for a list: "Media", "Media and Effects", "Media, Effects and Meters". */
function listed(names: string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/**
 * What changed from one layout to another, in a short line: what moved and where to, what was shown or hidden, what
 * was put beside what, what grew or shrank and what was brought to the front. Empty where nothing a person would
 * notice changed. `before` null is the template's own layout, unknown: the line then says where each panel is.
 */
export function layoutChange(before: Layout | null, after: Layout): string {
  const now = placesOf(after.dock.root);
  if (!before) return `laid out ${listed([...now.entries()].map(([id, place]) => `${panelName(id)} at ${region(place)}`))}`;
  const was = placesOf(before.dock.root);
  const said: string[] = [];
  const told = new Set<string>();
  // Panels now in a group with one that was there before and apart from them.
  const joinedOf = (id: string) => (now.get(id)?.others ?? []).filter((other) => was.has(other) && !was.get(id)!.others.includes(other) && !told.has(other));
  // What moved first: into a tab beside another (said so), or to another part of the window.
  for (const [id, place] of now) {
    const then = was.get(id);
    if (!then || told.has(id) || region(place) === region(then)) continue;
    const joined = joinedOf(id);
    said.push(joined.length ? `put ${panelName(id)} in a tab beside ${listed(joined.map(panelName))}` : `moved ${panelName(id)} to ${region(place)}`);
    for (const one of [id, ...joined]) told.add(one);
  }
  for (const [id, place] of now) {
    if (was.has(id)) continue;
    said.push(`showed ${panelName(id)} at ${region(place)}`);
    told.add(id);
  }
  const hidden = [...was.keys()].filter((id) => !now.has(id));
  if (hidden.length) said.push(`hid ${listed(hidden.map(panelName))}`);
  // Then what changed company where it stood: put in a tab beside another, or given a place of its own.
  for (const [id, place] of now) {
    const then = was.get(id);
    if (!then || told.has(id)) continue;
    const joined = joinedOf(id);
    if (joined.length) {
      said.push(`put ${panelName(id)} in a tab beside ${listed(joined.map(panelName))}`);
      for (const one of [id, ...joined]) told.add(one);
    } else if (then.others.some((other) => now.has(other)) && !place.others.some((other) => then.others.includes(other))) {
      said.push(`gave ${panelName(id)} a place of its own`);
      told.add(id);
    }
  }
  const grew: string[] = [];
  const shrank: string[] = [];
  const seen = new Set<string>();
  for (const [id, place] of now) {
    const then = was.get(id);
    if (!then || seen.has(place.group)) continue;
    seen.add(place.group);
    if ([id, ...place.others].some((one) => told.has(one))) continue;
    const by = (place.w * place.h) / Math.max(0.0001, then.w * then.h);
    const name = [id, ...place.others].map(panelName).join('/');
    if (by > 1.2) grew.push(name);
    else if (by < 1 / 1.2) shrank.push(name);
  }
  if (grew.length) said.push(`made ${listed(grew)} larger`);
  if (shrank.length) said.push(`made ${listed(shrank)} smaller`);
  for (const [id, place] of now) {
    const then = was.get(id);
    if (then && !told.has(id) && place.front && !then.front && place.others.length) said.push(`brought ${panelName(id)} to the front`);
  }
  return said.length > 6 ? `${said.slice(0, 6).join(', ')} and ${said.length - 6} more` : said.join(', ');
}
