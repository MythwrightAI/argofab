// Chat's stage once the spec is approved and no question is open (argofab-128): where the build stands, in the words of
// shared/after.ts, with Build (then Stop, or Start) and the way to the Plan. The field under it is the one before
// approval: the interview goes on over the team, the plan and the setup, and what is written reaches the agent.

import { afterApproval } from '../shared/after.ts';
import { goingOn, GoOnButton } from './build.tsx';
import { BuildButton } from './build.tsx';
import type { Told } from './live.ts';
import { choose } from './views.ts';

export function AfterApproval({ told }: { told: Told }) {
  const making = told.making;
  const now = afterApproval({ board: making?.board ?? null, error: making?.error ?? null, building: Boolean(told.session?.state.building), work: told.work?.build ?? null, waits: goingOn(told) });
  return (
    <div class="status">
      <h1 class="stage-title">{now.title}</h1>
      <p class="stage-sub">{now.sub}</p>
      {(now.build || (now.plan && making)) && (
        <div class="card-actions start">
          {now.goOn && <GoOnButton told={told} />}
          {now.build && <BuildButton told={told} bare />}
          {now.plan && making && (
            <button class="mg-button" onClick={() => choose('plan')}>
              Show the plan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
