// What is half written to the agent, kept once for the two places it may be written (argofab-88): the Chat view, and
// the drawer beside another view. Each has a composer of its own, which takes the words kept as it comes into sight; the
// choices pressed on the question open are the same in both at once. Kept while the page is open.

import { useEffect, useState } from 'preact/hooks';
import type { RefObject } from 'preact';

/** What is written with no question open. */
export const TALK = 'talk';

// Each interview's are its own: two have a first question of the same id.
let session = '';
export const draftsOf = (id: string) => void (session = id);
const own = (key: string) => `${session} ${key}`;

const words = new Map<string, string>();
const picks = new Map<string, string[]>();
const heard = new Set<() => void>();

/** What was written in the list of changes the drawer had once and never sent: said to nobody, it is in the box. */
function listed(): void {
  const key = `panel.changes:${session}`;
  const kept = localStorage.getItem(key);
  if (!kept) return;
  localStorage.removeItem(key);
  try {
    const { items = [], text = '' } = JSON.parse(kept) as { items?: { text: string; files?: { name: string }[] }[]; text?: string };
    const lines = [...items.map((one) => [one.text, one.files?.length ? `(${one.files.map((file) => file.name).join(', ')})` : ''].filter(Boolean).join(' ')), text.trim()];
    keepWords(TALK, [words.get(own(TALK)) ?? '', ...lines].filter(Boolean).join('\n'));
  } catch {
    // Not a list: nothing was written in it.
  }
}

/** The words half written under a question, or to the agent with none open (`talk`). */
export const wordsOf = (key: string) => {
  if (key === TALK && session) listed();
  return words.get(own(key)) ?? '';
};
export const keepWords = (key: string, text: string) => void (text ? words.set(own(key), text) : words.delete(own(key)));

/** The choices pressed on a question and not sent. */
export function usePicks(key: string | null, first: readonly string[]): [string[], (next: (was: string[]) => string[]) => void] {
  const [mine, setMine] = useState<string[]>([...first]);
  const [, again] = useState(0);
  useEffect(() => {
    const one = () => again((n) => n + 1);
    heard.add(one);
    return () => void heard.delete(one);
  }, []);
  if (key === null) return [mine, setMine];
  return [
    picks.get(own(key)) ?? [],
    (next) => {
      const now = next(picks.get(own(key)) ?? []);
      if (now.length) picks.set(own(key), now);
      else picks.delete(own(key));
      heard.forEach((one) => one());
    },
  ];
}

/** A composer's field given the words kept as it comes into sight: typed into it, so what is attached to it stays. */
export function useWordsKept(holder: RefObject<HTMLElement | null>, key: string, shown: boolean): void {
  useEffect(() => {
    const field = shown ? holder.current?.querySelector<HTMLTextAreaElement>('.mg-composer-field') : null;
    if (!field || field.value === wordsOf(key)) return;
    field.value = wordsOf(key);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }, [key, shown]);
}
