// The agent over the person's Send: its name and the model it runs on, as it said them (never guessed), with its dot,
// small and quiet, right-aligned over the field, on each screen with a composer. The dot is lit while the agent
// listens (a `wait` held open, or within the grace after one); grey and "(inactive)" while it does not, with when it
// last listened in its title. Nothing while no agent is connected (Connect agent stands in Send's place then).

import { useTold } from './live.ts';

/** How long ago, as a person says it: "just now", "12 min ago", "3 h ago", "2 days ago". */
export function ago(at: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(at)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / (24 * 60))} days ago`;
}

export function AgentLine() {
  const told = useTold();
  const agent = told?.agent;
  if (!agent) return null;
  const listening = Boolean(told?.listening);
  const said = listening ? 'Your agent is listening' : agent.lastListening ? `Inactive, last listening ${ago(agent.lastListening, Date.now())}` : 'Inactive: not listening yet';
  return (
    <p class={`agent-line ${listening ? 'is-listening' : ''}`} title={said}>
      <span class="dot" role="img" aria-label={said} title={said} />
      <span class="agent-line-name">{agent.name}</span>
      {agent.model && (
        <>
          {' '}
          <span class="agent-line-model">{agent.model}</span>
        </>
      )}
      {!listening && (
        <>
          {' '}
          <span class="agent-line-state">(inactive)</span>
        </>
      )}
    </p>
  );
}
