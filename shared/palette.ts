// The colours the person sets on a preview (the prototype, or a visual the agent wrote) (decision 0040). How a page says
// its palette and takes a change is moon glass's (its decision 0157: `<meta name="palette" …>` naming CSS variables on
// :root, the page's side written into the page as it is served, the host's side and the bar in the panel); what is here
// is this panel's own: what the person set is an answer, an entry `palette` the agent hears at `wait` in words and as JSON,
// kept when the prototype is made again. Pure, and tested alone.

import type { PaletteDeclared } from '../../moonglass/src/core/framepalette.ts';
import { KIT_PALETTE, MOST_COLOURS, MOST_VARS, withPalette, withPaletteScript } from '../../moonglass/src/core/framepalette.ts';
const VAR = /^--[A-Za-z0-9_-]{1,60}$/;
/** A colour the person sets: hex for now, six digits or eight where it says its own transparency (alpha, later). */
const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/;

/** One colour the person set: the name and variables the page gave it, their colour and the page's own (`was`). */
export interface ColourSet extends PaletteDeclared {
  value: string;
  was: string;
}

/** What the person set on one preview: the prototype (`of` "prototype", at a version) or a visual (`visual:<name>`). */
export interface PaletteSet {
  of: string;
  version: number;
  colours: ColourSet[];
}

/** Whether a page was written from a moon glass template (its generator line, or the options it carries). */
export function fromTemplate(html: string): boolean {
  return /<meta\s+name="generator"\s+content="moon glass /.test(html) || /\bid="moonglass-template"/.test(html);
}

/**
 * A page as it is served in a frame, with moon glass's page's side of the palette in the panel's word, where it says
 * one. A page made from a template says its whole look (background, panel, raised, line, text, dim text, accent),
 * whoever wrote the file, and where its template is from before the line was written too (argofab-34); any other page
 * that says none is served as it was sent.
 */
export function servedPalette(html: string, word: string): string {
  return withPaletteScript(fromTemplate(html) ? withPalette(html, KIT_PALETTE) : html, word);
}

/**
 * A page with the person's colours written in, so a prototype made again keeps them: each variable set on :root above
 * what the page and its look say (the live colours set in the frame stand over these in turn, and Reset goes back to them).
 */
export function withColours(html: string, colours: readonly ColourSet[]): string {
  const rules = colours.flatMap((one) => one.vars.map((name) => `${name}: ${one.value} !important;`));
  if (!rules.length) return html;
  const style = `<style data-palette="kept">:root { ${rules.join(' ')} }</style>`;
  const at = html.search(/<\/head>/i);
  return at < 0 ? style + html : `${html.slice(0, at)}${style}\n${html.slice(at)}`;
}

/** What the panel sent, held to its shape; a mistake thrown as a sentence. */
export function readColours(given: unknown): ColourSet[] {
  if (!Array.isArray(given)) throw new Error('The colours are a list of { name, vars, value, was }.');
  if (given.length > MOST_COLOURS) throw new Error(`A palette has at most ${MOST_COLOURS} colours.`);
  const seen = new Set<string>();
  return given.map((one: unknown) => {
    const said = (one ?? {}) as Record<string, unknown>;
    const name = typeof said.name === 'string' ? said.name.trim() : '';
    if (!name || name.length > 40) throw new Error('Each colour has a name of up to 40 characters.');
    if (seen.has(name)) throw new Error(`The colour "${name}" is set twice.`);
    seen.add(name);
    const vars = Array.isArray(said.vars) ? said.vars.filter((each): each is string => typeof each === 'string') : [];
    if (!vars.length || vars.length > MOST_VARS || vars.some((each) => !VAR.test(each))) throw new Error(`The colour "${name}" names the CSS variables that hold it, as --accent.`);
    const value = String(said.value ?? '').toLowerCase();
    const was = String(said.was ?? '').toLowerCase();
    if (!HEX.test(value)) throw new Error(`The colour "${name}" is set in hex, as #ff6b4a.`);
    if (!HEX.test(was)) throw new Error(`The colour "${name}" says the page's own in hex, as #46e3ff.`);
    return { name, vars, value, was };
  });
}

/** Which preview a set is of, in words. */
export function ofWords(set: Pick<PaletteSet, 'of' | 'version'>): string {
  return set.of === 'prototype' ? `the prototype (version ${set.version})` : `the visual ${set.of.slice('visual:'.length)}`;
}

/**
 * What changed from the colours set before to those set now, in a short line: "accent to #ff6b4a (was #46e3ff),
 * background back to its own"; empty where nothing did.
 */
export function paletteChange(before: readonly ColourSet[], after: readonly ColourSet[]): string {
  const said: string[] = [];
  for (const one of after) {
    const then = before.find((each) => each.name === one.name);
    if (then?.value !== one.value) said.push(`${one.name} to ${one.value} (was ${one.was})`);
  }
  const back = before.filter((one) => !after.some((each) => each.name === one.name)).map((one) => one.name);
  if (back.length && !after.length) said.push('every colour back to its own');
  else if (back.length) said.push(`${back.join(', ')} back to ${back.length > 1 ? 'their' : 'its'} own`);
  return said.join(', ');
}

/** What the person set, as `wait` prints it to the agent. */
export function paletteSaid(set: PaletteSet, change: string, name: string, template: string | undefined): string {
  const json = JSON.stringify({ of: set.of, version: set.version, colours: set.colours });
  const where = ofWords(set);
  if (!set.colours.length) return `The person put the colours of ${where} back as you made them.\nAs JSON: ${json}\nLeave out of the spec any colour they set there before.`;
  const keep = set.of === 'prototype' && template ? `${name} prototype from ${template} keeps them when you make the prototype again; ` : '';
  return `The person set the colours of ${where}: ${change}.\nThe colours they set, as JSON: ${json}\nTake them into the spec's look and feel; ${keep}a page you write yourself takes them as its :root variables. Ask only if a change leaves you unsure what they want.`;
}

/** One colour of a theme the person made: its name, the variables that hold it, and its colour as it stood. */
export interface ThemeColour {
  name: string;
  vars: string[];
  value: string;
}

/**
 * A theme the person made from a preview's colours as they stood (the owner, 2026-12-14: "let them add a new theme if
 * they want"): its name, held to a choice's length, and every colour whole; a mistake thrown as a sentence.
 */
export function readTheme(name: unknown, colours: unknown): { name: string; colours: ThemeColour[] } {
  const said = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!said) throw new Error('Name the theme, as Dusk.');
  if (said.length > 40) throw new Error('Keep the theme\'s name to 40 characters.');
  if (!Array.isArray(colours) || !colours.length) throw new Error('A theme is the colours of a preview that says its palette.');
  const read = readColours(colours.map((one: unknown) => ({ ...(one as object), was: (one as { value?: unknown })?.value })));
  return { name: said, colours: read.map(({ name: colour, vars, value }) => ({ name: colour, vars, value })) };
}

/** A theme the person made, as `wait` prints it to the agent. */
export function themeSaid(theme: { name: string; of: string; version: number; colours: ThemeColour[]; question: string | null }, question: string | undefined): string {
  const json = JSON.stringify({ name: theme.name, of: theme.of, version: theme.version, colours: theme.colours });
  const choice = theme.question ? ` It is now a choice of ${theme.question}${question ? ` (${question})` : ''}, beside yours.` : '';
  return `The person made a theme of their own from the colours of ${ofWords(theme)}, "${theme.name}": ${theme.colours.map((one) => `${one.name} ${one.value}`).join(', ')}.${choice}\nThe theme, as JSON: ${json}\nTake it into the spec's look and feel as the editor's own theme, beside dark and light, named as they named it.`;
}

/** A visual page colours may be set on, by its file's name (as a question's visual is named). */
const VISUAL_PAGE = /^visual:[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.html?$/i;

/** The preview colours are set on, or a theme made from: the prototype shown now (its version), or a visual page. */
function previewOf(given: { of?: unknown; version?: unknown }, prototype: number | null, what: string): { of: string; version: number } {
  const of = String(given.of ?? '');
  if (of !== 'prototype' && !VISUAL_PAGE.test(of)) throw new Error(`${what} on the prototype or on a visual page, as visual:layout.html.`);
  if (of === 'prototype' && (prototype === null || given.version !== prototype)) throw new Error('That is of a prototype that is not the one shown now.');
  return { of, version: of === 'prototype' ? prototype! : 0 };
}

/**
 * The colours the panel sent, as an entry's: the preview, the colours set (one put back to the page's own is not set)
 * and what changed from those kept for it; a mistake, or nothing changed, thrown as a sentence.
 */
export function paletteAsked(given: { of?: unknown; version?: unknown; colours?: unknown }, prototype: number | null, kept: Readonly<Record<string, { version: number; colours: ColourSet[] }>>): PaletteSet & { change: string } {
  const { of, version } = previewOf(given, prototype, 'Colours are set');
  const colours = readColours(given.colours).filter((one) => one.value !== one.was);
  const was = kept[of];
  const change = paletteChange(was && was.version === version ? was.colours : [], colours);
  if (!change) throw new Error('The colours are as they were.');
  return { of, version, colours, change };
}

/** A theme the panel sent, as an entry's: the preview it was made from, its name and colours; refused as a sentence. */
export function themeAsked(given: { of?: unknown; version?: unknown; name?: unknown; colours?: unknown }, prototype: number | null, choices: readonly string[]): { of: string; version: number; name: string; colours: ThemeColour[] } {
  const { of, version } = previewOf(given, prototype, 'A theme is made');
  const theme = readTheme(given.name, given.colours);
  if (choices.includes(theme.name)) throw new Error(`"${theme.name}" is a choice already; name the theme otherwise.`);
  return { of, version, ...theme };
}
