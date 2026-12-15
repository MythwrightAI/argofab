// The interview's steps as a vertical bar down the left of the Spec and the Interview: numbered, ticked when done,
// the step the interview is at marked, and in the spec the section in view marked as it scrolls. A step jumps to what
// it fed: its section of the spec, or where it began in what was said. One with a question asked again is marked
// reopened. With the keyboard, up and down move through the steps and Enter jumps; ← and → are the slides'. On a phone
// it folds into one "Step 3 of 7" control. It is a compact view of the session's Steps table (stepstable.tsx), which
// opens from it with "Edit objectives".
//
// It is moon glass's Outline drawn as a step rail (its decision 0073, the demo's Rail): the groups (shared/groups.ts)
// are `section` lines with how far each has come ("7 of 7"), Initial setup (the initial instructions, the agent's
// objectives, Edit objectives) and Build setup (those every interview ends with); an objective a line with its mark
// and its states at once (`done`, `now`, `in-view`, `later`, `reopened`, `new`, `fixed`); Edit objectives an `action`
// line with its key, T. A heading folds and unfolds its group on any click, Enter or Space, and ← and → on it; ← and →
// on a line are left to the slides (`sideKeys="branches"`). The keyboard lands on the line in view (`cursor`), never
// filled for it, the focus ring alone (`cursorMark="ring"`); every line on the column's one edge (`indent="none"`); and
// a folded heading shows a dot while the slide in view is inside it (`current`), said in the column's words
// (`insideSaid`). At approval Initial setup folds itself once; after that each stays as the person leaves it, kept per
// session (`expanded`).

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Folded } from '../shared/session.ts';
import { DEFAULT_STEPS, stepIndex } from '../shared/steps.ts';
import { countOf, groupsOf, SETUP_GROUP } from '../shared/groups.ts';
import { Outline } from '../../moonglass/src/preact/index.ts';
import type { OutlineNode, OutlineSource } from '../../moonglass/src/preact/index.ts';
import { ask } from './keys.tsx';
import { sayColumn } from './golden.ts';

/** Told when a session's folds change, so every bar drawing that session (the interview's, the spec's) shows them. */
const foldsHeard = new Set<() => void>();

/** The groups folded in a session, kept in this browser; and whether Initial setup has folded itself at approval. */
function useFolds(session: string, approved: boolean): [ReadonlySet<string>, (folded: readonly string[]) => void] {
  const key = `panel.folds.${session}`;
  const read = (): { folded: string[]; auto: boolean } => {
    try {
      const kept = JSON.parse(localStorage.getItem(key) ?? '') as { folded?: unknown; auto?: unknown };
      return { folded: Array.isArray(kept.folded) ? kept.folded.map(String) : [], auto: kept.auto === true };
    } catch {
      return { folded: [], auto: false };
    }
  };
  const [, again] = useState(0);
  useEffect(() => {
    const heard = () => again((n) => n + 1);
    foldsHeard.add(heard);
    return () => void foldsHeard.delete(heard);
  }, []);
  const keep = (next: { folded: string[]; auto: boolean }) => {
    localStorage.setItem(key, JSON.stringify(next));
    foldsHeard.forEach((one) => one());
  };
  // Approved: Initial setup folds itself, once; unfolded again by the person, it stays open.
  useEffect(() => {
    const now = read();
    if (approved && !now.auto) keep({ folded: [...new Set([...now.folded, SETUP_GROUP])], auto: true });
  }, [approved, key]);
  return [new Set(read().folded), (folded) => keep({ ...read(), folded: [...new Set(folded)] })];
}

/** A section line's id for a group, and the group of one. */
const GROUP = 'group:';
const groupLine = (group: string) => `${GROUP}${group}`;

export function StepRail({ state, viewing, jump, label, start = false, head, foot, session = '', held = false }: { state: Folded; viewing?: string | null; jump: (step: string) => void; label: string; start?: boolean; head?: ComponentChildren; foot?: ComponentChildren; session?: string; held?: boolean }) {
  const bar = useRef<HTMLElement>(null);
  const finished = state.phase === 'approved';
  const [folded, setFolded] = useFolds(session, finished);
  // Objectives there as the bar first drew stand still; one added after (the agent's revision, or the person's) comes
  // in quietly where it belongs. One taken away simply leaves.
  const first = useRef<Set<string> | null>(null);
  // The first list the bar shows is its start, even where it came after the bar mounted with none.
  if (!first.current || (first.current.size === 0 && state.steps?.length)) first.current = new Set((state.steps ?? []).map((one) => one.id));
  // A server from before steps were the person's sends none: the defaults stand in.
  const steps = state.steps ?? DEFAULT_STEPS;
  const at = stepIndex(state.step, steps);
  const groups = groupsOf(steps, start && state.brief !== null);
  // The slide in view: the one gone to, else where the interview stands. The keyboard lands on its line, and a folded
  // heading holding it shows a dot.
  const seen = viewing ?? null;
  const want = seen ?? state.step;
  // One stop in the Tab order: the line in view where it shows, else its folded group's heading, else the first.
  const shows = (id: string) => groups.some((group) => group.lines.includes(id) && !folded.has(group.id));
  const stop = shows(want) ? want : groupLine(groups.find((group) => group.lines.includes(want))?.id ?? groups[0]?.id ?? SETUP_GROUP);
  // Where the person moved the keyboard since: theirs until the slide in view changes (a group folded or unfolded
  // leaves it where it is), then the stop again.
  const [moved, setMoved] = useState<{ id: string | null; under: string } | null>(null);
  const cursor = moved && moved.under === want ? moved.id : stop;
  // The keyboard follows the slide in view: an objective clicked keeps the keyboard, and moving on by the keys would
  // leave its line lit beside the new one's; it goes to the one in view instead, so one is ever highlighted.
  useEffect(() => {
    const had = document.activeElement;
    if (!seen || !bar.current || !(had instanceof HTMLElement) || !bar.current.contains(had)) return;
    const line = had.closest<HTMLElement>('.mg-outline-line');
    if (!line || line.dataset.kind || line.dataset.line === seen) return;
    bar.current.querySelector<HTMLElement>(`.mg-outline-line[data-line="${CSS.escape(seen)}"]`)?.focus({ preventScroll: true });
  }, [seen]);
  // The drawer that holds the bar (folded) gives the keyboard to the one in view as it opens (`data-autofocus`).
  useLayoutEffect(() => {
    for (const one of bar.current?.querySelectorAll<HTMLElement>('.mg-outline-line') ?? []) {
      if (seen && one.dataset.line === seen) one.dataset.autofocus = '';
      else delete one.dataset.autofocus;
    }
  });
  // Its width said for the views' pill under Golden ratio (golden.ts, decision 0039).
  useLayoutEffect(() => sayColumn(bar.current), [steps.length > 0]);
  // No objectives yet (before the person's first answer, until the agent proposes some): the column's head and foot
  // alone, where it has them; else no bar.
  if (!steps.length) {
    return head || foot ? (
      <nav class="steprail" aria-label={label} ref={bar}>
        {head}
        {foot}
      </nav>
    ) : null;
  }
  // Approved, the interview's own objectives are done; those it ends with (fixed) go on from there. The initial
  // instructions are done once said (not while they wait for the agent).
  const isDone = (line: string) => {
    if (line === 'start') return state.brief !== null && !held;
    const index = steps.findIndex((one) => one.id === line);
    const step = steps[index];
    if (!step) return false;
    return (finished && !step.fixed) || (index !== at && (state.done ?? []).includes(step.id));
  };
  // Each line's mark (✓, its number), drawn where a twist stands and said to no screen reader (moon glass's
  // `marks="drawn"`): what it says is in the line's note, as it was on the buttons the lines were.
  const lineOf = (line: string): OutlineNode => {
    if (line === 'start') {
      const done = isDone('start');
      return { id: 'start', name: 'Initial instructions', mark: done ? '✓' : '', state: [...(done ? ['done'] : []), ...(seen === 'start' ? ['in-view'] : [])], note: done ? 'sent' : undefined };
    }
    if (line === 'edit') return { id: 'edit', name: 'Edit objectives', line: 'action', keys: 'T' };
    const stepAt = steps.findIndex((one) => one.id === line);
    const step = steps[stepAt]!;
    const over = finished && !step.fixed;
    const done = isDone(line);
    // Reopened: a question under it asked again after the person changed an earlier answer.
    const reopened = !over && (state.reopened ?? []).includes(step.id);
    const now = stepAt === at && !over;
    // The objectives every interview ends with: dim until the spec is approved.
    const later = step.fixed && !finished;
    const states = [done && 'done', reopened && 'reopened', now && 'now', seen === step.id && 'in-view', !first.current!.has(step.id) && 'new', step.fixed && 'fixed', later && 'later'].filter((one): one is string => Boolean(one));
    const said = [done && 'done', now && 'where the interview is', later && 'once the spec is approved'].filter(Boolean).join(', ');
    return { id: step.id, name: step.name, mark: done ? '✓' : String(stepAt + 1), state: states, note: said || undefined, tag: reopened ? 'reopened' : undefined };
  };
  const nodes: OutlineNode[] = groups.map((group) => {
    const count = countOf(group, isDone);
    return { id: groupLine(group.id), name: group.name, line: 'section', count: `${count.done} of ${count.of}`, children: group.lines.map(lineOf) };
  });
  const source: OutlineSource = { nodes: () => nodes };
  const expanded = groups.filter((group) => !folded.has(group.id)).map((group) => groupLine(group.id));
  // A fold keeps the keyboard where it is (on the heading), though the stop moves with what now shows.
  const keep = () => setMoved((was) => (was && was.under === want ? was : { id: cursor, under: want }));
  const fold = (groupsFolded: string[]) => {
    keep();
    setFolded(groupsFolded);
  };
  const toggle = (id: string) => {
    const group = id.slice(GROUP.length);
    fold(folded.has(group) ? [...folded].filter((one) => one !== group) : [...folded, group]);
  };
  return (
    <nav class="steprail" aria-label={label} ref={bar}>
      {head}
      <div
        class="steprail-lines"
        onKeyDown={(event) => {
          // Space on a line does what Enter does, as it did on the buttons the lines were.
          const line = (event.target as HTMLElement).closest<HTMLElement>('.mg-outline-line');
          if (event.key !== ' ' || !line?.dataset.line || event.altKey || event.ctrlKey || event.metaKey) return;
          event.preventDefault();
          const id = line.dataset.line;
          if (id.startsWith(GROUP)) toggle(id);
          else if (id === 'edit') ask('steps');
          else jump(id);
        }}
      >
        <Outline
          source={source}
          label={label}
          show={{ tools: false, pinned: false, recents: false }}
          expanded={expanded}
          onExpanded={(open) => fold(groups.filter((group) => !open.includes(groupLine(group.id))).map((group) => group.id))}
          current={want}
          cursor={cursor}
          onCursor={(id) => setMoved({ id, under: want })}
          sideKeys="branches"
          branchClick="toggle"
          marks="drawn"
          indent="none"
          cursorMark="ring"
          insideSaid="The slide in view is in it"
          onOpen={(node) => (node.id.startsWith(GROUP) ? toggle(node.id) : jump(node.id))}
          onAction={() => ask('steps')}
        />
      </div>
      <label class="steprail-compact">
        <span>
          Objective {Math.min(at + 1, steps.length)} of {steps.length}
        </span>
        <select value={viewing ?? state.step} onChange={(event) => jump((event.target as HTMLSelectElement).value)} aria-label={`${label}: jump to a step`}>
          {steps.map((step, index) => (
            <option key={step.id} value={step.id}>
              {index + 1}. {step.name}
              {(finished && !step.fixed) || (index !== at && (state.done ?? []).includes(step.id)) ? ' ✓' : ''}
            </option>
          ))}
        </select>
        <button type="button" class="mg-button quiet" onClick={() => ask('steps')}>
          Edit
        </button>
      </label>
      {foot}
    </nav>
  );
}
