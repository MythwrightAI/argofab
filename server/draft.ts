// The spec as far as the agent has sent it (argofab-79): the open session's `draft.md`, one document in the spec's
// order, put together a piece at a time and taken away once the whole spec is written. Kept as a file so that what has
// arrived is there after the panel starts again. It is never approved: only a spec is.

import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { DraftTold } from '../shared/shaping.ts';
import { drafted, draftText, sectionsIn } from '../shared/shaping.ts';
import { writeWhole } from './files.ts';

const NONE: DraftTold = { title: '', sections: [] };

export class Draft {
  private kept: { session: string; draft: DraftTold } | null = null;
  private readonly folder: (session: string) => string;

  constructor(folder: (session: string) => string) {
    this.folder = folder;
  }

  private file = (session: string) => join(this.folder(session), 'draft.md');

  of(session: string | undefined): DraftTold {
    if (!session) return NONE;
    if (this.kept?.session !== session) this.kept = { session, draft: existsSync(this.file(session)) ? sectionsIn(readFileSync(this.file(session), 'utf8')) : NONE };
    return this.kept.draft;
  }

  /** Adds a piece of it; what it is now. */
  add(session: string, text: string): DraftTold {
    const draft = drafted(this.of(session), sectionsIn(text));
    writeWhole(this.file(session), `${draftText(draft)}\n`);
    this.kept = { session, draft };
    return draft;
  }

  /** The first spec's pictures that have arrived, the draft's too, by their file names. */
  figures(session: string | undefined): string[] {
    const folder = session && join(this.folder(session), 'spec', '1');
    return folder && existsSync(folder) ? readdirSync(folder) : [];
  }

  /** The whole spec is there. */
  done(session: string): void {
    rmSync(this.file(session), { force: true });
    this.kept = { session, draft: NONE };
  }
}
