// Developer tools (argofab-36): what runs the interview under the hood, read only, a line a thing, for the panel's view
// behind Profile's switch. On its own: the session's entries as the agent's wait sees them, the agent's commands as
// they came, and the session's files with their paths. In a channel's interview, beside them: the channel's messages,
// the project's processes and the agent's turns, as Mythwright has them, each with its address in Mythwright. Nothing
// here changes anything.

import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Session } from './store.ts';

/** One line of the view: what it is, when, a short title, the whole of it, and where it opens in Mythwright. */
export interface DevLine {
  id: string;
  kind: string;
  at: string;
  title: string;
  data: unknown;
  link?: string;
}

/** The most lines kept of the agent's commands; the oldest go first. */
const MOST_COMMANDS = 300;

/** The agent's commands as they came to the panel's door: which, when, and as which method. */
export class Commands {
  private kept: { at: string; method: string; what: string; seq: number }[] = [];
  private seq = 0;
  private readonly now: () => Date;
  constructor(now: () => Date = () => new Date()) {
    this.now = now;
  }

  add(method: string, what: string): void {
    this.seq += 1;
    this.kept.push({ at: this.now().toISOString(), method, what, seq: this.seq });
    if (this.kept.length > MOST_COMMANDS) this.kept.splice(0, this.kept.length - MOST_COMMANDS);
  }

  lines(): DevLine[] {
    return this.kept.map((one) => ({ id: `command-${one.seq}`, kind: 'command', at: one.at, title: `${one.method} ${one.what}`, data: one }));
  }
}

/** A short title for an entry: its kind and the first words it carries. */
function titleOf(entry: Session['entries'][number]): string {
  const words = 'text' in entry && typeof entry.text === 'string' ? entry.text : 'question' in entry && typeof entry.question === 'string' ? entry.question : '';
  const said = words.replace(/\s+/g, ' ').trim();
  return `${entry.kind} · ${entry.from}${said ? `: ${said.length > 90 ? `${said.slice(0, 89)}…` : said}` : ''}`;
}

/** The session's entries, a prototype's page and a spec's text left out of the line's title, kept whole in its data. */
export function entryLines(session: Session): DevLine[] {
  return session.entries.map((entry) => ({ id: `entry-${entry.seq}`, kind: `entry`, at: String(entry.at ?? ''), title: `#${entry.seq} ${titleOf(entry)}`, data: entry }));
}

/** The session's own files, by their paths, with their sizes and when each last changed; a folder's files under it. */
export function fileLines(folder: string): DevLine[] {
  const lines: DevLine[] = [];
  const walk = (dir: string, depth: number) => {
    let names: string[] = [];
    try {
      names = readdirSync(dir).sort();
    } catch {
      return;
    }
    for (const name of names) {
      const path = join(dir, name);
      const seen = statSync(path, { throwIfNoEntry: false });
      if (!seen) continue;
      if (seen.isDirectory()) {
        if (depth < 3) walk(path, depth + 1);
        continue;
      }
      lines.push({ id: `file-${path}`, kind: 'file', at: seen.mtime.toISOString(), title: path.slice(folder.length + 1), data: { path, bytes: seen.size } });
    }
  };
  walk(folder, 0);
  return lines;
}

/** Every line, the newest first, at most `most`. */
export function newestFirst(lines: DevLine[], most = 600): DevLine[] {
  return [...lines].sort((one, two) => (two.at > one.at ? 1 : two.at < one.at ? -1 : 0)).slice(0, most);
}
