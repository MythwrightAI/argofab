// What the person attaches: mockups, references, documents. Each file is kept in its session's `files/` folder, as
// `<id>-<name>`, with `<id>.json` beside it saying what it is; it is recorded in the transcript with the answer (or
// message, or first words) it came with. The agent reads them from disk, since it runs as the person.
//
// How large a file may be is a setting: `max_file_mb` in `<data>/settings.toml` (20 to start). The same file says
// which Mythwright factory the spec is built in (`factory_url`), and how long what the person sent may sit unread
// before the panel offers a nudge for their agent (`nudge_after`, 45 seconds to start), how long the agent may
// work unheard before it reads as inactive (`working_for`, 10 minutes to start), and where an interview is held
// (`interview`: `files`, the default, or `channel`, decision 0030), and whether background work is turned down while the
// panel is in use (`background`: `quiet`, the default, or `on`, argofab-69).

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import type { Attached } from '../shared/session.ts';
import { EXAMPLES } from '../shared/examples.ts';
import type { BlocksRange } from '../shared/blocks.ts';
import { MOST_CHOICES } from '../shared/choices.ts';
import { BLOCKS_USUAL, readBlocks } from '../shared/blocks.ts';
import type { WorkKept } from '../shared/work.ts';
import { writeWhole } from './files.ts';

export interface Settings {
  maxFileMb: number;
  /** The Mythwright factory the approved spec is built in, where `mw` would not find it by itself; empty: as mw finds it. */
  factoryUrl: string;
  /** How long what the person sent may sit unread before the panel offers a nudge to paste to the agent. */
  nudgeAfterMs: number;
  /** How long the agent may work without a word before the panel calls it inactive (argofab-39). */
  workingForMs: number;
  /** The front screen's line, and the examples its field types out in turn. */
  frontLine: string;
  frontExamples: string[];
  /** Where an interview is held (decision 0030): `files`, the session's own files with no factory needed; `channel`,
   *  a Mythwright project's channel from the first message. A session keeps where it began. */
  interview: 'files' | 'channel';
  /** How many building blocks the plan's top should have (`plan_blocks`, decision 0049): the agent is told where its
   *  plan has another number, and a plan with none is shown one for each workstream past the most. Null: off. */
  planBlocks: BlocksRange | null;
  /** The most choices a question offers in an interview kept in files (`most_choices`, argofab-14); in a channel's it is
   *  Mythwright's own setting. */
  mostChoices: number;
  /** Whether background work is turned down while the panel is in use (argofab-69). Paused is never here: it is Mythwright's. */
  background: WorkKept;
}

export const FRONT_LINE = 'Describe your next workspace';
export const FRONT_EXAMPLES = EXAMPLES.map((one) => one.text);

const NUDGE_AFTER_MS = 45_000;
const WORKING_FOR_MS = 10 * 60_000;

/** A duration as the settings write it ("45s", "1m", "500ms"), in milliseconds; null where it is not one. */
export function durationMs(said: string): number | null {
  const found = said.trim().match(/^(\d+(?:\.\d+)?)\s*(ms|s|m)$/);
  if (!found) return null;
  return Math.round(Number(found[1]) * { ms: 1, s: 1000, m: 60_000 }[found[2] as 'ms' | 's' | 'm']);
}

/** The data folder's settings, written with their defaults the first time they are read. */
export function settings(data: string): Settings {
  const file = join(data, 'settings.toml');
  if (!existsSync(file)) {
    writeWhole(file, `# What the panel's server holds to. Read each time it is needed, so a change holds at once.\n\n# How large one attached file may be, in megabytes.\nmax_file_mb = 20\n\n# A Mythwright of your own to build in, as http://127.0.0.1:7700, in place of the one inside this app; grant it\n# a key first (grant --factory <its address>). Empty: the one inside.\nfactory_url = ""\n\n# How long what you sent may sit unread by your agent before the panel offers a nudge to paste to it.\nnudge_after = "45s"\n\n# How long your agent may work on what you sent, saying nothing, before the panel calls it inactive. The nudge\n# waits for that too.\nworking_for = "10m"\n\n# The front screen's line, and the examples its field types out in turn (one a line in the list).\nfront_line = "${FRONT_LINE}"\nfront_examples = [\n${FRONT_EXAMPLES.map((one) => `  "${one}",`).join('\n')}\n]\n\n# Where an interview is held: "files", in its own files here, needing no Mythwright; "channel", in a Mythwright\n# project's channel from its first message (at factory_url above). A session keeps where it began.\ninterview = "files"\n\n# How many building blocks the plan's top should have, the big parts of the editor each with its own parts: the least\n# and the most, or "off". Your agent is told where its plan has another number, and keeps it if it has a reason.\nplan_blocks = "${BLOCKS_USUAL}"\n\n# The most choices your agent may offer in one question, 2 to 1000. (In a channel, Mythwright's own setting holds.)\nmost_choices = ${MOST_CHOICES}\n\n# What your agents do in the background: "quiet", turned down while you are using this; "on", never turned down.\nbackground = "quiet"\n`);
    return { maxFileMb: 20, factoryUrl: '', nudgeAfterMs: NUDGE_AFTER_MS, workingForMs: WORKING_FOR_MS, frontLine: FRONT_LINE, frontExamples: FRONT_EXAMPLES, interview: 'files', planBlocks: readBlocks(BLOCKS_USUAL), mostChoices: MOST_CHOICES, background: 'quiet' };
  }
  const text = readFileSync(file, 'utf8');
  const found = text.match(/^\s*max_file_mb\s*=\s*(\d+(?:\.\d+)?)/m);
  const factory = text.match(/^\s*factory_url\s*=\s*"([^"]*)"/m);
  const nudge = text.match(/^\s*nudge_after\s*=\s*"([^"]*)"/m);
  const working = text.match(/^\s*working_for\s*=\s*"([^"]*)"/m);
  const line = text.match(/^\s*front_line\s*=\s*"([^"]*)"/m)?.[1]?.trim();
  // A list of strings, one a line (as written by default), or one string with | between them.
  const listed = text.match(/^\s*front_examples\s*=\s*\[([\s\S]*?)\]/m)?.[1];
  const examples = (listed !== undefined ? [...listed.matchAll(/"([^"]*)"/g)].map((one) => one[1]!) : text.match(/^\s*front_examples\s*=\s*"([^"]*)"/m)?.[1]?.split('|'))?.map((one) => one.trim()).filter(Boolean);
  const interview = text.match(/^\s*interview\s*=\s*"([^"]*)"/m)?.[1]?.trim() === 'channel' ? 'channel' : 'files';
  const background = text.match(/^\s*background\s*=\s*"([^"]*)"/m)?.[1]?.trim() === 'on' ? 'on' : 'quiet';
  const choices = Number(text.match(/^\s*most_choices\s*=\s*(\d+)\s*$/m)?.[1]);
  let planBlocks: BlocksRange | null;
  try {
    planBlocks = readBlocks(text.match(/^\s*plan_blocks\s*=\s*"([^"]*)"/m)?.[1] ?? BLOCKS_USUAL);
  } catch {
    planBlocks = readBlocks(BLOCKS_USUAL);
  }
  return { maxFileMb: found ? Number(found[1]) : 20, factoryUrl: factory?.[1]?.trim() ?? '', nudgeAfterMs: (nudge && durationMs(nudge[1]!)) ?? NUDGE_AFTER_MS, workingForMs: (working && durationMs(working[1]!)) ?? WORKING_FOR_MS, frontLine: line || FRONT_LINE, frontExamples: examples?.length ? examples : FRONT_EXAMPLES, interview, planBlocks, mostChoices: choices >= 2 && choices <= 1000 ? choices : MOST_CHOICES, background };
}

/** The durations Help and settings sets, each with its bounds and what it is, as a refusal says it. */
const DURATIONS = {
  nudge_after: { least: 1000, most: 3_600_000, refused: 'is not a wait the nudge can have: say it as 45s, 2m or 90s, between a second and an hour' },
  working_for: { least: 10_000, most: 7_200_000, refused: 'is not how long an agent may work unheard: say it as 90s, 10m or 30m, between ten seconds and two hours' },
};

/** A line of `<data>/settings.toml` written in place (or added), the rest of the file as it was. */
function setLine(data: string, key: string, said: string): void {
  settings(data);
  const file = join(data, 'settings.toml');
  const text = readFileSync(file, 'utf8');
  const line = `${key} = "${said}"`;
  const there = new RegExp(`^\\s*${key}\\s*=.*$`, 'm');
  writeWhole(file, there.test(text) ? text.replace(there, line) : `${text.replace(/\n*$/, '\n')}\n${line}\n`);
}

/** Whether background work is turned down while the panel is in use, as the person chose it. */
export const setBackground = (data: string, choice: WorkKept): void => setLine(data, 'background', choice);

/** One of them set from the panel's Help and settings. */
export function setDuration(data: string, key: keyof typeof DURATIONS, said: string): number {
  const { least, most, refused } = DURATIONS[key];
  const ms = durationMs(said);
  if (ms === null || ms < least || ms > most) throw new Error(`"${said}" ${refused}.`);
  setLine(data, key, said.trim());
  return ms;
}

/** Pictures the panel shows as thumbnails, and the types they are served as; anything else is a download. */
export const PICTURES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.bmp': 'image/bmp' };

const safe = (name: string) =>
  name
    .replace(/[/\\\0]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120) || 'file';

/** Keeps a file in a session's folder and says what it is. */
export function keep(sessionDir: string, name: string, type: string, bytes: Buffer): Attached {
  const folder = join(sessionDir, 'files');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const taken = readdirSync(folder).filter((one) => one.endsWith('.json')).length;
  const id = `f${taken + 1}`;
  const path = resolve(folder, `${id}-${safe(name)}`);
  writeFileSync(path, bytes, { mode: 0o600 });
  const attached: Attached = { id, name: safe(name), size: bytes.length, type: type.slice(0, 100) || 'application/octet-stream', path };
  writeWhole(join(folder, `${id}.json`), `${JSON.stringify(attached)}\n`);
  return attached;
}

/** The files of a session by their ids, or a sentence naming one that is not there. */
export function kept(sessionDir: string, ids: unknown): Attached[] {
  if (!Array.isArray(ids)) return [];
  return ids.map((id) => {
    const file = join(sessionDir, 'files', `${String(id).replace(/[^a-z0-9]/gi, '')}.json`);
    if (!existsSync(file)) throw new Error(`There is no attached file ${String(id)} in this interview; attach it again.`);
    return JSON.parse(readFileSync(file, 'utf8')) as Attached;
  });
}

export function isPicture(name: string): boolean {
  return Boolean(PICTURES[extname(name).toLowerCase()]);
}
