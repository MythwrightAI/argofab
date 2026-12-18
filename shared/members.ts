// What a person reads of the team (argofab-96), in plain words: who each member is, what it does, what of the plan it
// takes by the big items' own names, and what Build does, as a list of steps the window draws (argofab-101 is to fill
// them from the blueprint that does them). None of Mythwright's words show. Pure.

import type { Board, PlanCard } from './plan.ts';
import { CHECKPOINT, readyNow } from './plan.ts';
import { gatesOf } from './gates.ts';
import type { Member, Program, Team } from './team.ts';
import { doing, holdsMilestones, kept, resolved, teamOf, whoTakes } from './team.ts';
import { packageOf } from './offered.ts';

/** The agent of the interview as the panel knows it: `program` where Mythwright started it, `using` the model of those
 *  Mythwright lists that it says it runs on. */
export interface Interviewing {
  name: string;
  model: string;
  program?: string | null;
  using?: string | null;
}

/** And as Mythwright may start it: no program where it has none of that name. */
export interface Connected {
  name: string;
  program: string;
  title: string;
  model: string;
}
export function connected(agent: Interviewing | null, programs: readonly Program[] | null): Connected | null {
  if (!agent) return null;
  const found = agent.program ? programs?.find((one) => one.name === agent.program) : programs && packageOf(agent.name, programs.map((one) => ({ ...one, program: one.name })));
  return { name: agent.name, program: found?.name ?? agent.program ?? '', title: found?.title ?? '', model: agent.using || agent.model };
}

const CAPITAL = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** The plan's workstreams, each by the name of the big item whose parts are its, where one item's are; else its label. */
export function streams(board: Pick<Board, 'cards'> | null): { label: string; name: string; cards: number }[] {
  const cards = board?.cards ?? [];
  const labelOf = (card: PlanCard) => card.labels.find((one) => one !== CHECKPOINT) ?? '';
  const big = new Map(cards.map((one) => [one.id, one.title]));
  const found = new Map<string, { cards: number; of: Set<string> }>();
  for (const card of cards) {
    const label = labelOf(card);
    // An item that holds others is not work itself.
    if (!label || cards.some((one) => one.partOf === card.id)) continue;
    const had = found.get(label) ?? { cards: 0, of: new Set<string>() };
    had.cards += 1;
    had.of.add(card.partOf ?? '');
    found.set(label, had);
  }
  const alone = (label: string, of: Set<string>) => (of.size === 1 && [...found].every(([other, one]) => other === label || !one.of.has([...of][0]!)) ? big.get([...of][0]!) : undefined);
  return [...found].map(([label, one]) => ({ label, name: alone(label, one.of) ?? CAPITAL(label), cards: one.cards }));
}

const listed = (words: readonly string[]) => (words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
const named = (member: Member, names: ReadonlyMap<string, string>) => listed(member.workstreams.map((one) => names.get(one) ?? CAPITAL(one)));

/** What a member is called on the list: the agent of the interview by its name, one of the person's own by the name they gave. */
export function called(member: Member, as: Connected | null, names: ReadonlyMap<string, string> = new Map()): string {
  if (member.interviewer) return as?.name ?? 'Your agent';
  if (member.brought) return CAPITAL(member.name);
  const on = member.workstreams.length ? ` on ${named(member, names)}` : '';
  const what = member.does === 'review' ? 'reviewer' : member.does === 'lead' ? 'planner' : 'worker';
  return member.count > 1 ? `${member.count} ${what}s${on}` : `A ${what}${on}`;
}

/** What a member does, in a line. */
export function saysOf(member: Member, names: ReadonlyMap<string, string> = new Map()): string {
  const all = doing(member);
  const said: string[] = [];
  if (member.interviewer) said.push(all.includes('work') ? (member.workstreams.length ? `Plans with you, and builds ${named(member, names)}.` : 'Plans with you, and builds.') : 'Plans with you.');
  else if (all.includes('work')) said.push(member.workstreams.length ? `Builds ${named(member, names)}.` : 'Builds whatever can start.');
  else if (member.does === 'lead') said.push('Keeps the plan true to the spec, and answers the others.');
  else if (member.does === 'discuss') said.push('Joins in the channel.');
  if (member.does === 'review') said.push('Reads each card before it is done.');
  if (member.may === 'read' && !member.brought) said.push('Reads only.');
  return said.join(' ');
}

/** Its program and model on one line, as a person knows them. */
export function runsOn(member: Member, as: Connected | null, programs: readonly Program[] | null, label: (model: string) => string = (model) => model): string {
  if (member.brought) return 'Your own agent';
  const program = member.program || (member.interviewer ? (as?.program ?? '') : '');
  const model = member.model || (member.interviewer ? (as?.model ?? '') : '');
  return [programs?.find((one) => one.name === program)?.title ?? (program ? CAPITAL(program) : ''), model && label(model)].filter(Boolean).join(' · ');
}

/** What Build cannot start without, each a sentence that says what to do, and whose Details it is done in. */
export function lacking(team: Team, as: Connected | null, programs: readonly Program[] | null): { says: string; member?: string }[] {
  const out: { says: string; member?: string }[] = [];
  const all = resolved(team, as);
  if (!kept(all).some((one) => one.does === 'work' && !one.brought)) return [{ says: all.members.some((one) => one.proposed && one.does === 'work') ? 'Nobody on the team builds yet. Keep one of those proposed, or have your agent build.' : 'Nobody on the team builds. Have one of them build, in their Details, or add a member.' }];
  for (const one of kept(all)) {
    if (one.brought || (one.does === 'discuss' && !one.also.length)) continue;
    const name = called(one, as);
    const at = one.interviewer ? 'interviewer' : one.name;
    if (one.interviewer && !as && !one.program) out.push({ says: 'No agent is connected. Connect yours, or pick what this one builds on.', member: at });
    else if (!one.program) out.push({ says: `Mythwright has no way to start ${name} by itself. Pick a program it builds on.`, member: at });
    else if (programs && one.program !== 'builtin' && !programs.some((each) => each.name === one.program && each.available)) out.push({ says: `${programs.find((each) => each.name === one.program)?.title ?? one.program}, which ${name} builds on, is not on this machine. Install it, or pick another.`, member: at });
    else if (!one.model && one.program !== 'builtin') out.push({ says: `${name} names no model. Pick the one it runs on.`, member: at });
  }
  return out;
}

/** One thing Build does, in its turn: what it is, and the lines under it. */
export interface BuildStep {
  id: string;
  title: string;
  lines: { says: string; note?: string }[];
}

export function buildSteps(given: Team | null, as: Connected | null, board: Board, programs: readonly Program[] | null, setup: readonly string[], label?: (model: string) => string): BuildStep[] {
  const team = resolved(teamOf(given), as);
  const names = new Map(streams(board).map((one) => [one.label, one.name]));
  const work = kept(team).filter((one) => one.does !== 'discuss' || one.brought || one.also.length);
  const ready = readyNow(board)
    .map((id) => board.cards.find((one) => one.id === id)!)
    .filter((one) => one.status === board.columns[0]);
  const several = work.filter((one) => one.does === 'work').length > 1;
  const steps: BuildStep[] = [
    { id: 'setup', title: 'Set up first', lines: setup.map((says) => ({ says })) },
    {
      id: 'team',
      title: 'Who',
      lines: work.map((one) => ({ says: [called(one, as, names), runsOn(one, as, programs, label)].filter(Boolean).join(' · '), note: one.does === 'work' ? (one.count > 1 ? `${one.count} cards at a time` : 'one card at a time') : one.does === 'review' ? 'reviews' : one.does === 'lead' ? 'plans' : 'joins in the channel' })),
    },
    {
      id: 'cards',
      title: `Cards that can start now · ${ready.length} of ${board.cards.length}`,
      lines: ready.map((one) => {
        const taker = several ? whoTakes(one, { ...team, members: kept(team) }) : null;
        return { says: one.title, ...(taker ? { note: called(taker, as, names) } : {}) };
      }),
    },
    {
      id: 'waits',
      title: 'Where it waits for you',
      lines: gatesOf(board, [], holdsMilestones(given)).map((one) => ({ says: one.kind === 'checkpoint' ? one.name : `The end of ${one.name}`, note: `${one.holds.length} card${one.holds.length === 1 ? '' : 's'} after it` })),
    },
  ];
  return steps.filter((one) => one.lines.length);
}
