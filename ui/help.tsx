// Help and settings (F1, Alt+,, the column's foot): moon glass's dialog (`app.dialogs`), its sections listed down the
// left and registered by name, so an editor made later can take the same shell with sections of its own. The panel's are
// Profile (the person's name and about them, profile.toml, then the nudge's wait, the look file and the data folder),
// Appearance (Turn off animations, following the system, the background, the layout), Keyboard shortcuts (the ? sheet's, inline),
// Guides (docs/guides, and everything the agent is told), About (the commit, the moon glass checked with, the
// repositories and licences, as text: nothing is fetched) and Connectors and extensions (connectors.tsx).

import { useEffect, useState } from 'preact/hooks';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import { mac } from '../../moonglass/src/preact/index.ts';
import { ShortcutGroups, shortcutGroups, useAsked } from './keys.tsx';
import type { Meta } from './live.ts';
import { get, send, useFollowing, useTold } from './live.ts';
import { Markdown } from './markdown.tsx';
import { animationsOff, followSystem, followingSystem, listenAnimations, systemReduces, toggleAnimations } from './motion.ts';
import { background, BACKGROUNDS, chooseBackground, listenBackground } from './bubbles.tsx';
import { chooseLayout, layout, listenLayout } from './golden.ts';
import { chooseSimulationWhen, listenSimulation, simulationWhen } from './simulation.tsx';
import { canNotice, listenNotice, noticeOn, toggleNotice } from './ready.ts';
import { Connectors } from './connectors.tsx';

/** A duration as the settings write it, from milliseconds: "45s", "2m". */
const durationOf = (ms: number) => (ms % 60_000 === 0 ? `${ms / 60_000}m` : `${Math.round(ms / 1000)}s`);

function Appearance() {
  useFollowing(listenAnimations, animationsOff);
  useFollowing(listenBackground, background);
  useFollowing(listenLayout, layout);
  useFollowing(listenSimulation, simulationWhen);
  useFollowing(listenNotice, noticeOn);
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
      {canNotice() && (
        <button type="button" class="mg-switch help-switch help-notice" role="switch" aria-checked={noticeOn()} onClick={() => void toggleNotice()}>
          <span class="mg-knob" aria-hidden="true" />
          <span>Tell me when my workspace is ready</span>
          <small class="dim">{Notification.permission === 'denied' ? "Your browser doesn't allow it for this page" : "The system's own notice, with no sound, while this window is not in front"}</small>
        </button>
      )}
      <div class="help-field" role="radiogroup" aria-label="Background">
        <span>Background</span>
        <div class="help-choices">
          {BACKGROUNDS.map((one) => (
            <button key={one} type="button" role="radio" class="help-choice" aria-checked={background() === one} onClick={() => chooseBackground(one)}>
              {{ bubbles: 'Bubbles', flowers: 'Flowers', snow: 'Snow', rain: 'Rain', none: 'None' }[one]}
            </button>
          ))}
        </div>
      </div>
      <div class="help-field" role="radiogroup" aria-label="Layout">
        <span>Layout</span>
        <div class="help-choices">
          {(['usual', 'golden'] as const).map((one) => (
            <button key={one} type="button" role="radio" class="help-choice help-layout" data-layout-choice={one} aria-checked={layout() === one} onClick={() => chooseLayout(one)}>
              {{ usual: 'Usual', golden: 'Golden ratio' }[one]}
            </button>
          ))}
        </div>
        <small class="dim">An experiment: the column, the stage, the question and the field in proportions of φ.</small>
      </div>
      <div class="help-field" role="radiogroup" aria-label="When a simulation is ready">
        <span>When a simulation is ready</span>
        <div class="help-choices">
          {(['ask', 'always', 'never'] as const).map((one) => (
            <button key={one} type="button" role="radio" class="help-choice help-simulation" data-simulation-choice={one} aria-checked={simulationWhen() === one} onClick={() => chooseSimulationWhen(one)}>
              {{ ask: 'Ask me', always: 'Play it', never: 'Leave it' }[one]}
            </button>
          ))}
        </div>
        <small class="dim">A short tour of the prototype in use. ▶ Play simulation (P) plays it whenever.</small>
      </div>
    </div>
  );
}

/** What the panel keeps for this person beside the profile: the nudge's wait, the look file and the data folder (Profile). */
function PanelFiles({ meta }: { meta: Meta }) {
  const told = useTold();
  const [nudge, setNudge] = useState(durationOf(meta.nudgeAfter ?? 45_000));
  const [quiet, setQuiet] = useState(durationOf(meta.workingFor ?? 600_000));
  const [quietSaid, setQuietSaid] = useState('');
  const [said, setSaid] = useState('');
  const [copied, setCopied] = useState(false);
  const save = () =>
    send<{ nudgeAfterMs: number }>('/api/settings', { nudge_after: nudge }).then(
      (answer) => setSaid(`Kept: the nudge waits ${durationOf(answer.nudgeAfterMs)}.`),
      (failed: Error) => setSaid(failed.message),
    );
  const saveQuiet = () =>
    send<{ workingForMs: number }>('/api/settings', { working_for: quiet }).then(
      (answer) => setQuietSaid(`Kept: your agent reads as working for ${durationOf(answer.workingForMs)} without a word.`),
      (failed: Error) => setQuietSaid(failed.message),
    );
  return (
    <>
      <label class="help-field">
        <span>How long your agent may work without a word before it reads as inactive</span>
        <input
          class="field help-working"
          value={quiet}
          aria-describedby="help-working-said"
          onInput={(event) => setQuiet((event.target as HTMLInputElement).value)}
          onKeyDown={(event) => event.key === 'Enter' && void saveQuiet()}
          onBlur={() => void saveQuiet()}
        />
        <small id="help-working-said" class="dim">
          {quietSaid || 'As 5m, 10m or 30m. The nudge below waits for that too.'}
        </small>
      </label>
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
        <span>How it looks and feels: the column, the first line, the gaps, the type, the motion, the backdrop</span>
        <small class="dim help-look">
          {told?.look.file ?? 'look.toml'}: each value commented out with its unit and default; a line set there holds at once, with no reload.
        </small>
        {told?.look.problem && (
          <p class="help-problem help-look-problem" role="status">
            {told.look.problem}
          </p>
        )}
      </div>
      <div class="help-field">
        <span>The data folder: every project, its files and the settings</span>
        <div class="help-path">
          <code>{meta.data}</code>
          <button type="button" class="mg-button quiet" onClick={() => navigator.clipboard.writeText(meta.data).then(() => setCopied(true), () => setCopied(false))}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </>
  );
}

/**
 * Profile: the person's name and a few words about them, kept in `<data>/profile.toml` (in use at once, and followed as
 * the file changes) and read by their agent at the start of every new interview; held in a channel, the Mythwright
 * account the panel acts as, read only, with a way to it.
 */
function ProfileSection({ meta }: { meta: Meta }) {
  const told = useTold();
  const kept = told?.profile ?? { name: '', about: '', developer: false, problem: '' };
  const [name, setName] = useState(kept.name);
  const [about, setAbout] = useState(kept.about);
  const [said, setSaid] = useState('');
  const [account, setAccount] = useState<{ name: string; factory: string } | null | 'unreached'>(null);
  // The file changed by anything else: the fields take it up, unless the person is writing in them.
  useEffect(() => {
    if (!document.activeElement?.matches('.help-name, .help-about-you')) {
      setName(kept.name);
      setAbout(kept.about);
    }
  }, [kept.name, kept.about]);
  useEffect(() => {
    get<{ account: { name: string; factory: string } | null }>('/api/account').then((answer) => setAccount(answer.account), () => setAccount('unreached'));
  }, []);
  const save = () => {
    if (name.trim() === kept.name && about.trim() === kept.about) return;
    void send('/api/profile', { name, about }).then(
      () => setSaid('Kept: your agent reads it at the start of your next interview.'),
      (failed: Error) => setSaid(failed.message),
    );
  };
  return (
    <div class="help-settings help-profile">
      <label class="help-field">
        <span>Your name</span>
        <input class="field help-name" value={name} maxLength={80} onInput={(event) => setName((event.target as HTMLInputElement).value)} onKeyDown={(event) => event.key === 'Enter' && save()} onBlur={save} />
        <small class="dim">How the panel and your agent address you.</small>
      </label>
      <label class="help-field">
        <span>About you</span>
        <textarea class="field help-about-you" rows={3} value={about} maxLength={600} placeholder="Solo creator, new to video editing" aria-describedby="help-profile-said" onInput={(event) => setAbout((event.target as HTMLTextAreaElement).value)} onBlur={save} />
        <small id="help-profile-said" class="dim">
          {said || 'Your role and what you know well. Your agent reads it at the start of every new interview, and does not ask again what it says.'}
        </small>
      </label>
      <label class="help-field help-check">
        <span>
          <input
            type="checkbox"
            class="help-developer"
            checked={kept.developer}
            onChange={(event) =>
              void send('/api/profile', { developer: (event.target as HTMLInputElement).checked }).then(
                () => setSaid(''),
                (failed: Error) => setSaid(failed.message),
              )
            }
          />{' '}
          Developer tools
        </span>
        <small class="dim">A view beside Chat, Design and Prototype (Alt+7) of what runs the interview under the hood: its entries, your agent's commands and its files, and in Mythwright its channel, processes and turns. Read only.</small>
      </label>
      {kept.problem && <p class="help-problem" role="status">{kept.problem}</p>}
      {account && (
        <div class="help-field">
          <span>The Mythwright account this panel acts as</span>
          {account === 'unreached' ? (
            <small class="dim">Mythwright does not answer now.</small>
          ) : (
            <div class="help-path">
              <span class="help-account">
                {account.name} <code>{account.factory}</code>
              </span>
              <a class="mg-button quiet" href={account.factory} target="_blank" rel="noreferrer">
                Open in Mythwright
              </a>
            </div>
          )}
        </div>
      )}
      <small class="dim">Kept in the data folder's profile.toml; a change made there holds at once.</small>
      <PanelFiles meta={meta} />
    </div>
  );
}

function Guides() {
  const [list, setList] = useState<{ id: string; title: string; text: string }[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [told, setTold] = useState<string | null>(null);
  useEffect(() => {
    get<{ guides: { id: string; title: string; text: string }[] }>('/api/guides').then((answer) => setList(answer.guides), () => setList([]));
  }, []);
  const everything = () =>
    get<{ text: string }>('/api/instructions').then((answer) => {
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
  const told = useTold();
  const engine = told?.engine;
  return (
    <dl class="help-about">
      <dt>{meta.name}</dt>
      <dd>{meta.version ? `Version ${meta.version}, commit ${meta.commit || 'unknown'}.` : `No version number yet: commit ${meta.commit || 'unknown (not a git checkout)'}.`}</dd>
      <dt>moon glass</dt>
      <dd>Checked with version {meta.moonglass || 'unknown'}.</dd>
      {engine && (
        <>
          <dt>Powered by Mythwright</dt>
          <dd class="help-engine">{engine.trouble ?? (engine.running ? `The open-source engine ${meta.name} builds with, version ${engine.version}, inside this app.` : 'Starting.')}</dd>
          {engine.differs && <dd class="help-engine-differs">{engine.differs}</dd>}
        </>
      )}
      {told?.work && !told.work.can && (
        <>
          <dt>Background work</dt>
          <dd class="help-work">Pausing it, or having it quiet while you work, needs a newer Mythwright than this one.</dd>
        </>
      )}
      <dt>Repository</dt>
      <dd>github.com/MythwrightAI/{meta.id}</dd>
      <dt>Licences</dt>
      <dd>MIT or Apache 2.0, at your choice (LICENSE-MIT and LICENSE-APACHE in the repository).</dd>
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
      app.dialogs.addSection('help', { id: 'profile', title: 'Profile', body: () => <ProfileSection meta={meta} /> }),
      app.dialogs.addSection('help', { id: 'settings', title: 'Appearance', body: () => <Appearance /> }),
      app.dialogs.addSection('help', { id: 'keys', title: 'Keyboard shortcuts', body: () => <ShortcutGroups groups={shortcutGroups(app)} /> }),
      app.dialogs.addSection('help', { id: 'guides', title: 'Guides', body: () => <Guides /> }),
      app.dialogs.addSection('help', { id: 'about', title: 'About', body: () => <About meta={meta} /> }),
      app.dialogs.addSection('help', { id: 'connectors', title: 'Connectors and extensions', body: () => <Connectors app={app} /> }),
    ];
    return () => gone.forEach((one) => one());
  }, [app, meta]);
  useAsked('help', () => app.dialogs.show('help'));
  return null;
}
