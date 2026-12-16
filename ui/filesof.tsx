// What was sent with something said, under its words: moon glass's Attachments, a picture as itself, opened in its
// Viewer (pinfiles.tsx does the same in a pin's thread, which draws its own lines).

import { useState } from 'preact/hooks';
import { Attachments, Viewer } from '../../moonglass/src/preact/index.ts';
import type { Attached } from '../shared/session.ts';
import { shown } from './live.ts';

export function FilesOf({ session, files }: { session: string; files: readonly Attached[] }) {
  const [at, setAt] = useState<number | null>(null);
  const items = files.map((one) => ({ name: one.name, type: one.type, size: one.size, url: shown(`/api/files/${session}/${one.id}`) }));
  return (
    <>
      <Attachments items={items} label="Attached" look="message" onOpen={(one) => (setAt(one), true)} />
      {at !== null && <Viewer items={items} at={at} open look="plain" onAt={setAt} onClose={() => setAt(null)} />}
    </>
  );
}
