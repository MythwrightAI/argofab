// The team as the person is changing it (argofab-96): what is pressed in Details shows at once and is sent a moment
// after the last press, as one change the agent is told of once; refused, Mythwright's or the panel's sentence stands
// and the team is as it was. And what Build gave back once, the invitations, and the models each program offers.

import { useEffect, useState } from 'preact/hooks';
import { connected } from '../shared/members.ts';
import type { Offer } from '../shared/offered.ts';
import { shortModel } from '../shared/shortmodel.ts';
import type { Member, Team } from '../shared/team.ts';
import { settled, teamOf } from '../shared/team.ts';
import type { Told } from './live.ts';
import { send } from './live.ts';

const SENDS_MS = 700;

let pending: Team | null = null;
let refused = '';
let timer: number | undefined;
let invitations: { name: string; invitation: string }[] = [];
const offers = new Map<string, Offer[] | 'asking' | 'none'>();

const heard = new Set<() => void>();
const tell = () => heard.forEach((one) => one());
export function useTeam(told: Told): Team {
  const [, again] = useState(0);
  useEffect(() => {
    const one = () => again((n) => n + 1);
    heard.add(one);
    return () => void heard.delete(one);
  }, []);
  return pending ?? teamOf(told.session?.state.team ?? null);
}
export const teamRefused = () => refused;

export const invitationsGiven = () => invitations;
export function giveInvitations(given: typeof invitations): void {
  invitations = given;
  tell();
}

export function changeTeam(was: Team, next: Team): void {
  pending = settled(next, was);
  refused = '';
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void sendTeam(), SENDS_MS);
  tell();
}

/** What was changed and not yet sent, sent now: as Build begins. Whether it is as the person left it. */
export async function sendTeam(): Promise<boolean> {
  window.clearTimeout(timer);
  const team = pending;
  if (!team) return true;
  try {
    await send('/api/team', { members: team.members, review: { approves: team.approves } });
  } catch (failed) {
    refused = (failed as Error).message;
  }
  // Changed again meanwhile: that is sent in its turn.
  if (pending === team) pending = null;
  tell();
  return !refused;
}

export const changeMember = (team: Team, member: Member): void => changeTeam(team, { ...team, members: team.members.map((one) => (one.name === member.name ? member : one)) });

/** The agent of the interview, and how a model is written: short, by the words Mythwright lists it by where it does. */
export function whoIs(told: Told) {
  const agent = told.agent;
  const as = connected(agent && { name: agent.name, model: agent.model, program: agent.program, using: agent.offered?.using ?? null }, told.making?.programs ?? null);
  const label = (model: string): string => {
    for (const each of offers.values()) if (Array.isArray(each)) for (const one of each) if (one.id === model) return one.label;
    return shortModel(agent?.name ?? '', agent?.offered?.labels[model] ?? model);
  };
  return { as, label };
}

/** The models of a program, asked of Mythwright once as the person picks it. */
export function modelsOf(program: string): Offer[] | 'asking' | 'none' {
  const had = offers.get(program);
  if (had || !program) return had ?? 'none';
  offers.set(program, 'asking');
  send<{ models: Offer[] }>('/api/models', { program })
    .then(({ models }) => offers.set(program, models.length ? models : 'none'))
    .catch(() => offers.set(program, 'none'))
    .then(tell);
  return 'asking';
}
