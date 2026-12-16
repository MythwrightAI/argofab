// Details of somebody on the team, in the one drawer (chat.tsx; argofab-96): what they do, which of the big items they
// take, what they run on, how many cards at once and what they may do, the usual already chosen; for the person, who
// approves the work and what waits for their yes. What is pressed is kept as it is pressed (teamstate.ts). Add member is
// the same with a button at its end.

import { useEffect, useState } from 'preact/hooks';
import { Segmented } from '../../moonglass/src/preact/index.ts';
import type { Connected } from '../shared/members.ts';
import { called, runsOn, saysOf, streams } from '../shared/members.ts';
import type { Approves, Does, Member, Program, Team } from '../shared/team.ts';
import { doing, doingAs, kept } from '../shared/team.ts';
import type { Told } from './live.ts';
import { openMember } from './side.ts';
import { changeMember, changeTeam, modelsOf, sendTeam, teamRefused, useTeam, whoIs } from './teamstate.ts';

type Stream = ReturnType<typeof streams>[number];

/** Something to add, begun by who is to review where the person asked for that. */
let adding: Does = 'work';
export function addReviewer(): void {
  adding = 'review';
  openMember('new');
}

/** Who the drawer is about, for its head. */
export function memberTitle(told: Told, team: Team, id: string): string {
  if (id === 'you') return told.profile?.name || 'You';
  if (id === 'new') return 'Add member';
  const found = team.members.find((one) => one.name === id);
  return found ? called(found, whoIs(told).as, new Map(streams(told.making?.board ?? null).map((one) => [one.label, one.name]))) : '';
}

export function MemberDetails({ told, id }: { told: Told; id: string }) {
  const team = useTeam(told);
  if (id === 'you') return <You told={told} team={team} />;
  if (id === 'new') return <Adding told={told} team={team} />;
  const found = team.members.find((one) => one.name === id);
  if (!found) return <p class="dim">This one is no longer on the team.</p>;
  return <Agent key={id} told={told} team={team} member={found} />;
}

const Refused = () =>
  teamRefused() ? (
    <p class="error" role="alert">
      {teamRefused()}
    </p>
  ) : null;

/** A choice of one, each with a line under it. */
function Options<T extends string>({ label, all, value, pick, disabled }: { label: string; all: { id: T; name: string; says: string }[]; value: T | null; pick: (id: T) => void; disabled?: boolean }) {
  return (
    <div class="member-options" role="radiogroup" aria-label={label}>
      {all.map((one) => (
        <button key={one.id} type="button" class="option" role="radio" aria-checked={one.id === value} disabled={disabled} onClick={() => pick(one.id)}>
          <span class="option-text">
            {one.name}
            <small>{one.says}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

function You({ told, team }: { told: Told; team: Team }) {
  const state = told.session!.state;
  const board = told.making?.board ?? null;
  const { as } = whoIs(told);
  const started = Boolean(state.building);
  const apart = kept(team).some((one) => one.does === 'review');
  const reviewer = team.members.find((one) => one.also.includes('review')) ?? team.members.find((one) => one.interviewer)!;
  const pick = (approves: Approves) => {
    if (approves === 'another' && !apart) return addReviewer();
    const members = approves === 'milestone' && !kept(team).some((one) => one.also.includes('review')) ? team.members.map((one) => (one.interviewer ? { ...one, also: [...one.also, 'review' as const] } : one)) : team.members;
    changeTeam({ ...team, approves }, { ...team, members, approves });
  };
  const done = board?.columns.at(-1);
  const milestones = new Map<string, number>();
  // An item that holds others is done as they are: it is no card to go of its own.
  const held = new Set(board?.cards.map((one) => one.partOf));
  for (const card of board?.cards ?? []) if (card.milestone && !held.has(card.id)) milestones.set(card.milestone, (milestones.get(card.milestone) ?? 0) + (card.status === done ? 0 : 1));
  const first = [...milestones].find(([, left]) => left > 0)?.[0];
  return (
    <div class="plan-details-card member">
      <p>Owner. You decide and approve.</p>
      <section>
        <h4>Who approves the work</h4>
        <Options<Approves>
          label="Who approves the work"
          value={team.approves}
          pick={pick}
          disabled={started}
          all={[
            { id: 'milestone', name: `${called(reviewer, as)} reviews, you approve each milestone`, says: 'You see a prototype at the end of each, and say go on.' },
            { id: 'card', name: 'You approve each card', says: 'Nothing is merged until you say so.' },
            { id: 'another', name: 'Another agent reviews', says: `A second agent reads each card; you approve each milestone.${apart ? '' : ' It opens Add member.'}` },
          ]}
        />
      </section>
      <section>
        <h4>Waits for your yes</h4>
        <ul class="member-waits">
          <li>
            The spec <span class="dim">{state.phase === 'approved' ? 'approved' : 'to approve'}</span>
          </li>
          {[...milestones].map(([name, left]) => (
            <li key={name}>
              {name} <span class="dim">{!left ? 'done' : name === first ? `${left} card${left === 1 ? '' : 's'} to go` : 'later'}</span>
            </li>
          ))}
        </ul>
      </section>
      <Started on={started} />
      <Refused />
    </div>
  );
}

const Started = ({ on }: { on: boolean }) => (on ? <p class="dim">The build has started: the team is changed in Mythwright from now on.</p> : null);

function Agent({ told, team, member }: { told: Told; team: Team; member: Member }) {
  const { as, label } = whoIs(told);
  const names = new Map(streams(told.making?.board ?? null).map((one) => [one.label, one.name]));
  const started = Boolean(told.session!.state.building);
  const joined = member.interviewer && told.agent ? new Date(told.agent.joined).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <div class="plan-details-card member">
      <p>
        {saysOf(member, names)} {joined && <span class="dim">Connected since {joined}.</span>}
      </p>
      {member.told && <p class="dim">{member.told}</p>}
      <Fields told={told} member={member} as={as} label={label} change={(next) => changeMember(team, next)} disabled={started} />
      {!started && !member.interviewer && (
        <div class="card-actions">
          {member.proposed && (
            <button class="mg-button primary" onClick={() => changeMember(team, { ...member, proposed: undefined })}>
              Keep
            </button>
          )}
          <button class="mg-button quiet" onClick={() => (changeTeam(team, { ...team, members: team.members.filter((one) => one !== member) }), openMember(null))}>
            Remove from the team
          </button>
        </div>
      )}
      <Started on={started} />
      <Refused />
    </div>
  );
}

const DOES: { id: Does; name: string }[] = [
  { id: 'lead', name: 'Plans' },
  { id: 'work', name: 'Builds' },
  { id: 'review', name: 'Reviews' },
];
const MAY: Record<string, { name: string; says: string }> = {
  edit: { name: 'Change files in the project', says: 'And run what the project needs to build and test.' },
  read: { name: 'Read only', says: 'Reads the project and says what it finds.' },
  full: { name: 'Anything, with nothing asked', says: 'Runs any command in the project.' },
};

function Fields({ told, member, as, label, change, disabled }: { told: Told; member: Member; as: Connected | null; label: (model: string) => string; change: (next: Member) => void; disabled: boolean }) {
  const all = streams(told.making?.board ?? null);
  const programs = told.making?.programs ?? null;
  const does = doing(member);
  const builds = does.includes('work');
  const part = builds || does.includes('lead') || does.includes('review');
  return (
    <>
      <section>
        <h4>Does</h4>
        <div class="member-chips" role="group" aria-label="What it does">
          {DOES.filter((one) => !member.brought || one.id === 'work').map((one) => (
            <button key={one.id} type="button" class="member-chip" role="checkbox" aria-checked={does.includes(one.id)} disabled={disabled} onClick={() => change(doingAs(member, does.includes(one.id) ? does.filter((each) => each !== one.id) : [...does, one.id]))}>
              {one.name}
            </button>
          ))}
        </div>
        {member.brought && !builds && <p class="dim">Joins in the channel, and takes no cards.</p>}
      </section>
      {builds && all.length > 1 && <Takes key={member.name} all={all} member={member} change={change} disabled={disabled} />}
      {!member.brought && part && <RunsOn member={member} as={as} programs={programs} label={label} change={change} disabled={disabled} />}
      {!member.brought && builds && (
        <section>
          <h4>At once</h4>
          <div class="member-line">
            <span>{member.count === 1 ? 'One card at a time' : `${member.count} cards at a time`}</span>
            <span class="member-step">
              <button type="button" class="mg-button quiet" aria-label="Fewer at once" disabled={disabled || member.count < 2} onClick={() => change({ ...member, count: member.count - 1 })}>
                −
              </button>
              <button type="button" class="mg-button quiet" aria-label="More at once" disabled={disabled || member.count > 7} onClick={() => change({ ...member, count: member.count + 1 })}>
                +
              </button>
            </span>
          </div>
        </section>
      )}
      {!member.brought && part && (
        <section>
          <h4>May</h4>
          <Options label="What it may do" value={member.may} pick={(may) => change({ ...member, may })} disabled={disabled} all={Object.entries(MAY).filter(([id]) => id !== 'full' || member.may === 'full').map(([id, one]) => ({ id, ...one }))} />
        </section>
      )}
    </>
  );
}

function Takes({ all, member, change, disabled }: { all: Stream[]; member: Member; change: (next: Member) => void; disabled: boolean }) {
  const [some, setSome] = useState(member.workstreams.length > 0);
  const took = member.workstreams;
  return (
    <section>
      <h4>Takes</h4>
      <div class="member-chips" role="radiogroup" aria-label="Which of the plan it takes">
        <button type="button" class="member-chip" role="radio" aria-checked={!some} disabled={disabled} onClick={() => (setSome(false), took.length && change({ ...member, workstreams: [] }))}>
          All of the plan
        </button>
        <button type="button" class="member-chip" role="radio" aria-checked={some} disabled={disabled} onClick={() => setSome(true)}>
          Some of the big items
        </button>
      </div>
      {some && (
        <div class="member-chips is-inner" role="group" aria-label="The big items it takes">
          {all.map((one) => (
            <button key={one.label} type="button" class="member-chip" role="checkbox" aria-checked={took.includes(one.label)} disabled={disabled} onClick={() => change({ ...member, workstreams: took.includes(one.label) ? took.filter((each) => each !== one.label) : [...took, one.label] })}>
              {one.name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Its program and the model, on one line, changed under it: kept once both are picked. */
function RunsOn({ member, as, programs, label, change, disabled }: { member: Member; as: Connected | null; programs: readonly Program[] | null; label: (model: string) => string; change: (next: Member) => void; disabled: boolean }) {
  const now = { program: member.program || (member.interviewer ? (as?.program ?? '') : ''), model: member.model || (member.interviewer ? (as?.model ?? '') : '') };
  const [open, setOpen] = useState(!now.program);
  const [program, setProgram] = useState(now.program);
  const models = open && program ? modelsOf(program) : 'none';
  const pick = (model: string) => {
    if (!model) return;
    change({ ...member, program, model });
    setOpen(false);
  };
  const here = (programs ?? []).filter((one) => one.name !== 'builtin');
  return (
    <section>
      <h4>Runs on</h4>
      <div class="member-line">
        <span class="member-runs">{runsOn(member, as, programs, label) || 'Not picked yet'}</span>
        {!disabled && (
          <button type="button" class="mg-button quiet" aria-expanded={open} onClick={() => (setProgram(now.program), setOpen(!open))}>
            Change ▾
          </button>
        )}
      </div>
      {open && !disabled && (
        <div class="member-pick">
          <select class="field" aria-label="Program" value={program} onChange={(event) => setProgram((event.target as HTMLSelectElement).value)}>
            <option value="">Pick a program</option>
            {here.map((one) => (
              <option key={one.name} value={one.name} disabled={!one.available}>
                {one.title}
                {one.available ? '' : ' (not on this machine)'}
              </option>
            ))}
          </select>
          {program && models === 'asking' && <span class="dim">Asking which models it offers…</span>}
          {program && Array.isArray(models) && (
            <select class="field" aria-label="Model" value={program === now.program ? now.model : ''} onChange={(event) => pick((event.target as HTMLSelectElement).value)}>
              <option value="">Pick a model</option>
              {models.map((one) => (
                <option key={one.id} value={one.id}>
                  {one.label}
                </option>
              ))}
            </select>
          )}
          {program && models === 'none' && (
            <input
              class="field"
              aria-label="Model"
              placeholder="Its model's name, then Enter"
              onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), pick((event.target as HTMLInputElement).value.trim()))}
              onBlur={(event) => pick((event.target as HTMLInputElement).value.trim())}
            />
          )}
        </div>
      )}
    </section>
  );
}

const WORDS: Partial<Record<Does, string>> = { work: 'worker', review: 'reviewer', lead: 'planner' };
const begun = (does: Does, brought: boolean): Member => ({ name: '', does: brought ? 'discuss' : does, also: [], workstreams: [], program: '', model: '', count: 1, may: does === 'review' ? 'read' : 'edit', brought, told: '' });

function Adding({ told, team }: { told: Told; team: Team }) {
  const { as, label } = whoIs(told);
  const [member, setMember] = useState(() => begun(adding, false));
  const [missing, setMissing] = useState('');
  const started = Boolean(told.session!.state.building);
  useEffect(() => void (adding = 'work'), []);
  if (started) return <Started on />;
  const free = (word: string): string => {
    for (let at = 1; ; at += 1) if (!team.members.some((one) => one.name === `${word}-${at}`)) return `${word}-${at}`;
  };
  const add = async () => {
    const name = member.brought ? member.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') : free(WORDS[member.does] ?? 'worker');
    if (!name) return setMissing('Give your agent a name: it joins with it.');
    if (!member.brought && (!member.program || !member.model)) return setMissing('Pick what it runs on: a program, and its model.');
    if (!member.brought && member.does === 'discuss') return setMissing('Pick what it does: plans, builds or reviews.');
    setMissing('');
    changeTeam(team, { ...team, members: [...team.members, { ...member, name }] });
    if (await sendTeam()) openMember(null);
  };
  return (
    <div class="plan-details-card member">
      <Segmented label="Whose agent it is" options={['here', 'own'] as const} value={member.brought ? 'own' : 'here'} onChange={(whose) => setMember(begun('work', whose === 'own'))} names={{ here: 'Run one here', own: 'One of your own' }} />
      <p class="dim">{member.brought ? 'An agent you start yourself. Build gives you its invitation.' : 'Mythwright starts it for each card, using your own account.'}</p>
      {member.brought && (
        <section>
          <h4>Name</h4>
          <input class="field" aria-label="Name" value={member.name} onInput={(event) => setMember({ ...member, name: (event.target as HTMLInputElement).value })} />
        </section>
      )}
      <Fields told={told} member={member} as={as} label={label} change={setMember} disabled={false} />
      {missing && (
        <p class="error" role="alert">
          {missing}
        </p>
      )}
      <Refused />
      <div class="card-actions">
        <button class="mg-button quiet" onClick={() => openMember(null)}>
          Cancel
        </button>
        <button class="mg-button primary" onClick={() => void add()}>
          Add
        </button>
      </div>
    </div>
  );
}

