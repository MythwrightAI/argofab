// What was said between the person and their agent, in order (argofab-88): the drawer beside a view draws it as a list
// of messages, the Chat view as its slides; both read the one session. Plain values and pure functions.

import type { Attached, Entry, Folded } from './said.ts';

export interface Line {
  seq: number;
  at: string;
  who: 'person' | 'agent';
  text: string;
  files?: Attached[];
  /** Changes asked for, whose line says what became of them. */
  changes?: true;
}

const bullets = (items: readonly string[]) => items.map((one) => `- ${one}`).join('\n');
const given = (one: { chosen: readonly string[]; text: string }) => [one.chosen.join('; '), one.text].filter(Boolean).join('\n\n');

/** The conversation so far: no message taken back, and not the question open now, which is drawn under it to answer. */
export function conversation(entries: readonly Entry[], state: Pick<Folded, 'questions' | 'open' | 'unsaid'>): Line[] {
  const asked = (id: string) => state.questions.find((one) => one.id === id)?.question ?? '';
  return entries.flatMap((one): Line[] => {
    const line = (who: Line['who'], text: string, more: Partial<Line> = {}): Line[] => [{ seq: one.seq, at: one.at, who, text, ...('files' in one && one.files?.length ? { files: one.files } : {}), ...more }];
    switch (one.kind) {
      case 'brief':
        return line('person', one.text);
      case 'rebrief':
        return line('person', `I changed what I want to build:\n\n${one.text}`);
      case 'ask':
        return state.open?.id === one.id ? [] : line('agent', asked(one.id) || one.question);
      case 'answer':
        return line('person', given(one) || (one.skipped ? 'Skipped.' : 'See what is attached.'));
      case 'revise':
        return line('person', `I changed my answer to “${asked(one.question)}”:\n\n${given(one)}`);
      case 'message':
        return line('person', one.text || 'See what is attached.');
      case 'say':
        return one.id && state.unsaid.includes(one.id) ? [] : line('agent', one.text);
      case 'changes':
        return line('person', `Changes to ask for:\n\n${bullets(one.items?.length ? one.items : [one.text])}`, { changes: true });
      case 'spec':
        return line('agent', `The spec is written, version ${one.version}.`);
      case 'prototype':
        return line('agent', `The prototype is made, version ${one.version}.`);
      case 'approved':
        return line('person', 'Approved.');
      default:
        return [];
    }
  });
}
