// The offer of a simulation (argofab-80): how many stops a tour has, and whether one is
// to be offered. Plain values and pure functions; ui/simulation.tsx asks and plays.

import type { Tour } from '../../moonglass/src/core/tour.ts';

/** What is done when a simulation is ready: asked (the default), played at once, or left to ▶ Play simulation. */
export const SIMULATION_WHENS = ['ask', 'always', 'never'] as const;
export type SimulationWhen = (typeof SIMULATION_WHENS)[number];

/** How many stops a tour has: "11 stops". How long it takes is the person's own pace, and is not said. */
export const tourSaid = (tour: Pick<Tour, 'steps'>): string => `${tour.steps.length} ${tour.steps.length === 1 ? 'stop' : 'stops'}`;

/** Whether a version's simulation is still to be offered: once for a version, and never one played already. */
export function unoffered(session: string, version: number, played: readonly { version: number }[], asked: readonly string[]): boolean {
  return !played.some((one) => one.version === version) && !asked.includes(`${session}/${version}`);
}
