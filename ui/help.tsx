// Help and settings (F1, Alt+,, the column's foot): moon glass's dialog (`app.dialogs`), its sections listed down the
// left and registered by name, so an editor made later can take the same shell with sections of its own. The panel's are
// Settings (Turn off animations, the nudge's wait, the data folder), Keyboard shortcuts (the ? sheet's, inline),
// Guides (docs/guides, and everything the agent is told) and About (the commit, the moon glass checked with, the
// repositories and licences, as text: nothing is fetched).

import { useEffect, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import { mac } from '../../moonglass/src/preact/index.ts';
import { ShortcutGroups, shortcutGroups, useAsked } from './keys.tsx';
import type { Meta } from './live.ts';
import { send, useFollowing } from './live.ts';
import { Markdown } from './markdown.tsx';
import { animationsOff, followSystem, followingSystem, listenAnimations, systemReduces, toggleAnimations } from './motion.ts';
import { background, chooseBackground, listenBackground } from './bubbles.tsx';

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
      <button type="button" class="mg-switch help-switch help-follow" role="switch" aria-checked={followingSystem()} onClick={() => followSystem(!followingSystem())}>
        <span class="mg-knob" aria-hidden="true" />
        <span>Follow the system</span>
        <small class="dim">{systemReduces() ? 'It asks for reduced motion now' : 'It asks for no less motion now'}</small>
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

/**
 * Registers Help and settings in moon glass's dialogs (its command `dialog.help` and F1; Alt+, too, keys.tsx) with the
 * panel's sections, and opens it when asked (the column's foot). It draws nothing itself: the dialogs are drawn by
 * moon glass (`AppDialogs`).
 */
export function Help({ app, meta }: { app: MoonGlass; meta: Meta }) {
  useEffect(() => {
    const gone = [
      app.dialogs.add({ id: 'help', title: 'Help and settings', key: 'f1', size: 'large' }),
      app.dialogs.addSection('help', { id: 'settings', title: 'Settings', body: () => <Settings meta={meta} /> }),
      app.dialogs.addSection('help', { id: 'keys', title: 'Keyboard shortcuts', body: () => <ShortcutGroups groups={shortcutGroups(app)} /> }),
      app.dialogs.addSection('help', { id: 'guides', title: 'Guides', body: () => <Guides /> }),
      app.dialogs.addSection('help', { id: 'about', title: 'About', body: () => <About meta={meta} /> }),
    ];
    return () => gone.forEach((one) => one());
  }, [app, meta]);
  useAsked('help', () => app.dialogs.show('help'));
  return null;
}
