// The ways to bring an agent in, as Connect agent (or Enter with no agent) opens them under the front screen's field:
// Run one for me, first, where the factory starts one on a program it finds on this machine (decision 0031, held in a
// channel); Use your own agent, the lines pasted to it; and From an app with no terminal, Mythwright's one MCP tool.
// They float over the page, so nothing moves as they appear or leave, and they hold the keyboard while open: ↑ ↓ and
// Tab go round their options and no further, Enter or Space acts, Esc gives the field back.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { presenceProps } from '../../moonglass/src/preact/index.ts';
import type { Presented } from '../../moonglass/src/preact/index.ts';
import { send } from './live.ts';
import { Everything } from './connect.tsx';

/** An agent program the factory could start, as it names it. */
export type Program = { name: string; title: string };

/** Where the interview is not held in a channel there is no factory at it to start anything, nor to join. */
const NEEDS_CHANNEL = 'Needs the interview held in a Mythwright channel: interview = "channel" in settings.toml, in the panel\'s data folder.';

export function ConnectLines({ shown, opened, close, channel, runOne }: { shown: Presented; opened: number; close: () => void; channel: boolean; runOne: (program: Program) => void }) {
  const [text, setText] = useState('');
  const [version, setVersion] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [full, setFull] = useState<{ version: string; text: string } | null>(null);
  const [programs, setPrograms] = useState<Program[] | null>(null);
  const [addable, setAddable] = useState<Program[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const options = () => [...(box.current?.querySelectorAll<HTMLElement>('[data-option]') ?? [])];
  // Each opening puts the keyboard on the first option; the programs, read after, take it where nothing else had it.
  useLayoutEffect(() => options()[0]?.focus(), [opened]);
  useLayoutEffect(() => {
    if (programs?.length && !box.current?.contains(document.activeElement)) options()[0]?.focus();
  }, [programs]);
  // Everything it is told put away: the keyboard back on the option that opened it.
  const wasFull = useRef(false);
  useEffect(() => {
    if (wasFull.current && !full) box.current?.querySelector<HTMLElement>('.front-lines-all')?.focus();
    wasFull.current = !!full;
  }, [full]);
  useEffect(() => {
    // Held in a channel the lines come with an invitation into the project, made once what is wanted is sent; before
    // that, only what the factory could start.
    if (channel) {
      send<{ programs: Program[]; addable: Program[] }>('/api/programs').then(
        (said) => (setPrograms(said.programs), setAddable(said.addable)),
        (failed: Error) => (setPrograms([]), setError(failed.message)),
      );
      return;
    }
    send<{ code: string; instructions: string; version: string }>('/api/invitation')
      .then((made) => {
        setText(made.instructions);
        setVersion(made.version);
      })
      .catch((failed: Error) => setError(failed.message));
  }, []);
  // Listening from the moment they are drawn: with nothing to animate they are there at once, and so is Esc.
  useLayoutEffect(() => {
    // Heard first (the field keeps the keyboard, and the composer takes Esc for itself), and kept from the field: Esc
    // puts the lines away and does nothing else.
    const away = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || full || box.current?.inert) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    // A press outside them (and outside Connect agent, which opens and closes them itself) puts them away too.
    const outside = (event: PointerEvent) => {
      const at = event.target as Element | null;
      if (!full && !box.current?.inert && !box.current?.contains(at) && !at?.closest?.('.front-connect')) close();
    };
    window.addEventListener('keydown', away, true);
    window.addEventListener('pointerdown', outside, true);
    return () => {
      window.removeEventListener('keydown', away, true);
      window.removeEventListener('pointerdown', outside, true);
    };
  }, [full]);
  const copy = () =>
    text &&
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setError('The browser would not copy; select the lines and copy them yourself.'),
    );
  const seeAll = () =>
    fetch('/api/instructions')
      .then((answer) => answer.json())
      .then(setFull, () => setError('The instructions could not be read; try again.'));
  // The lines themselves act as Copy does, selected as they go, so what is copied is seen.
  const copyLines = (lines: HTMLElement) => {
    getSelection()?.selectAllChildren(lines);
    void copy();
  };
  const keys = (event: KeyboardEvent) => {
    if (full || event.altKey || event.ctrlKey || event.metaKey) return;
    const all = options();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const step = event.key === 'ArrowDown' || (event.key === 'Tab' && !event.shiftKey) ? 1 : event.key === 'ArrowUp' || (event.key === 'Tab' && event.shiftKey) ? -1 : 0;
    if (step && all.length) {
      event.preventDefault();
      all[(at + step + all.length) % all.length]?.focus();
    } else if ((event.key === 'Enter' || event.key === ' ') && all[at]?.matches('pre') && !event.repeat) {
      // The lines act as Copy does; a button acts by itself (Enter as it goes down, Space as it comes up).
      event.preventDefault();
      copyLines(all[at]!);
    }
  };
  const later = 'Send what you want made first: the project is made with it, and this comes with an invitation into it.';
  return (
    <div {...presenceProps(shown, 'front-lines')} ref={box} role="dialog" aria-label="Ways to bring your agent in" onKeyDown={keys}>
      <section class="front-way" aria-label="Run one for me">
        <h2 class="front-way-head">Run one for me</h2>
        {!channel ? (
          <p class="front-way-note">{NEEDS_CHANNEL}</p>
        ) : programs === null ? (
          <p class="front-way-note">Asking the factory what it could start…</p>
        ) : programs.length ? (
          <div class="front-way-programs">
            {programs.map((one) => (
              <button key={one.name} type="button" class="front-lines-run" data-option onClick={() => runOne(one)}>
                {one.title}
              </button>
            ))}
          </div>
        ) : (
          <p class="front-way-note">{addable.length ? `Found here, with no package added in the factory yet: ${addable.map((one) => one.title).join(', ')}. Add one (mw package add ${addable[0]!.name}) to run it, or use your own.` : 'The factory found no agent program on this machine to start: add a package for one (mw package add), or use your own.'}</p>
        )}
      </section>
      <section class="front-way" aria-label="Use your own agent">
        <h2 class="front-way-head">Use your own agent</h2>
        {channel ? (
          <p class="front-way-note">{later}</p>
        ) : (
          <>
            <div class="front-lines-head">
              <button class="front-lines-copy" data-option onClick={() => void copy()} aria-disabled={!text || undefined}>
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button class="front-lines-all" data-option onClick={() => void seeAll()}>
                Everything it is told
              </button>
            </div>
            <pre class="front-lines-text" data-option tabIndex={0}>
              {text || 'Making an invitation…'}
            </pre>
          </>
        )}
      </section>
      <section class="front-way" aria-label="From an app with no terminal">
        <h2 class="front-way-head">From an app with no terminal</h2>
        <p class="front-way-note">{channel ? later : NEEDS_CHANNEL}</p>
      </section>
      {error && <p class="error">{error}</p>}
      {full && <Everything full={full} close={() => setFull(null)} pasted={version} />}
    </div>
  );
}
