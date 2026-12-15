// The agent seen to take what the person said and to be at work on it (argofab-25), as the panel says it: the rule is
// shared/atwork.ts; this redraws when time alone changes it (at work giving way to seen) and moves the mark while at
// work, still where the person asks for less motion.

import { useEffect, useState } from 'preact/hooks';
import type { Reading, With } from '../shared/atwork.ts';
import { agentWith, changesAt, withSaid } from '../shared/atwork.ts';
import type { Told } from './live.ts';
import { animationsOff } from './motion.ts';

/** What the server tells of the agent's reading. */
export const readingOf = (told: Told): Reading => ({ read: told.read ?? 0, readAt: told.readAt ?? null, waiting: Boolean(told.waiting), atWork: told.atWork });

/**
 * Where the agent is with each thing the person said (each its last word's `seq`, and whether the agent answered
 * since), said in words with a moving mark while at work; the component redraws as that changes by time.
 */
export function useAtWork(told: Told, said: readonly { seq: number; answered: boolean }[]): { state: With | null; words: string }[] {
  const [, setTick] = useState(0);
  const reading = readingOf(told);
  const now = Date.now();
  const states = said.map((one) => agentWith(one, reading, now));
  const working = states.includes('working');
  const until = states.map((one) => changesAt(one, reading)).filter((one): one is number => one !== null);
  const next = until.length ? Math.min(...until) : null;
  const moving = working && !animationsOff();
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (next !== null) timers.push(setTimeout(() => setTick((n) => n + 1), Math.max(0, next - Date.now()) + 50));
    const stepping = moving ? setInterval(() => setTick((n) => n + 1), 500) : null;
    return () => {
      for (const one of timers) clearTimeout(one);
      if (stepping) clearInterval(stepping);
    };
  }, [next, moving]);
  const agent = told.agent?.name ?? 'Your agent';
  // The quiet moving mark: one to three dots in turn, a still ellipsis with less motion.
  const dots = moving ? '.'.repeat(1 + (Math.floor(now / 500) % 3)) : '…';
  return states.map((state) => ({ state, words: state ? `${withSaid(state, agent)}${state === 'working' ? dots : '.'}` : '' }));
}
