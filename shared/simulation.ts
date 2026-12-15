// The offer of a simulation (argofab-80): how long a tour takes and how many stops it has, in words, and whether one is
// to be offered. Plain values and pure functions; ui/simulation.tsx asks and plays.

import type { Tour } from '../../moonglass/src/core/tour.ts';
import { TOUR_PACE } from '../../moonglass/src/core/tour.ts';

/** What is done when a simulation is ready: asked (the default), played at once, or left to ▶ Play simulation. */
export const SIMULATION_WHENS = ['ask', 'always', 'never'] as const;
export type SimulationWhen = (typeof SIMULATION_WHENS)[number];

/** What a stop takes over its pace: the light and the pointer going there, and what is done there. */
const GOING_MS = 520;
const DOING_MS = 600;

/** About how long a tour takes and its stops: "About a minute, 11 stops." */
export function tourSaid(tour: Tour): string {
  const ms = tour.steps.reduce((all, one) => all + (tour.pace ?? TOUR_PACE) + GOING_MS + (one.do && one.do !== 'point' ? DOING_MS : 0), 0);
  const minutes = Math.round(ms / 60_000);
  const long = ms < 20_000 ? 'A few seconds' : ms < 45_000 ? 'About half a minute' : minutes <= 1 ? 'About a minute' : `About ${minutes} minutes`;
  return `${long}, ${tour.steps.length} ${tour.steps.length === 1 ? 'stop' : 'stops'}.`;
}

/** Whether a version's simulation is still to be offered: once for a version, and never one played already. */
export function unoffered(session: string, version: number, played: readonly { version: number }[], asked: readonly string[]): boolean {
  return !played.some((one) => one.version === version) && !asked.includes(`${session}/${version}`);
}
