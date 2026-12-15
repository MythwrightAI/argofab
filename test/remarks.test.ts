// How the agent speaks to the person (the owner, 2026-12-12, of a remark that apologised for the prototype and named
// its template): one or two short sentences about their work, never the tools behind the panel, no invented product
// name. The instructions say so, and the command line warns, never refuses.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { instructions } from '../server/instructions.ts';
import { LONG_REMARK, prototypeWarnings, remarkWarnings } from '../cli/print.ts';

test('the instructions hold the stance: short remarks, no caveats, nothing of the tools behind the panel, no invented name, the prototype fitted', () => {
  const { text } = instructions('http://127.0.0.1:1');
  const section = text.slice(text.indexOf('## How you speak to me'), text.indexOf('## How to run the interview'));
  for (const rule of ['One or two short sentences', 'No caveats, disclaimers or "honest" notes', 'At approval the screen\'s own heading is enough', 'Never name what is behind the panel', 'No product name I did not ask for']) assert.ok(section.includes(rule), rule);
  for (const rule of ["Fit the prototype, don't apologise for it", '--out prototype.html', 'never a template\'s defaults', '`argofab templates` prints each template\'s options', "an image editor's tools, each with its key"]) assert.ok(text.includes(rule), rule);
});

test('a long remark, and one that names what is behind the panel, are warned of; a short plain one is not', () => {
  assert.deepEqual(remarkWarnings('Here is the spec: approve it, or ask for changes.', 'argofab'), []);
  const long = remarkWarnings('x '.repeat(LONG_REMARK), 'argofab');
  assert.equal(long.length, 1);
  assert.match(long[0]!, /two lines of it with "more"/);
  const named = remarkWarnings("One honest caveat: it's built from moon glass's image-editor template; see prototype.html, or run argofab plan.", 'argofab');
  assert.match(named.at(-1)!, /It names moon glass, template, argofab, a file name/);
});

test('a prototype that would trip the person up is warned of: what it fetches, and a body marked as a tab is', () => {
  assert.deepEqual(prototypeWarnings('<head><meta name="view" content="Level"></head><body><button data-view="Level">Level</button></body>'), []);
  assert.match(prototypeWarnings('<script src="https://cdn.example/x.js"></script>')[0]!, /which the sandbox blocks: src="https:\/\/cdn\.example\/x\.js/);
  for (const marked of ['<body class="app" data-view="Roof">', '<body><script>document.body.dataset.view=S.view;</script>']) assert.match(prototypeWarnings(marked).join(), /Its body is marked data-view.*<meta name="view"/);
  assert.deepEqual(prototypeWarnings("<body><script>if (document.body.dataset.view === 'x') go();</script>"), []);
});
