// What a prototype keeps between opens (argofab-81, decision 0046): one text of its own, written and read by the page
// alone, in the session's `kept.json`. The panel hands it on as it came; nothing here reads it, shows it, wakes anyone for
// it, or tells the agent of it.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { Answer, raw, send } from './answers.ts';
import { writeWhole } from './files.ts';
import { keptStorage, MOST_KEPT } from './given.ts';

/** Writes at once before the pace holds: one as a page is left beside the one of its second. */
const AT_ONCE = 3;
const EACH_MS = 1_000;

export class Kept {
  private readonly folder: (session: string) => string;
  private readonly clock: () => number;
  private readonly paces = new Map<string, { left: number; at: number }>();
  constructor(folder: (session: string) => string, clock: () => number = Date.now) {
    this.folder = folder;
    this.clock = clock;
  }

  private file = (session: string) => join(this.folder(session), 'kept.json');
  private read = (session: string): string => (existsSync(this.file(session)) ? readFileSync(this.file(session), 'utf8') : '');

  /** Whether anything is, and a mark of it: another whenever it is another text. */
  told(session: string): { kept: boolean; mark: string } {
    const words = this.read(session);
    return { kept: words !== '', mark: createHash('sha256').update(words).digest('base64url').slice(0, 16) };
  }

  /** The storage its page is served. */
  storage(session: string): string {
    return keptStorage(this.read(session), this.told(session).mark);
  }

  /** One write a second, a few at once where there were none. */
  private paced(session: string): boolean {
    const now = this.clock();
    const was = this.paces.get(session) ?? { left: AT_ONCE, at: now };
    const left = Math.min(AT_ONCE, was.left + (now - was.at) / EACH_MS);
    this.paces.set(session, { left: left < 1 ? left : left - 1, at: now });
    return left >= 1;
  }

  /** What the page around it asks: whether anything is kept, or to keep this, an empty body being Start over. */
  async answer(request: IncomingMessage, response: ServerResponse, session: string): Promise<void> {
    if (request.method === 'GET') return send(response, 200, this.told(session));
    if (!(request.headers['content-type'] ?? '').startsWith('application/octet-stream')) throw new Answer(415, 'Send what is kept as application/octet-stream.');
    const bytes = await raw(request, MOST_KEPT, 'A prototype keeps at most 2 MB.');
    if (!bytes.length) rmSync(this.file(session), { force: true });
    else if (!this.paced(session)) throw new Answer(429, 'A prototype keeps its work at most once a second; send it again in one.');
    else writeWhole(this.file(session), bytes);
    send(response, 200, this.told(session));
  }
}
