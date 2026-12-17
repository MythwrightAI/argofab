// moon glass's editor templates, as the command line uses them: its own script (scripts/template.mjs, in the moon
// glass beside this repository, or where ARGOFAB_MOONGLASS says) lists them, finds those that fit a description and
// writes one as a self-contained HTML file, which `prototype from` then shows as the prototype. Nothing is fetched.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { env, envName, ROOT } from '../shared/brand.ts';
import { APPEARANCE_KEY, hasLight, LIGHT_THEMES } from '../../moonglass/src/core/looks.ts';

/** The moon glass whose templates are used. */
export function moonglassDir(): string {
  return env('MOONGLASS') ?? join(ROOT, '..', 'moonglass');
}

function script(): string {
  const found = join(moonglassDir(), 'scripts', 'template.mjs');
  if (!existsSync(found)) throw new Error(`There are no editor templates at ${moonglassDir()}: moon glass is to be beside this repository (or set ${envName('MOONGLASS')}). Write the prototype yourself: prototype write <file.html>.`);
  return found;
}

/** What moon glass's script said, or its sentence as an error. */
function ran(args: string[]): { out: string; warned: string } {
  // The script's esbuild is this repository's own (argofab-124), never where moon glass would look by itself.
  const modules = env('NODE_MODULES') ?? join(ROOT, 'node_modules');
  const done = spawnSync(process.execPath, [script(), ...args], { encoding: 'utf8', env: { ...process.env, MOONGLASS_NODE_MODULES: modules } });
  if (done.status !== 0) throw new Error((done.stderr || done.stdout).trim().replace(/^template: /, '') || 'The template could not be written.');
  return { out: done.stdout, warned: done.stderr.trim() };
}

/** Every template with its panels and options, or those that fit a description, the best first. */
export function listTemplates(find?: string): string {
  return ran(find ? ['--find', find] : ['--list']).out.trimEnd();
}

/** A template's look: dark, light, or following the system as the browser it is shown in asks. */
export type TemplateLook = 'dark' | 'light' | 'system';
export const TEMPLATE_LOOKS: readonly TemplateLook[] = ['dark', 'light', 'system'];

/**
 * The page started in the look (argofab-24, argofab-28). Every look moon glass ships is dark and light (its 0.159), and
 * every template wears the person's choice of the three as it loads, kept in the page's storage, following the system
 * where none is kept. A page of no origin (a question's visual, the prototype) keeps nothing, so the choice is handed
 * to it as kept: storage of its own, in memory, holding the look, before the template's script reads it. Its View menu
 * then shows that look chosen, and the person may change it there.
 */
export function withLook(html: string, look: TemplateLook): string {
  const kept = `<script>(()=>{const m=new Map([[${JSON.stringify(APPEARANCE_KEY)},${JSON.stringify(look)}]]);const s={getItem:(k)=>(m.has(k)?m.get(k):null),setItem:(k,v)=>void m.set(k,String(v)),removeItem:(k)=>void m.delete(k),clear:()=>m.clear(),key:(i)=>[...m.keys()][i]??null,get length(){return m.size}};try{Object.defineProperty(window,'localStorage',{value:s,configurable:true})}catch{}})()</script>`;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => head + kept) : kept + html;
}

/**
 * The options as said, with the panel's own `look` taken out of them (moon glass's script does not know it) and checked
 * against the theme. No look said is none handed on: the template follows the system, as every editor does unless the
 * person says otherwise. Options not written as JSON (a file's name) are passed on as they are.
 */
export function lookOf(options: string | undefined): { options: string | undefined; look: TemplateLook | null } {
  if (!options?.trim().startsWith('{')) return { options, look: null };
  let given: Record<string, unknown>;
  try {
    given = JSON.parse(options) as Record<string, unknown>;
  } catch {
    return { options, look: null };
  }
  if (!('look' in given)) return { options, look: null };
  const look = given.look as TemplateLook;
  if (!TEMPLATE_LOOKS.includes(look)) throw new Error(`"look" is one of ${TEMPLATE_LOOKS.join(', ')}, not ${JSON.stringify(given.look)}.`);
  delete given.look;
  const theme = String(given.theme ?? 'system');
  if (look !== 'dark' && !hasLight(theme)) throw new Error(`the theme "${theme}" has no light variant, so "look":"${look}" draws it dark: a light look is one of ${LIGHT_THEMES.join(', ')}.`);
  return { options: JSON.stringify(given), look };
}

/**
 * What a question's picture of a template is drawn with (argofab-35): its own options over those the prototype was
 * written with where it is the same template, and the project's title where neither says one, so every picture of the
 * interview reads as the person's own editor. Options not written as JSON are left as they are.
 */
export function pictureOf(id: string, own: string | undefined, prototype: { template?: string; options?: string } | null, title: string): { options: string | undefined; title: string | undefined } {
  const read = (text: string | undefined): Record<string, unknown> | null => {
    if (!text?.trim().startsWith('{')) return text?.trim() ? null : {};
    try {
      const said = JSON.parse(text) as unknown;
      return said && typeof said === 'object' && !Array.isArray(said) ? (said as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const mine = read(own);
  if (mine === null) return { options: own, title: undefined };
  const base = prototype?.template === id ? (read(prototype.options) ?? {}) : {};
  const merged = { ...base, ...mine };
  const named = typeof merged.title === 'string' && merged.title.trim() !== '';
  return { options: Object.keys(merged).length ? JSON.stringify(merged) : undefined, title: named || !title ? undefined : title };
}

/** One template written as HTML, with its options and a layout to start from; what it left out, said. */
export function writeTemplate(id: string, given: { options?: string; title?: string; accent?: string; layout?: unknown }): { html: string; warned: string } {
  const scratch = mkdtempSync(join(tmpdir(), 'template-'));
  try {
    const out = join(scratch, 'prototype.html');
    const args = [id, '--out', out];
    const { options, look } = lookOf(given.options);
    if (options !== undefined) args.push('--options', options);
    if (given.title !== undefined) args.push('--title', given.title);
    if (given.accent !== undefined) args.push('--accent', given.accent);
    if (given.layout !== undefined) {
      const file = join(scratch, 'layout.json');
      writeFileSync(file, typeof given.layout === 'string' ? readFileSync(given.layout, 'utf8') : JSON.stringify(given.layout));
      args.push('--layout', file);
    }
    const { warned } = ran(args);
    const html = readFileSync(out, 'utf8');
    return { html: look ? withLook(html, look) : html, warned };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
