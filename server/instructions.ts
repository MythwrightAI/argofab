// What the agent of an interview kept in files is told, the lines the person pastes to it, and the short guides Help and
// settings shows: each a Markdown page of the repository read as it is asked for, so a change to one holds at once.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brand, CLI, keepWaiting, ROOT } from '../shared/brand.ts';

/**
 * Everything the agent is told (decision 0022): AGENT-INSTRUCTIONS.md with its opening comment left out and its blanks
 * filled, its version (the first eight of its text's SHA-256) said at the top. `connect` prints it, `instructions`
 * prints it again, and the panel shows the same text.
 */
export function instructions(url: string): { version: string; text: string } {
  const body = readFileSync(join(ROOT, 'AGENT-INSTRUCTIONS.md'), 'utf8').replace(/^<!--[\s\S]*?-->\s*/, '').replaceAll('{{cli}}', CLI).replaceAll('{{url}}', url);
  const version = createHash('sha256').update(body).digest('hex').slice(0, 8);
  return { version, text: `${brand.name}'s instructions, version ${version} (${CLI} instructions prints them again).\n\n${body}` };
}

/** What the person pastes to their agent: a few lines, the rest reaching the agent through the command line. */
export function message(url: string, code: string, version: string): string {
  return [
    `Interview me through ${brand.name} about an application I want made, and do not build any of it. It runs on Mythwright, the engine for agents and devops work, which you reach through it.`,
    `If you have an MCP connection to this panel or to Mythwright, use it; otherwise go on with the commands below.`,
    `Connect with the command below (its invitation works once, within an hour); it prints your full instructions, version ${version}, and \`${CLI} instructions\` prints them again. Leave \`--models\` out where your program lists none.`,
    `printf '%s' '${code}' | ${CLI} connect --url ${url} --name "<your name>" --model "<the model you run on, as you name it>" --models "<a model your program offers, as it lists them>|<another>"`,
    keepWaiting(CLI),
  ].join('\n');
}

/** The short guides Help and settings shows: each Markdown page of docs/guides, in order, its first heading its title. */
export function guides(): { id: string; title: string; text: string }[] {
  const folder = join(ROOT, 'docs', 'guides');
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((one) => one.endsWith('.md'))
    .sort()
    .map((one) => {
      // A guide marked for the site's /docs (`<!-- public -->`, argofab-54) is shown without the mark.
      const text = readFileSync(join(folder, one), 'utf8').replace(/^<!--[\s\S]*?-->\s*/, '');
      const title = text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? one;
      return { id: one.replace(/^\d+-|\.md$/g, ''), title, text: text.replace(/^#\s+.+\n+/, '') };
    });
}
