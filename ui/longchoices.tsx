// A question's choices where they are many, or stand under headings (argofab-14): moon glass's long choice list, in the
// place of the panel's tiles, on the stage, in the drawer beside another view and on a past question's slide. Headings,
// a group folded past a few, the box to find one and the arrows are the list's own; what a press comes to is the
// question's (`useAnswer`): several, or with Shift or Ctrl one more. What is chosen is said in a line over the list, for
// a choice taken may be folded away again, or below what is in sight.

import { useMemo, useRef } from 'preact/hooks';
import { ChoiceList } from '../../moonglass/src/preact/index.ts';
import { chosenSaid } from '../shared/choices.ts';
import { typesText } from '../../moonglass/src/core/keyboard.ts';
import type { Question } from '../shared/session.ts';

// Escape blurs an empty composer. If it actually let go (no popup consumed Escape),
// put the keyboard on the choices so a number works immediately.
export function answerKeys(event: KeyboardEvent, connect: (event: KeyboardEvent) => void, choices: HTMLElement | null) {
  connect(event);
  if (event.key !== 'Escape' || event.isComposing || !(event.target instanceof HTMLTextAreaElement) || event.target.value) return;
  const field = event.target;
  const move = () => {
    const chosen = choices?.querySelector<HTMLElement>(`${CHOICE}[aria-checked="true"]`);
    (chosen ?? choices?.querySelector<HTMLElement>(CHOICE))?.focus();
  };
  field.addEventListener('blur', move, { once: true });
  setTimeout(() => field.removeEventListener('blur', move), 0);
}

/** Any choice of a question, a tile or one of the long list's: what takes the keyboard as the question comes. */
export const CHOICE = ':is(.option, .mg-choice-pill)';

interface LongChoicesProps {
  question: Question;
  chosen: readonly string[];
  several: boolean;
  /** A choice pressed, and whether beside those chosen already; none for a past question, which is only read. */
  onChoose?: (option: string, add: boolean) => void;
  /** Where one was asked for and more may be taken (argofab-75): whether they are. */
  onSeveral?: (on: boolean) => void;
  disabled?: boolean;
}

export function LongChoices({ question, chosen, several, onChoose, onSeveral, disabled = false }: LongChoicesProps) {
  const choices = useMemo(() => question.options.map((one) => ({ id: one, name: one, group: question.groups?.find((group) => group.choices.includes(one))?.name })), [question.options, question.groups]);
  // The list says which was pressed, not with which keys held.
  const add = useRef(false);
  const said = chosenSaid(question, chosen) || (onChoose ? (several ? 'Choose any that apply.' : 'Choose one.') : '');
  return (
    <div class={`long-choices ${onChoose ? '' : 'is-past'}`} onClickCapture={(event) => void (add.current = event.shiftKey || event.ctrlKey || event.metaKey)}>
      {(said || onSeveral) && (
        <div class="card-hint long-said">
          <span>{said}</span>
          {onSeveral && (
            <button type="button" class="card-hint card-more" aria-pressed={several} onClick={() => onSeveral(!several)} data-tip={several ? 'Back to one answer' : 'Or hold Shift as you press a choice or its number'}>
              {several ? 'Pick one only' : 'Pick more than one'}
            </button>
          )}
        </div>
      )}
      <ChoiceList
        key={question.id}
        label={question.question}
        choices={choices}
        chosen={chosen}
        many={several}
        disabled={disabled || !onChoose}
        onChange={(_, pressed) => {
          onChoose?.(pressed, add.current);
          add.current = false;
        }}
      />
    </div>
  );
}

/**
 * The keys of a question whose choices are a long list, from anywhere on it: a number presses the choice that shows it,
 * with Shift beside those chosen; Enter on a choice sends what is chosen. Whether it was the list's to take, so nothing
 * else of the question's takes it too.
 */
export function longKeys(event: KeyboardEvent, at: HTMLElement | null, chosen: readonly string[], choose: (option: string, add: boolean) => void, submit: () => void): boolean {
  const list = at?.querySelector('.long-choices');
  const on = event.target as Element;
  if (!list || event.ctrlKey || event.metaKey || event.altKey) return false;
  if (event.defaultPrevented) return list.contains(on);
  if (typesText(on)) return false;
  const digit = /^[0-9]$/.test(event.key) ? event.key : event.shiftKey ? (/^Digit([0-9])$/.exec(event.code)?.[1] ?? null) : null;
  if (digit !== null) {
    const pill = list.querySelector<HTMLElement>(`.mg-choice-pill[data-at="${digit === '0' ? 9 : Number(digit) - 1}"]`);
    if (!pill) return true;
    event.preventDefault();
    choose(pill.dataset.choice!, event.shiftKey);
    pill.focus({ preventScroll: true });
    return true;
  }
  if (event.key === 'Enter' && !event.shiftKey && on.classList.contains('mg-choice-pill') && chosen.length) {
    event.preventDefault();
    submit();
    return true;
  }
  return false;
}
