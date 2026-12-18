// Background work at the window's foot (argofab-69): moon glass's BackgroundWork, in words of ours, over what Mythwright
// says of the build (server/work.ts). There while something runs or while it is paused; Alt+Shift+P opens it at any time.
// A Mythwright that cannot turn work down has no mark, and no key or line for one either: About says why.
// While Quiet is chosen the server is told, at most once a minute, that the person is using the panel.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BackgroundWork } from '../../moonglass/src/preact/index.ts';
import type { WorkChoice } from '../shared/work.ts';
import { choiceWords } from '../shared/work.ts';
import { useAsked } from './keys.tsx';
import type { Meta } from './live.ts';
import { send, useTold } from './live.ts';
import { listenUsed } from './using.ts';
import { choose } from './views.ts';

const SAID_EVERY_MS = 60_000;

export function WorkFoot({ meta }: { meta: Meta }) {
  const told = useTold();
  const work = told?.work?.can ? told.work : null;
  const foot = useRef<HTMLDivElement>(null);
  // Opened by its key where nothing runs, the mark comes for it, and goes again as it is closed.
  const [called, setCalled] = useState(false);
  useAsked('work', () => work && setCalled(true));
  useLayoutEffect(() => {
    if (!called) return;
    foot.current?.querySelector<HTMLElement>('.mg-background-mark')?.click();
    setCalled(false);
  }, [called]);
  const quiet = work?.choice === 'quiet';
  useEffect(() => {
    if (!quiet) return;
    let said = 0;
    return listenUsed(() => {
      if (Date.now() - said < SAID_EVERY_MS) return;
      said = Date.now();
      send('/api/work/using').catch(() => undefined);
    });
  }, [quiet]);
  // The Prototype view leaves the mark its strip (work.css) while a build may have something at work, or the mark is there.
  const strip = Boolean(work && (told?.making || work.items.length || work.choice === 'paused'));
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-work', strip);
  }, [strip]);
  if (!work) return null;
  const words = choiceWords(meta.name, work.finishing);
  const press = (choice: WorkChoice) => void send('/api/work', { choice }).catch((failed: Error) => alert(failed.message));
  const details = work.page
    ? { label: 'See the details', onPress: () => void window.open(work.page!, '_blank', 'noopener') }
    : told?.making
      ? { label: 'See the plan', onPress: () => choose('plan') }
      : undefined;
  return (
    <div class="work-foot" ref={foot}>
      <BackgroundWork items={work.items} choice={work.choice} onChoose={press} words={words} pausedSaid={words.paused.said} details={details} always={called} />
    </div>
  );
}
