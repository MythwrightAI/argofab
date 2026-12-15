// The agent seen to take what the person said and to be at work on it (argofab-25), as the panel says it: the rule is
// shared/atwork.ts, and whether it is at work the server's to say (argofab-39). Here is the moving mark while it is,
// still where the person asks for less motion.

import { useEffect, useState } from 'preact/hooks';
import type { Reading, With } from '../shared/atwork.ts';
import { agentWith, withSaid } from '../shared/atwork.ts';
import type { Told } from './live.ts';
import { animationsOff } from './motion.ts';

/** What the server tells of the agent's reading. */
export const readingOf = (told: Told): Reading => ({ read: told.read ?? 0, working: Boolean(told.working), atWork: told.atWork });

/** The quiet moving mark while at work: one to three dots in turn, a still ellipsis with less motion. */
export function useDots(working: boolean): string {
  const [, setTick] = useState(0);
  const moving = working && !animationsOff();
  useEffect(() => {
    if (!moving) return;
    const stepping = setInterval(() => setTick((n) => n + 1), 500);
    return () => clearInterval(stepping);
  }, [moving]);
  return moving ? '.'.repeat(1 + (Math.floor(Date.now() / 500) % 3)) : '…';
}

/**
 * Where the agent is with each thing the person said (each its last word's `seq`, and whether the agent answered
 * since), said in words with the moving mark while at work.
 */
export function useAtWork(told: Told, said: readonly { seq: number; answered: boolean }[]): { state: With | null; words: string }[] {
  const reading = readingOf(told);
  const states = said.map((one) => agentWith(one, reading));
  const dots = useDots(states.includes('working'));
  const agent = told.agent?.name ?? 'Your agent';
  return states.map((state) => ({ state, words: state ? `${withSaid(state, agent)}${state === 'working' ? dots : '.'}` : '' }));
}
