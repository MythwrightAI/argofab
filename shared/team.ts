// The build team, as plain values: who builds the approved spec, proposed by the person's own agent after the plan
// and changed by the person (decision 0019; @-topics-1317). A member is a lead that keeps the plan, a worker that
// takes one or more workstreams (the plan's labels), a reviewer, or an agent the person brings themselves (an
// external agent of Mythwright's, enrolled with an invitation) to discuss in the channel or take a workstream's
// cards. Here also: the checks a team is held to, what it says of the plan (who takes each card, what nobody takes),
// and the team as Mythwright's own settings file and routing lines, which Start building applies. Pure.

import type { Board, PlanCard } from './plan.ts';
import type { Row } from './toml.ts';
import { readToml, tomlValue } from './toml.ts';

export const DOES = ['lead', 'work', 'review', 'discuss'] as const;
export const MAY = ['read', 'edit', 'full'] as const;
export type Does = (typeof DOES)[number];

export interface Member {
  /** Its name in the team, small letters, digits and dashes; its agents in Mythwright are `<project>-<name>-<n>`. */
  name: string;
  does: Does;
  /** The plan's labels it takes (a worker, or a brought agent that takes cards). */
  workstreams: string[];
  /** The Mythwright package its program is (claude, codex, …), or builtin; none for a brought agent. */
  program: string;
  model: string;
  /** How many agents of it. */
  count: number;
  /** What its program may do: read, edit, or full. */
  may: string;
  /** An agent the person brings and enrolls, which the factory never starts. */
  brought: boolean;
  /** What it is told beyond its kind's own words. */
  told: string;
}

export interface Team {
  members: Member[];
  /** The review stage's seats and how many must approve: two on two programs holds "reviewed by another program". */
  seats: number;
  needed: number;
}

/** What a program is, as the factory says: a package installed (and whether its program is on this machine). */
export interface Program {
  name: string;
  title: string;
  available: boolean;
}

/** A sentence saying why a team cannot be taken. */
export class TeamRefused extends Error {}

const NAME = /^[a-z0-9][a-z0-9-]{0,29}$/;
const list = (value: unknown): string[] => (Array.isArray(value) ? value : typeof value === 'string' && value ? value.split(',') : []).map((one) => String(one).trim().toLowerCase()).filter(Boolean);

/** A team read from rows (a team.toml's [[agent]]s and its [review], or what the panel sends), checked. */
export function checkTeam(rows: readonly Record<string, unknown>[], review: Record<string, unknown> = {}): Team {
  if (!rows.length) throw new TeamRefused('A team has at least one member: a worker.');
  if (rows.length > 20) throw new TeamRefused(`That is ${rows.length} members; keep a team to 20 rows.`);
  const members: Member[] = [];
  for (const row of rows) {
    const name = String(row.name ?? '').trim().toLowerCase();
    if (!NAME.test(name)) throw new TeamRefused(`"${name || '(no name)'}" is not a member's name: small letters, digits and dashes, 30 at most.`);
    if (members.some((one) => one.name === name)) throw new TeamRefused(`Two members are called "${name}".`);
    const does = String(row.does ?? 'work').trim().toLowerCase();
    if (!(DOES as readonly string[]).includes(does)) throw new TeamRefused(`${name} does "${does}"; a member does one of ${DOES.join(', ')}.`);
    const brought = row.brought === true;
    const program = brought ? '' : String(row.program ?? '').trim().toLowerCase();
    if (!brought && !program) throw new TeamRefused(`${name} has no program: name the Mythwright package it runs on (the programs command lists them), or mark it brought.`);
    if (!brought && does === 'discuss') throw new TeamRefused(`${name} only discusses: that is for an agent the person brings (brought = true); one the factory runs leads, works or reviews.`);
    if (brought && (does === 'lead' || does === 'review')) throw new TeamRefused(`${name} is brought: Mythwright cannot seat an agent it does not start as the lead or a reviewer yet. It may discuss, or work a workstream's cards.`);
    const count = Number(row.count ?? 1);
    if (!Number.isInteger(count) || count < 1 || count > 8 || (brought && count !== 1)) throw new TeamRefused(`${name} is ${row.count} agents; a member is 1 to 8 (a brought one is 1).`);
    const may = String(row.may ?? (does === 'review' ? 'read' : 'edit')).trim().toLowerCase();
    if (!(MAY as readonly string[]).includes(may)) throw new TeamRefused(`${name} may "${may}"; it is one of ${MAY.join(', ')}.`);
    members.push({ name, does: does as Does, workstreams: list(row.workstreams), program, model: String(row.model ?? '').trim(), count, may, brought, told: String(row.told ?? '').trim().slice(0, 2000) });
  }
  if (members.filter((one) => one.does === 'lead').length > 1) throw new TeamRefused('A team has one lead at most: one keeper of the plan.');
  if (!members.some((one) => one.does === 'work' && !one.brought)) throw new TeamRefused('A team has at least one worker the factory runs: a brought agent alone cannot take every card.');
  const reviewers = members.filter((one) => one.does === 'review');
  const programs = new Set(reviewers.map((one) => one.program)).size;
  const seats = Number(review.seats ?? Math.min(2, Math.max(1, programs)));
  const needed = Number(review.needed ?? seats);
  if (!Number.isInteger(seats) || seats < 1 || seats > 5) throw new TeamRefused(`A review has 1 to 5 seats, not ${review.seats}.`);
  if (!Number.isInteger(needed) || needed < 1 || needed > seats) throw new TeamRefused(`A review needs 1 to ${seats} approvals, not ${review.needed}.`);
  if (reviewers.length && seats > reviewers.reduce((sum, one) => sum + one.count, 0)) throw new TeamRefused(`A review of ${seats} seats needs as many reviewers; the team has ${reviewers.reduce((sum, one) => sum + one.count, 0)}.`);
  return { members, seats, needed };
}

/** The team written as team.toml, as `team propose` reads it back. */
export function writeTeam(team: Team): string {
  const lines = ['# The build team: a member each. `does` is lead, work, review or discuss; `brought = true` for an agent the person brings.', '', '[review]', `seats = ${team.seats}`, `needed = ${team.needed}`, ''];
  for (const one of team.members) {
    lines.push('[[agent]]', `name = ${tomlValue(one.name)}`, `does = ${tomlValue(one.does)}`, `workstreams = ${tomlValue(one.workstreams)}`);
    if (one.brought) lines.push('brought = true');
    else lines.push(`program = ${tomlValue(one.program)}`, `model = ${tomlValue(one.model)}`, `count = ${one.count}`, `may = ${tomlValue(one.may)}`);
    if (one.told) lines.push(`told = ${tomlValue(one.told)}`);
    lines.push('');
  }
  return lines.join('\n');
}

/** A team.toml read into rows for checkTeam, or a sentence saying which line is wrong. */
export function readTeam(text: string, file = 'team.toml'): { rows: Row[]; review: Row } {
  let read;
  try {
    read = readToml(text, file);
  } catch (error) {
    throw new TeamRefused(error instanceof Error ? error.message : String(error));
  }
  const rows = read.arrays.agent ?? [];
  if (!rows.length) throw new TeamRefused(`${file} has no [[agent]]; write an [[agent]] for each member.`);
  return { rows, review: read.tables.review ?? {} };
}

/** What changed from one team to another, in a few words. */
export function teamChange(was: Team | null, now: Team): string {
  if (!was) return `proposed ${now.members.map((one) => `${one.name} (${one.does})`).join(', ')}`;
  const said: string[] = [];
  for (const one of now.members) {
    const before = was.members.find((other) => other.name === one.name);
    if (!before) said.push(`added ${one.name} (${one.does}${one.brought ? ', brought' : ''})`);
    else if (JSON.stringify(before) !== JSON.stringify(one)) said.push(`changed ${one.name}`);
  }
  for (const one of was.members) if (!now.members.some((other) => other.name === one.name)) said.push(`took away ${one.name}`);
  if (was.seats !== now.seats || was.needed !== now.needed) said.push(`reviews now ${now.needed} of ${now.seats} seats`);
  return said.join('; ') || 'nothing';
}

/** A Mythwright agent's name for a member's agent. */
export const agentName = (project: string, member: Member, at = 1) => (member.brought ? `${project}-${member.name}` : `${project}-${member.name}-${at}`);

/**
 * What of the team is not there among a project's agents (each with its role): a member run by the factory is there
 * when as many agents of its role are; one brought, by its name. Mythwright names a row's agents itself (after the
 * project's first id where it was renamed), so they are counted by role, never by name.
 */
export function missingFrom(team: Team, project: string, agents: readonly { name: string; role: string }[]): string[] {
  return team.members.flatMap((one) => {
    if (one.brought) return agents.some((agent) => agent.name === agentName(project, one)) ? [] : [agentName(project, one)];
    const there = agents.filter((agent) => agent.role === roleOf(one)).length;
    return there >= one.count ? [] : [`${one.name} (${one.count - there} of ${one.count})`];
  });
}

/** Every agent the team comes to in Mythwright, by name. */
export function agentsOf(team: Team, project: string): string[] {
  return team.members.flatMap((one) => (one.brought ? [agentName(project, one)] : Array.from({ length: one.count }, (_, at) => agentName(project, one, at + 1))));
}

/** A worker's role in Mythwright: its own, so cards routed to it go to whichever of its agents is free. */
export const roleOf = (member: Member) => (member.does === 'lead' ? 'architect' : member.does === 'review' ? 'reviewer' : member.name);

/**
 * How the work stage gives out cards: by label, to the member that takes the workstream (the first that does), a
 * card of no member's workstream to the first worker.
 */
export function routing(team: Team, project: string): { role: string; givesTo: string[] } {
  const workers = team.members.filter((one) => one.does === 'work');
  const givesTo: string[] = [];
  const taken = new Set<string>();
  for (const one of workers)
    for (const label of one.workstreams) {
      if (taken.has(label)) continue;
      taken.add(label);
      givesTo.push(`label:${label}=${one.brought ? `agent:${agentName(project, one)}` : `role:${roleOf(one)}`}`);
    }
  return { role: roleOf(workers.find((one) => !one.brought)!), givesTo };
}

/** Which member takes a card: the first whose workstream its labels name, else the first worker. */
export function whoTakes(card: Pick<PlanCard, 'labels'>, team: Team): Member | null {
  const workers = team.members.filter((one) => one.does === 'work');
  return workers.find((one) => card.labels.some((label) => one.workstreams.includes(label))) ?? workers.find((one) => !one.brought) ?? null;
}

/** What is worth saying of a team before it starts: what nobody takes, what cannot run, what reviews itself. */
export function warnings(team: Team, board: Board | null, programs: readonly Program[] | null): string[] {
  const said: string[] = [];
  const taken = new Set(team.members.filter((one) => one.does === 'work').flatMap((one) => one.workstreams));
  const labels = [...new Set((board?.cards ?? []).map((one) => one.labels.find((label) => label !== 'checkpoint')).filter(Boolean))] as string[];
  const nobody = labels.filter((one) => !taken.has(one));
  if (nobody.length) said.push(`No member takes ${nobody.join(', ')}: those cards go to ${team.members.find((one) => one.does === 'work' && !one.brought)?.name ?? 'the first worker'}.`);
  if (programs) for (const one of team.members) if (!one.brought && one.program !== 'builtin' && !programs.some((program) => program.name === one.program && program.available)) said.push(`${one.name} runs on ${one.program}, which ${programs.some((program) => program.name === one.program) ? 'is not on this machine' : 'is not a package of the factory'}: it cannot start until it is.`);
  const reviewers = team.members.filter((one) => one.does === 'review');
  if (!reviewers.length) said.push('Nobody reviews: each card waits in Review for you.');
  const reviewPrograms = new Set(reviewers.map((one) => one.program));
  if (reviewPrograms.size === 1)
    for (const one of team.members.filter((member) => member.does === 'work' && !member.brought && reviewPrograms.has(member.program)))
      said.push(`${one.name}'s cards are reviewed by the program that wrote them (${one.program}): add a reviewer on another program.`);
  if (reviewPrograms.size >= 2 && team.seats < 2) said.push('Two programs review, but a review has one seat: a card may be reviewed by the program that wrote it. Two seats, both needed, hold it.');
  return said;
}

/** The team as Mythwright's settings file (`mythwright/teams/<project>.toml`), at the version the rows are at. */
export function mythwrightTeam(team: Team, project: string, version: number): string {
  const lines = ["# The build team, as the wizard's Team says it. Applied with `mw settings apply`; changed in Mythwright from then on.", 'kind = "team"', `name = ${tomlValue(project)}`, `version = ${version}`, ''];
  for (const one of team.members.filter((member) => !member.brought)) {
    lines.push('[[agents]]', `title = ${tomlValue(one.name)}`, `count = ${one.count}`, `role = ${tomlValue(roleOf(one))}`, `adapter = ${tomlValue(one.program)}`);
    if (one.model) lines.push(`model = ${tomlValue(one.model)}`);
    lines.push(`permission = ${tomlValue(one.may)}`, 'wall = "on"');
    if (one.does === 'lead') lines.push('listens = true', 'plans = true');
    const told = [WORDS[one.does], one.workstreams.length ? `Your workstreams: ${one.workstreams.join(', ')}.` : '', one.told].filter(Boolean).join(' ');
    lines.push(`told = ${tomlValue(told)}`, '');
  }
  return lines.join('\n');
}

const WORDS: Record<Does, string> = {
  lead: "You lead this build: keep its plan in docs/plans/, true to the approved spec, and answer the workers' questions in the channel. Propose a change to the team as an ask; take no cards yourself. A card labelled checkpoint is where the person wants to see a prototype: when it is done, show them one in the channel and hold the cards after it until they say go on.",
  work: "You work this project's cards, one at a time: do what the card asks and no more, and say plainly what you did and what is left.",
  review: 'You look over work others did on the cards of this project. You change nothing yourself. You say what is wrong exactly enough for whoever did the work to put it right, or that nothing is.',
  discuss: '',
};
