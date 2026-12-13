// Help and settings (F1, Alt+,, the column's foot): one dialog, its sections listed down the left and registered by
// name (`addHelpSection`), so an editor made later can take the same shell with sections of its own. The panel's are
// Settings (Turn off animations, the nudge's wait, the data folder), Keyboard shortcuts (the ? sheet's, inline),
// Guides (docs/guides, and everything the agent is told) and About (the commit, the moon glass checked with, the
// repositories and licences, as text: nothing is fetched).

import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import { mac } from '../../moonglass/src/preact/index.ts';
import { ShortcutGroups, shortcutGroups, useAsked } from './keys.tsx';
import type { Meta } from './live.ts';
import { send, useFollowing, useTold } from './live.ts';
import { Markdown } from './markdown.tsx';
import { Modal } from './modal.tsx';
import { animationsOff, listenAnimations, toggleAnimations } from './motion.ts';
import { background, chooseBackground, listenBackground } from './bubbles.tsx';

/** A section of Help and settings: its name in the list, and what it draws. */
export interface HelpSection {
  id: string;
  title: string;
  body: (context: { app: MoonGlass; meta: Meta }) => ComponentChildren;
}

const sections: HelpSection[] = [];

/** Adds a section, after those there; one of the same id takes its place. */
export function addHelpSection(section: HelpSection): void {
  const at = sections.findIndex((one) => one.id === section.id);
  if (at >= 0) sections[at] = section;
  else sections.push(section);
}

/** A duration as the settings write it, from milliseconds: "45s", "2m". */
const durationOf = (ms: number) => (ms % 60_000 === 0 ? `${ms / 60_000}m` : `${Math.round(ms / 1000)}s`);

function Settings({ meta }: { meta: Meta }) {
  useFollowing(listenAnimations, animationsOff);
  useFollowing(listenBackground, background);
  const [nudge, setNudge] = useState(durationOf(meta.nudgeAfter ?? 45_000));
  const [said, setSaid] = useState('');
  const [copied, setCopied] = useState(false);
  const save = () =>
    send<{ nudgeAfterMs: number }>('/api/settings', { nudge_after: nudge }).then(
      (answer) => setSaid(`Kept: the nudge waits ${durationOf(answer.nudgeAfterMs)}.`),
      (failed: Error) => setSaid(failed.message),
    );
  return (
    <div class="help-settings">
      <button type="button" class="mg-switch help-switch" role="switch" aria-checked={animationsOff()} onClick={toggleAnimations}>
        <span class="mg-knob" aria-hidden="true" />
        <span>Turn off animations</span>
        <kbd>{mac ? '⌥A' : 'Alt+A'}</kbd>
      </button>
      <div class="help-field" role="radiogroup" aria-label="Background">
        <span>Background</span>
        <div class="help-choices">
          {(['bubbles', 'flowers', 'none'] as const).map((one) => (
            <button key={one} type="button" role="radio" class="help-choice" aria-checked={background() === one} onClick={() => chooseBackground(one)}>
              {{ bubbles: 'Bubbles', flowers: 'Flowers', none: 'None' }[one]}
            </button>
          ))}
        </div>
      </div>
      <label class="help-field">
        <span>How long what you send may sit unread before the nudge to your agent</span>
        <input
          class="field help-nudge"
          value={nudge}
          aria-describedby="help-nudge-said"
          onInput={(event) => setNudge((event.target as HTMLInputElement).value)}
          onKeyDown={(event) => event.key === 'Enter' && void save()}
          onBlur={() => void save()}
        />
        <small id="help-nudge-said" class="dim">
          {said || 'As 45s, 90s or 2m; kept in the data folder’s settings.toml.'}
        </small>
      </label>
      <Front meta={meta} />
      <div class="help-field">
        <span>The data folder: every project, its files and the settings</span>
        <div class="help-path">
          <code>{meta.data}</code>
          <button type="button" class="mg-button quiet" onClick={() => navigator.clipboard.writeText(meta.data).then(() => setCopied(true), () => setCopied(false))}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The front screen's line and the examples its field types out: wordings to try, written to settings.toml. */
function Front({ meta: _meta }: { meta: Meta }) {
  const told = useTold();
  const [line, setLine] = useState(told?.front?.line ?? '');
  const [examples, setExamples] = useState((told?.front?.examples ?? []).join('\n'));
  const [said, setSaid] = useState('');
  const save = () =>
    send('/api/settings', { front_line: line, front_examples: examples.split('\n') }).then(
      () => setSaid('Kept: the front screen shows them from now on.'),
      (failed: Error) => setSaid(failed.message),
    );
  return (
    <>
      <label class="help-field">
        <span>The front screen's line</span>
        <input class="field help-front-line" value={line} onInput={(event) => setLine((event.target as HTMLInputElement).value)} onKeyDown={(event) => event.key === 'Enter' && void save()} onBlur={() => void save()} />
      </label>
      <label class="help-field">
        <span>The examples its field types out, one a line</span>
        <textarea class="field help-front-examples" rows={3} value={examples} onInput={(event) => setExamples((event.target as HTMLTextAreaElement).value)} onBlur={() => void save()} />
        <small class="dim">{said || 'Kept in the data folder\u2019s settings.toml.'}</small>
      </label>
    </>
  );
}

function Guides() {
  const [list, setList] = useState<{ id: string; title: string; text: string }[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [told, setTold] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/guides')
      .then((answer) => answer.json())
      .then((answer: { guides: { id: string; title: string; text: string }[] }) => setList(answer.guides), () => setList([]));
  }, []);
  const everything = () =>
    fetch('/api/instructions')
      .then((answer) => answer.json())
      .then((answer: { text: string }) => {
        setTold(answer.text);
        setOpen('everything');
      });
  const guide = list?.find((one) => one.id === open);
  return (
    <div class="help-guides">
      <ul class="help-guide-list">
        {(list ?? []).map((one) => (
          <li key={one.id}>
            <button type="button" class={`help-guide ${open === one.id ? 'is-open' : ''}`} aria-expanded={open === one.id} onClick={() => setOpen(open === one.id ? null : one.id)}>
              {one.title}
            </button>
          </li>
        ))}
        <li>
          <button type="button" class={`help-guide ${open === 'everything' ? 'is-open' : ''}`} aria-expanded={open === 'everything'} onClick={() => (open === 'everything' ? setOpen(null) : void everything())}>
            Everything your agent is told
          </button>
        </li>
      </ul>
      {guide && (
        <article class="help-guide-text doc">
          <Markdown source={guide.text} />
        </article>
      )}
      {open === 'everything' && told && <pre class="help-told">{told}</pre>}
    </div>
  );
}

function About({ meta }: { meta: Meta }) {
  return (
    <dl class="help-about">
      <dt>{meta.name}</dt>
      <dd>No version number yet: commit {meta.commit || 'unknown (not a git checkout)'}.</dd>
      <dt>moon glass</dt>
      <dd>Checked with version {meta.moonglass || 'unknown'}.</dd>
      <dt>Repositories</dt>
      <dd>
        github.com/MythwrightAI/{meta.id} and github.com/MythwrightAI/moonglass
      </dd>
      <dt>Licences</dt>
      <dd>MIT or Apache 2.0, at your choice (LICENSE-MIT and LICENSE-APACHE in each repository).</dd>
    </dl>
  );
}

addHelpSection({ id: 'settings', title: 'Settings', body: ({ meta }) => <Settings meta={meta} /> });
addHelpSection({ id: 'keys', title: 'Keyboard shortcuts', body: ({ app }) => <ShortcutGroups groups={shortcutGroups(app)} /> });
addHelpSection({ id: 'guides', title: 'Guides', body: () => <Guides /> });
addHelpSection({ id: 'about', title: 'About', body: ({ meta }) => <About meta={meta} /> });

/** The dialog: its sections down the left (↑ ↓ move along them), the one chosen beside them; its body scrolls. */
export function Help({ app, meta }: { app: MoonGlass; meta: Meta }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(sections[0]?.id ?? '');
  useAsked('help', () => setOpen(true));
  const section = sections.find((one) => one.id === at) ?? sections[0];
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const here = sections.findIndex((one) => one.id === at);
    const next = sections[Math.max(0, Math.min(sections.length - 1, here + (event.key === 'ArrowDown' ? 1 : -1)))]!;
    event.preventDefault();
    setAt(next.id);
    requestAnimationFrame(() => document.getElementById(`help-tab-${next.id}`)?.focus());
  };
  return (
    <Modal open={open} close={() => setOpen(false)} label="Help and settings" class="help-modal">
      <div class="help">
        <div class="help-tabs" role="tablist" aria-orientation="vertical" aria-label="Help and settings" onKeyDown={onKeyDown}>
          {sections.map((one) => (
            <button
              key={one.id}
              id={`help-tab-${one.id}`}
              type="button"
              role="tab"
              class="help-tab"
              aria-selected={one.id === section?.id}
              aria-controls="help-panel"
              tabIndex={one.id === section?.id ? 0 : -1}
              data-autofocus={one.id === section?.id ? true : undefined}
              onClick={() => setAt(one.id)}
            >
              {one.title}
            </button>
          ))}
        </div>
        <section id="help-panel" class="help-panel" role="tabpanel" aria-labelledby={section ? `help-tab-${section.id}` : undefined}>
          <h2>{section?.title}</h2>
          {section?.body({ app, meta })}
        </section>
      </div>
    </Modal>
  );
}
