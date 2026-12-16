// The team (argofab-96): a plain list of the person and the agent they plan with, and whoever else is on it, each with
// Details in the one drawer beside the view (member.tsx) and nothing to fill in here. What the agent proposes stands in
// the same list until the person keeps it. Build (build.tsx) begins with these.

import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { called, runsOn, saysOf, streams } from '../shared/members.ts';
import { BuildButton } from './build.tsx';
import { useAsked } from './keys.tsx';
import type { Told } from './live.ts';
import { openMember, openedMember, usePlace, useSide } from './side.ts';
import { changeTeam, invitationsGiven, teamRefused, useTeam, whoIs } from './teamstate.ts';

const initials = (name: string) => {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return (words.length > 1 ? words[0]![0]! + words.at(-1)![0]! : (words[0] ?? '?').slice(0, 2)).toUpperCase();
};

export function TeamView({ told, connect }: { told: Told; connect: () => void }) {
  useSide();
  const team = useTeam(told);
  const holder = useRef<HTMLDivElement>(null);
  const state = told.session?.state;
  const open = openedMember();
  const { as, label } = whoIs(told);
  const programs = told.making?.programs ?? null;
  const names = new Map(streams(told.making?.board ?? null).map((one) => [one.label, one.name]));
  usePlace('team', () => 'the team');
  const inFront = () => Boolean(holder.current?.offsetParent);
  const started = Boolean(state?.building);
  useAsked('team-add', () => inFront() && !started && openMember('new'));
  if (!state) return null;
  const proposed = team.members.filter((one) => one.proposed);
  const listens = told.working ? 'Working' : told.listening ? 'Listening' : 'Inactive';
  const you = told.profile?.name || 'You';
  return (
    <div class="team" ref={holder}>
      <div class="plan-bar">
        <div class="spec-title">Team</div>
        <div class="plan-tools">
          {!started && (
            <button class="mg-button" onClick={() => openMember('new')} data-tip="Another agent on the team" data-tip-key="A">
              Add member
            </button>
          )}
          <BuildButton told={told} />
        </div>
      </div>
      <div class="team-body">
        {teamRefused() && (
          <p class="error" role="alert">
            {teamRefused()}
          </p>
        )}
        <Invitations told={told} />
        {proposed.length > 0 && (
          <p class="team-proposed dim">
            {as?.name ?? 'Your agent'} proposes {proposed.length} more. They join as you keep them, and Build begins with those you have kept.
          </p>
        )}
        <ul class="team-list" aria-label="Who is on the team">
          <Row id="you" name={you} meta="Owner" says="Decides and approves." open={open} />
          {team.members.map((one) => {
            const name = called(one, as, names);
            if (one.interviewer && !as)
              return (
                <Row key={one.name} id={one.name} name="Your agent" says="No agent is connected." open={open}>
                  <button class="mg-button" onClick={connect}>
                    Connect agent
                  </button>
                </Row>
              );
            return (
              <Row key={one.name} id={one.name} name={name} meta={runsOn(one, as, programs, label)} says={saysOf(one, names)} open={open} state={one.interviewer ? listens : one.proposed ? 'Proposed' : ''} lit={Boolean(one.interviewer && listens !== 'Inactive')} isNew={one.proposed}>
                {one.proposed && !started && (
                  <>
                    <button class="mg-button" onClick={() => changeTeam(team, { ...team, members: team.members.map((each) => (each === one ? { ...one, proposed: undefined } : each)) })} aria-label={`Keep ${name}`}>
                      Keep
                    </button>
                    <button class="mg-button quiet" onClick={() => changeTeam(team, { ...team, members: team.members.filter((each) => each !== one) })} aria-label={`Remove ${name}`}>
                      Remove
                    </button>
                  </>
                )}
              </Row>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Row({ id, name, meta, says, state = '', lit = false, isNew = false, open, children }: { id: string; name: string; meta?: string; says: string; state?: string; lit?: boolean; isNew?: boolean; open: string | null; children?: ComponentChildren }) {
  return (
    <li class={`team-row ${isNew ? 'is-new' : ''} ${open === id ? 'is-open' : ''}`} data-member={id}>
      <span class="team-face" aria-hidden="true">
        {initials(name)}
      </span>
      <div class="team-who">
        <p class="team-name">
          <strong>{name}</strong>
          {meta && <span class="dim">{meta}</span>}
        </p>
        <p class="dim">{says}</p>
      </div>
      {state && (
        <span class="team-state dim">
          <span class={`team-dot ${lit ? 'is-lit' : ''}`} aria-hidden="true" />
          {state}
        </span>
      )}
      {children}
      <button class="mg-button" aria-label={`${name}: details`} aria-expanded={open === id} onClick={() => openMember(open === id ? null : id)}>
        Details
      </button>
    </li>
  );
}

/** The invitations of the agents the person brings, shown once, as Build gave them. */
function Invitations({ told }: { told: Told }) {
  const given = invitationsGiven();
  if (!given.length) return null;
  return (
    <div class="plan-notice team-invites" role="status">
      <strong>Invitations for your own agents, shown this once.</strong>
      <p>Each is a password, good for a day. Paste it to that agent's program, which joins with it:</p>
      {given.map((one) => (
        <pre key={one.name} class="code">{`${told.making?.mw ?? 'mw'} agent join --url ${told.making?.factory ?? "<Mythwright's address>"}  # as ${one.name}; the invitation on standard input:\n${one.invitation}`}</pre>
      ))}
    </div>
  );
}
