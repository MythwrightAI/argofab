/**
 * A model's name as the line shows it beside its agent: the words it shares with the start of the agent's name are not
 * said twice (an agent called "Acme Code" on "Acme Swift 2" reads "Acme Code Swift 2"). The whole name stays the
 * value sent and the screen reader's.
 */
export function shortModel(agent: string, model: string): string {
  const first = agent.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  const words = model.trim().split(/\s+/);
  return words.length > 1 && first && words[0]!.toLowerCase() === first ? words.slice(1).join(' ') : model;
}
