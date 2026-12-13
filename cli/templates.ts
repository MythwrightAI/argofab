// moon glass's editor templates, as the command line uses them: its own script (scripts/template.mjs, in the moon
// glass beside this repository, or where ARGOFAB_MOONGLASS says) lists them, finds those that fit a description and
// writes one as a self-contained HTML file, which `prototype from` then shows as the prototype. Nothing is fetched.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { env, envName, ROOT } from '../shared/brand.ts';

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
  const modules = env('NODE_MODULES');
  const done = spawnSync(process.execPath, [script(), ...args], { encoding: 'utf8', env: { ...process.env, ...(modules ? { MOONGLASS_NODE_MODULES: modules } : {}) } });
  if (done.status !== 0) throw new Error((done.stderr || done.stdout).trim().replace(/^template: /, '') || 'The template could not be written.');
  return { out: done.stdout, warned: done.stderr.trim() };
}

/** Every template with its panels and options, or those that fit a description, the best first. */
export function listTemplates(find?: string): string {
  return ran(find ? ['--find', find] : ['--list']).out.trimEnd();
}

/** One template written as HTML, with its options and a layout to start from; what it left out, said. */
export function writeTemplate(id: string, given: { options?: string; title?: string; accent?: string; layout?: unknown }): { html: string; warned: string } {
  const scratch = mkdtempSync(join(tmpdir(), 'template-'));
  try {
    const out = join(scratch, 'prototype.html');
    const args = [id, '--out', out];
    if (given.options !== undefined) args.push('--options', given.options);
    if (given.title !== undefined) args.push('--title', given.title);
    if (given.accent !== undefined) args.push('--accent', given.accent);
    if (given.layout !== undefined) {
      const file = join(scratch, 'layout.json');
      writeFileSync(file, typeof given.layout === 'string' ? readFileSync(given.layout, 'utf8') : JSON.stringify(given.layout));
      args.push('--layout', file);
    }
    const { warned } = ran(args);
    return { html: readFileSync(out, 'utf8'), warned };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
