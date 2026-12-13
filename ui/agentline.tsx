// The agent over the person's Send: its name and the model it runs on, as it said them (never guessed), with its dot,
// small and quiet, right-aligned over the field, on each screen with a composer. Nothing while no agent is connected
// (Connect agent stands in Send's place then).

import { useTold } from './live.ts';

export function AgentLine() {
  const told = useTold();
  const agent = told?.agent;
  if (!agent) return null;
  return (
    <p class={`agent-line ${told?.waiting ? 'is-waiting' : ''}`} title={`Connected ${new Date(agent.joined).toLocaleString()}`}>
      <span class="dot" aria-hidden="true" />
      <span class="agent-line-name">{agent.name}</span>
      {agent.model && (
        <>
          {' '}
          <span class="agent-line-model">{agent.model}</span>
        </>
      )}
    </p>
  );
}
