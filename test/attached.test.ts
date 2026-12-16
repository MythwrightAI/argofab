// Every box a person may attach files in sends them (argofab-51): what the panel posts from a composer names its files,
// so none is dropped with nothing said.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../shared/brand.ts';

const ui = join(ROOT, 'ui');
const sources = readdirSync(ui)
  .filter((one) => one.endsWith('.tsx'))
  .map((name) => ({ name, text: readFileSync(join(ui, name), 'utf8') }));

test('what is written in a box that attaches files is sent with them', () => {
  const sends = sources.flatMap(({ name, text }) =>
    text
      .split('\n')
      .filter((line) => /(send|post)\('\/api\/(begin|rebrief|answer|revise|message|pin|pin-reply)'/.test(line))
      .map((line) => ({ name, line: line.trim() })),
  );
  assert.ok(sends.length >= 8, `found ${sends.length}`);
  // A comment on words of the spec takes none, moon glass's threads handing over words alone: one pasted there is refused
  // in a sentence (argofab-86).
  assert.match(sources.find((one) => one.name === 'specwords.tsx')!.text, /onPasteCapture={noFiles} onDropCapture={noFiles}/);
  for (const { name, line } of sends.filter((one) => one.name !== 'specwords.tsx')) assert.match(line, /files/, `${name} sends without its files: ${line}`);
});

test('every part that draws such a box uploads what is attached', () => {
  for (const { name, text } of sources) if (/<Composer\b|<Pins\b/.test(text)) assert.match(text, /\.map\(upload\)/, `${name} draws a box that attaches files and uploads none`);
});
