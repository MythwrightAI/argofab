// Every action in the panel has a key (decision 0016), registered here as moon glass commands so the palette lists
// them with their keys, and the shortcuts sheet on `?` shows them all, with the keys that act within one place (a
// question, the steps, the views). A command that does nothing where it is pressed says so, and
// the next binding of its keys is tried.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { allDone, goingOn } from './build.tsx';
import type { MoonGlass } from '../../moonglass/src/core/app.ts';
import type { Binding } from '../../moonglass/src/core/commands.ts';
import { isListed, keysOf } from '../../moonglass/src/core/commands.ts';
import { TABLE_BINDINGS, tableKeysSaid } from '../../moonglass/src/core/cells.ts';
import { mac } from '../../moonglass/src/preact/index.ts';
import { now } from './live.ts';
import { typesText } from '../../moonglass/src/core/keyboard.ts';
import { chatShown } from './side.ts';
import type { ViewId } from './views.ts';
import { choose, chosenView } from './views.ts';
import { goAlong } from './along.ts';
import { toggleAnimations } from './motion.ts';

/** Something a key asks of a component that holds the state for it (a form, the instructions). */
export type Asked = 'chat' | 'connect' | 'edit' | 'approve' | 'copy' | 'invite' | 'keys' | 'say' | 'steps' | 'comment' | 'plan-board' | 'plan-graph' | 'plan-add' | 'plan-filter' | 'plan-kinds' | 'plan-start' | 'team-add' | 'team-start' | 'setup-add' | 'setup-save' | 'plan-rename' | 'plan-forget' | 'plan-checkpoint' | 'plan-levels' | 'interviews' | 'new' | 'help' | 'switch' | 'run' | 'simulation' | 'tries' | 'start-over' | 'save-file' | 'leave-file' | 'preview' | 'work' | 'go-on';

export function ask(what: Asked): void {
  window.dispatchEvent(new CustomEvent<Asked>('wizard', { detail: what }));
}

/** Hears what a key asks, for as long as the component lives. */
export function useAsked(what: Asked, act: () => void): void {
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    const heard = (event: Event) => (event as CustomEvent<Asked>).detail === what && latest.current();
    window.addEventListener('wizard', heard);
    return () => window.removeEventListener('wizard', heard);
  }, [what]);
}

export interface Actions {
  /** Where the page stands: connect, or a session to interview. */
  connecting: () => boolean;
  fresh: () => void;
  disconnect: () => void;
  reconnect: () => void;
}

/** Whether a key goes to what has the keyboard rather than to a command: text typed (moon glass's one rule, `typesText`,
 *  so a box ticked or a slider moved leaves the one-letter keys heard, argofab-133), or a list chosen from by typing. */
const typing = () => {
  const at = document.activeElement;
  return typesText(at) || at?.tagName === 'SELECT';
};
const later = (work: () => void) => requestAnimationFrame(() => requestAnimationFrame(work));

/** The keys that act in one place only, for the sheet: they are heard by that place, not the keymap. */
const IN_PLACE: [string, [string, string][]][] = [
  [
    'Answering a question',
    [
      ['1 … 9, 0', 'Select a choice, 0 the tenth (again to clear it)'],
      ['↑ ↓ ← →', 'Move between the choices (← → where they stand in columns)'],
      ['Enter', 'Send your answer: the choices and your words (in the field, or on a choice)'],
      ['Shift+Enter', 'A new line in your own words'],
      ['Alt+Shift+S', 'Skip the question'],
    ],
  ],

  [
    "The interview's slides",
    [
      ['← →', 'The objective before or after (with the field empty or not focused)'],
      ['Esc', 'Back to the current question'],
    ],
  ],
  [
    'The objectives bar',
    [
      ['↑ ↓', 'Move through the objectives'],
      ['Enter', 'Jump to what it fed'],
    ],
  ],
  [
    'The objectives table',
    [
      // moon glass's table keys, as its table hears them (Enter or typing edits, Enter saves and goes down, Tab across).
      ...tableKeysSaid(TABLE_BINDINGS, mac)
        .filter((one) => one.name !== 'Tick or untick a checkbox cell')
        .map((one): [string, string] => [one.keys.join(' '), one.editing ? `${one.name} (editing)` : one.name]),
      ['Alt+↑ Alt+↓', 'Move the row up or down (or drag it)'],
      ['Delete', 'Take the row away'],
      ['Esc', 'Close the table (when no cell is being edited)'],
    ],
  ],
  [
    'The plan',
    [
      ['Enter', 'Open the card chosen, to edit it'],
      ['Alt+← Alt+→', 'Move the card chosen to the column before or after (the board)'],
      ['Drag a card onto another', 'Make that one wait on it (the graph)'],
      ['Shift and a drag', 'Make the card a part of the other, or of a level dropped on its crumb'],
      ['Enter, a double click', 'Go into a card\'s parts (the levels); on a card with none, open it'],
      ['Backspace, Esc', 'Go up a level'],
      ['← → ↑ ↓', 'From card to card of the level'],
      [mac ? '⌘+Enter' : 'Ctrl+Enter', 'Save the card being edited'],
    ],
  ],
  [
    'Chat beside a view',
    [
      ['Enter', 'Send it to your agent, with what is in front'],
      ['Shift+Enter', 'A new line'],
      [mac ? '⌥+M' : 'Alt+M', 'Point at a spot or an area of the prototype'],
      ['Esc', 'Shut it'],
    ],
  ],
];

export function wireKeys(app: MoonGlass, actions: Actions): void {
  const state = () => now()?.session?.state;
  const view = (id: ViewId, available: () => boolean) => () => {
    if (actions.connecting() || !available()) return false;
    choose(id);
    later(() => document.querySelector<HTMLElement>(`#seg-${id}`)?.focus());
  };
  app.contexts.add({ id: 'connect', name: 'Connecting your agent', depth: 2, applies: () => actions.connecting() });
  const add = (id: string, name: string, run: () => boolean | void, shown?: () => boolean) => app.commands.add({ id, name, run, shown });
  // Switching views means something only once there is a spec or a prototype; until then the keys do nothing and the
  // ? sheet and the palette leave them out.
  const switching = () => !actions.connecting() && Boolean(state()?.spec || state()?.prototype);

  add('keys.show', 'Show the keyboard shortcuts', () => ask('keys'));
  add('say.open', 'Write to your agent (the composer)', () => {
    if (actions.connecting()) return false;
    // Where the chat is open beside the view, its box; else the Chat view's.
    if (chatShown()) return void later(() => document.querySelector<HTMLElement>('.side-box .mg-composer-field')?.focus());
    choose('interview');
    later(() => document.querySelector<HTMLElement>('.pane:not([hidden]) .slides-foot .mg-composer-field')?.focus());
  });
  add('motion.toggle', 'Turn off animations (or on again)', () => toggleAnimations());
  add(
    'answers.edit',
    'Edit an earlier answer',
    () => {
      if (actions.connecting() || state()?.brief == null) return false;
      choose('interview');
      later(() => ask('edit'));
    },
    () => state()?.brief != null,
  );
  add(
    'steps.edit',
    'Edit the objectives',
    () => {
      if (actions.connecting() || !state()?.steps.length) return false;
      ask('steps');
    },
    () => Boolean(state()?.steps.length),
  );
  add('steps.focus', 'Go to the objectives bar', () => {
    if (actions.connecting()) return false;
    later(() => document.querySelector<HTMLElement>('.pane:not([hidden]) .steprail .mg-outline-line[tabindex="0"]')?.focus());
  });
  add('view.interview', 'Show the instructions', view('interview', switching), switching);
  add('view.spec', 'Show the design', view('spec', () => Boolean(state()?.spec)), () => switching() && Boolean(state()?.spec));
  add('view.prototype', 'Show the prototype', view('prototype', () => Boolean(state()?.prototype)), () => switching() && Boolean(state()?.prototype));
  const developing = () => switching() && Boolean(now()?.profile?.developer);
  add('view.devtools', 'Show the developer tools: what runs the interview under the hood', view('devtools', developing), developing);
  const planning = () => !actions.connecting() && Boolean(now()?.making);
  const inPlan = () => planning() && chosenView() === 'plan';
  add('view.plan', 'Show the plan', view('plan', planning), planning);
  add('plan.board', 'Show the plan as a board', () => (typing() || !inPlan() ? false : ask('plan-board')), planning);
  add('plan.graph', 'Show the plan as a graph from start to finish', () => (typing() || !inPlan() ? false : ask('plan-graph')), planning);
  add('plan.levels', 'Show the plan in levels, to go into each card\'s parts', () => (typing() || !inPlan() ? false : ask('plan-levels')), planning);
  add('plan.start', 'Show what can start now on the plan\'s graph, at a size to read', () => (typing() || !inPlan() ? false : ask('plan-start')), planning);
  add('plan.add', 'Add a card to the plan', () => (typing() || !inPlan() || !now()?.making?.board ? false : ask('plan-add')), planning);
  add('plan.rename', 'Rename the project after the application, as the plan names it', () => (typing() || !inPlan() ? false : ask('plan-rename')), () => planning() && Boolean(state()?.naming && state()?.project && state()!.naming!.name !== state()!.project));
  add('plan.forget', 'Forget the draft project, into Mythwright\'s Trash', () => (typing() || !inPlan() ? false : ask('plan-forget')), () => planning() && Boolean(state()?.project && !state()?.building));
  add('plan.checkpoint', 'Mark the card open as a checkpoint, or not: a prototype is shown there', () => (typing() || !inPlan() ? false : ask('plan-checkpoint')), planning);
  add('plan.filter', 'Filter the plan\'s cards', () => (typing() || !inPlan() ? false : ask('plan-filter')), planning);
  add('plan.kinds', 'Choose the kinds of card the plan shows', () => (typing() || !inPlan() ? false : ask('plan-kinds')), planning);
  const setting = () => !actions.connecting() && Boolean(state()?.phase === 'approved' || state()?.setup);
  const inSetup = () => setting() && chosenView() === 'setup';
  add('view.setup', 'Show what Mythwright sets up for the application', view('setup', setting), setting);
  const teaming = () => !actions.connecting() && Boolean(state()?.plan || state()?.team);
  const inTeam = () => teaming() && chosenView() === 'team';
  add('view.team', 'Show the team', view('team', teaming), teaming);
  // One key adds a row, and one saves, in whichever of the Setup and the Team is in front: a key has one command.
  add('row.add', 'Add a member to the team, or something for Mythwright to set up', () => (typing() ? false : inTeam() ? ask('team-add') : inSetup() ? ask('setup-add') : false), () => teaming() || setting());
  add('view.save', 'Save the setup', () => (inSetup() ? ask('setup-save') : false), setting);
  add('view.next', 'Show the next view, round to the first after the last', () => (switching() ? goAlong(1) : false), switching);
  add('view.before', 'Show the view before, round to the last before the first', () => (switching() ? goAlong(-1) : false), switching);
  const building = () => !actions.connecting() && state()?.phase === 'approved' && (!state()?.building || (Boolean(now()?.work?.build) && !allDone(now())));
  add('team.start', 'Build: your agents start working on the cards that can start now; then Stop, and Start again', () => (building() ? ask('team-start') : false), building);
  const goes = () => !actions.connecting() && Boolean(goingOn(now()));
  add('build.goon', 'Go on: build what a checkpoint or the end of a milestone held back for you', () => (goes() ? ask('go-on') : false), goes);
  add('spec.approve', 'Approve the spec and its prototype', () => {
    if (typing() || state()?.phase !== 'spec') return false;
    ask('approve');
  });
  add(
    'chat.beside',
    'Chat with your agent beside the view (or close it)',
    () => {
      if (actions.connecting()) return false;
      ask('chat');
    },
    () => !actions.connecting(),
  );
  add(
    'comment.toggle',
    'Comment on the words selected in the spec, or on a spot of the prototype',
    () => {
      if (typing() || !(state()?.prototype || state()?.spec) || state()?.phase === 'approved') return false;
      ask('comment');
    },
    () => Boolean(state()?.prototype || state()?.spec),
  );
  // The Prototype view runs the version it shows as an application of its own, in a window of its own (argofab-44).
  add('prototype.run', 'Run the prototype as an application of its own', () => {
    if (typing() || !now()?.session?.state.prototype) return false;
    ask('run');
  });
  // The latest prototype's simulation, played over it (argofab-49): ▶ Play simulation beside "Spec · version N".
  add('simulation.play', 'Play the simulation of the prototype', () => {
    if (typing() || !now()?.session?.state.prototype) return false;
    ask('simulation');
  });
  add('prototype.tries', 'Show what can be tried in the prototype', () => {
    const state = now()?.session?.state;
    if (typing() || !state?.prototype || !state.tries?.[String(state.prototype.version)]) return false;
    choose('prototype');
    later(() => ask('tries'));
  });
  add('prototype.over', 'Start the prototype over: what you made in it is taken away', () => {
    if (!now()?.session?.state.prototype || chosenView() !== 'prototype') return false;
    ask('start-over');
  });
  add('prototype.save', 'Save the file the prototype offers', () => {
    if (!document.querySelector('.prototype-saves')) return false;
    ask('save-file');
  });
  add('prototype.leave', 'Put away the file the prototype offers, saving nothing', () => {
    if (!document.querySelector('.prototype-saves')) return false;
    ask('leave-file');
  });
  // A question's picture large, with its choices beside it (argofab-74), and back.
  add('preview.large', "See the question's picture large", () => {
    const open = now()?.session?.state.open;
    if (typing() || !(open?.show || open?.shows?.some(Boolean))) return false;
    ask('preview');
  });
  // Background work (argofab-69), only where this Mythwright can turn it down.
  const working = () => Boolean(now()?.work?.can);
  add('work.open', 'Background work: on, quiet while you work, or paused', () => (working() ? ask('work') : false), working);
  add('session.new', 'New project', () => actions.fresh());
  add('interviews.show', 'Load project', () => ask('interviews'));
  add('agent.reconnect', 'Connect your agent', () => (now()?.agent ? false : actions.reconnect()), () => !now()?.agent);
  add('agent.switch', 'Switch agent', () => {
    if (!now()?.agent) return false;
    ask('switch');
  });
  add('agent.disconnect', 'Disconnect your agent', () => {
    if (!now()?.agent) return false;
    actions.disconnect();
  });
  app.commands.add({ id: 'connect.copy', name: 'Copy the instructions for your agent', context: 'connect', run: () => (actions.connecting() ? ask('copy') : false) });
  app.commands.add({ id: 'connect.invite', name: 'Make a new invitation', context: 'connect', run: () => (actions.connecting() ? ask('invite') : false) });

  const bind = (context: string, pairs: Record<string, string>): Binding[] => Object.entries(pairs).map(([keys, command]) => ({ keys, command, context, layer: 'builtin' }));
  app.keymaps.add({ id: 'moonglass', bindings: bind('anywhere', { 'mod+k': 'palette.open', 'mod+shift+p': 'palette.open' }) });
  app.keymaps.add({
    id: 'wizard',
    bindings: [
      ...bind('anywhere', {
        '?': 'keys.show',
        '/': 'say.open',
        'alt+s': 'steps.focus',
        t: 'steps.edit',
        e: 'answers.edit',
        'alt+a': 'motion.toggle',
        'alt+,': 'dialog.help',
        'mod+1': 'view.interview',
        'mod+2': 'view.spec',
        'mod+3': 'view.prototype',
        'alt+1': 'view.interview',
        'alt+2': 'view.spec',
        'alt+3': 'view.prototype',
        'mod+4': 'view.plan',
        'alt+4': 'view.plan',
        'mod+7': 'view.devtools',
        'alt+7': 'view.devtools',
        'mod+5': 'view.setup',
        'alt+5': 'view.setup',
        'mod+6': 'view.team',
        'alt+6': 'view.team',
        'ctrl+tab': 'view.next',
        'ctrl+shift+tab': 'view.before',
        a: 'row.add',
        'mod+s': 'view.save',
        'alt+b': 'team.start',
        'alt+g': 'build.goon',
        b: 'plan.board',
        g: 'plan.graph',
        l: 'plan.levels',
        s: 'plan.start',
        n: 'plan.add',
        f: 'plan.filter',
        k: 'plan.kinds',
        'alt+r': 'plan.rename',
        'alt+k': 'plan.checkpoint',
        'alt+shift+f': 'plan.forget',
        'mod+enter': 'spec.approve',
        c: 'chat.beside',
        'alt+c': 'chat.beside',
        r: 'prototype.run',
        p: 'simulation.play',
        y: 'prototype.tries',
        'alt+o': 'prototype.over',
        'alt+e': 'prototype.save',
        'alt+shift+e': 'prototype.leave',
        v: 'preview.large',
        m: 'comment.toggle',
        'alt+n': 'session.new',
        'alt+i': 'interviews.show',
        'alt+shift+c': 'agent.reconnect',
        'alt+shift+d': 'agent.disconnect',
        'alt+shift+w': 'agent.switch',
        'alt+shift+p': 'work.open',
      }),
      ...bind('connect', { c: 'connect.copy', n: 'connect.invite' }),
    ],
  });
}

/** Every command with its keys, and the keys of each place: the ? sheet's groups, and Help and settings' Keyboard
 *  shortcuts. */
export function shortcutGroups(app: MoonGlass): [string, [string, string][]][] {
  const bindings = app.bindings();
  const anywhere = app.commands
    .list()
    .filter((one) => one.shown?.() !== false && isListed(one))
    .map((one) => [keysOf(bindings, one.id, mac).join('  or  '), one.name] as [string, string])
    .filter(([keys]) => keys);
  const switching = Boolean(now()?.session?.state.spec || now()?.session?.state.prototype);
  const views: [string, [string, string][]][] = switching
    ? [
        [
          'The views (Chat, Design, Prototype)',
          [
            ['← →', 'Move along them'],
            ['Home End', 'The first or the last'],
            ['Ctrl+Tab  Ctrl+Shift+Tab', 'The next or the one before, from anywhere, in a window of its own; in a browser\'s tab those keys are the browser\'s, and Alt+1 to 7 go to each'],
          ],
        ],
      ]
    : [];
  return [['Anywhere', byArrows(anywhere)], ...IN_PLACE.slice(0, 1), ...views, ...IN_PLACE.slice(1)];
}

/** The groups as the sheet draws them. */
export function ShortcutGroups({ groups }: { groups: [string, [string, string][]][] }) {
  return (
    <div class="sheet-groups">
      {groups.map(([title, rows]) => (
        <section key={title} class="sheet-group">
          <h3>{title}</h3>
          <dl>
            {rows.map(([keys, what]) => (
              <div key={what} class="sheet-row">
                <dt>
                  {keys.split('  or  ').map((one) => (
                    <kbd key={one}>{one}</kbd>
                  ))}
                </dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

/** The shortcuts sheet: every command with its keys, and the keys of each place. Esc or a click outside closes it. */
export function Sheet({ app }: { app: MoonGlass }) {
  const [open, setOpen] = useState(false);
  const before = useRef<Element | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  useAsked('keys', () => {
    before.current = document.activeElement;
    setOpen(true);
  });
  const shut = () => {
    setOpen(false);
    (before.current as HTMLElement | null)?.focus?.();
  };
  useLayoutEffect(() => {
    if (!open) return;
    holder.current?.focus();
    // Esc closes it wherever the keyboard is (a button that opened it may keep it after a click).
    const away = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      shut();
    };
    window.addEventListener('keydown', away);
    return () => window.removeEventListener('keydown', away);
  }, [open]);
  if (!open) return null;
  const groups = shortcutGroups(app);
  return (
    <div class="mg-scrim" onPointerDown={(event) => event.target === event.currentTarget && shut()}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        tabIndex={-1}
        ref={holder}
        onKeyDown={(event) => {
          if (event.key === 'Escape' || event.key === '?') {
            event.preventDefault();
            event.stopPropagation();
            shut();
          }
        }}
      >
        <div class="sheet-head">
          <h2>Keyboard shortcuts</h2>
          <button class="mg-button quiet" onClick={shut} aria-label="Close the shortcuts">
            Esc
          </button>
        </div>
        <ShortcutGroups groups={groups} />
      </div>
    </div>
  );
}

const ARROWS: Record<string, string> = { Left: '←', Right: '→', Up: '↑', Down: '↓' };

/** The four rows of a move one way each (`Shift+Left`, Nudge … left; and right, up, down) as one row, `Shift+←→↑↓`: the
 *  sheet reads as what there is to do, not as the same line four times. Rows that are not a full four stay as they are. */
export function byArrows(rows: [string, string][]): [string, string][] {
  type Folded = { keys: string; what: string; rows: [string, string][] };
  const out: ([string, string] | Folded)[] = [];
  const seen = new Map<string, Folded>();
  for (const row of rows) {
    const [keys, what] = row;
    const said = what.match(/^(.*?)\b(left|right|up|down)\b(.*)$/);
    const key = keys.includes('  or  ') ? null : keys.match(/^(.*?)(Left|Right|Up|Down)$/);
    if (!said || !key) {
      out.push(row);
      continue;
    }
    const id = `${key[1]}|${said[1]}|${said[3]}`;
    const at = seen.get(id);
    if (at) {
      at.keys += ARROWS[key[2]!];
      at.rows.push(row);
      continue;
    }
    const folded = { keys: `${key[1]}${ARROWS[key[2]!]}`, what: (said[1]!.trimEnd() + said[3]).trim(), rows: [row] };
    seen.set(id, folded);
    out.push(folded);
  }
  return out.flatMap((one) => (Array.isArray(one) ? [one] : one.rows.length === 4 ? [[one.keys, one.what] as [string, string]] : one.rows));
}
