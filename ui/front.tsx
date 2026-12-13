// The front screen: the dark ground, one line asking what kind of editor the person needs, and moon glass's composer below
// it (+ to attach mockups and references, an inline send). Nothing
// else is drawn; a layer behind the line is kept for a visual later. What is sent becomes the answer to the purpose
// question of a new interview; the panel then shows the next screen (Connect your agent, or the interview). Until an
// agent is connected, Connect agent stands where Send is, and Enter opens the same lines rather than moving on, with
// nothing typed too (the owner, 2026-12-13); pressed, it shows below the composer the lines that are pasted to the agent
// (a fresh invitation each time it opens), with Copy and the whole of what the agent is told. Once open they hold the
// keyboard: ↑ ↓ and Tab move between their options, Enter or Space acts, Esc gives the field back with what was typed.

import { useEffect, useRef, useState } from 'preact/hooks';
import { Composer, usePresence } from '../../moonglass/src/preact/index.ts';
import { AgentLine } from './agentline.tsx';
import type { Sent } from '../../moonglass/src/preact/index.ts';
import { send, upload, useTold } from './live.ts';
import { frontExamples, frontLine } from './look.ts';
import { animationsOff } from './motion.ts';
import { ConnectLines } from './lines.tsx';
import type { Program } from './lines.tsx';


function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let at = out.length - 1; at > 0; at--) {
    const other = Math.floor(Math.random() * (at + 1));
    [out[at], out[other]] = [out[other]!, out[at]!];
  }
  return out;
}

/**
 * A placeholder that writes out an example every 3.5 seconds, in a shuffled order with no repeat until every one has
 * shown, then a new order. It writes while the field is empty, with the keyboard or not, and stops the moment the person
 * types (the owner, 2026-12-13: the examples held while the field had the keyboard, which it has from the start). With
 * the keyboard in the field it draws no caret of its own (the field's is there); with animations off, each comes whole.
 */
function useTypewriter(empty: boolean, focused: boolean, examples: readonly string[]): string {
  const order = useRef(shuffled(examples));
  const at = useRef(0);
  // Other examples set in Help and settings: taken up at once, in a new order.
  if ([...order.current].sort().join('|') !== [...examples].sort().join('|')) {
    order.current = shuffled(examples);
    at.current = 0;
  }
  const [shown, setShown] = useState(order.current[0] ?? '');
  const running = empty;
  useEffect(() => {
    if (!running) return;
    let letters = 0;
    let timer = 0;
    const next = () => {
      at.current += 1;
      if (at.current >= order.current.length) {
        order.current = shuffled(order.current);
        at.current = 0;
      }
    };
    const write = () => {
      const full = order.current[at.current] ?? '';
      if (animationsOff() || letters >= full.length) {
        setShown(full);
        timer = window.setTimeout(() => {
          next();
          letters = 0;
          write();
        }, animationsOff() ? 3500 : Math.max(800, 3500 - full.length * 24));
        return;
      }
      letters += 1;
      setShown(`${full.slice(0, letters)}▏`);
      timer = window.setTimeout(write, 24);
    };
    write();
    return () => window.clearTimeout(timer);
  }, [running]);
  return empty ? shown.replace('▏', focused ? '' : '▏') : '';
}

/** The line written out a letter at a time as the front screen opens, then kept; at once with animations off. */
function useHeadline(line: string): string {
  const [shown, setShown] = useState(animationsOff() ? line : '');
  useEffect(() => {
    if (animationsOff()) return setShown(line);
    let at = 0;
    setShown('');
    const timer = window.setInterval(() => {
      at += 1;
      setShown(line.slice(0, at));
      if (at >= line.length) window.clearInterval(timer);
    }, 45);
    return () => window.clearInterval(timer);
  }, [line]);
  return shown;
}

export function Front({ connected, connect: _connect }: { connected: boolean; connect: () => void }) {
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  // The lines pop from Connect agent at the field's top right and leave the same way, however they are dismissed (Esc,
  // a click outside, Connect agent again, the agent connecting); moon glass's presence decides whether they move.
  const lines = usePresence(asking && !connected, { kind: 'pop', origin: 'top right' });
  // Each opening (Enter, Connect agent) puts the keyboard on the lines' first option, again if they are open already.
  const [opened, setOpened] = useState(0);
  const open = () => {
    setAsking(true);
    setOpened((times) => times + 1);
  };
  // Put away: the keyboard, if it was in them, goes back to the field, whose words were never touched.
  const putAway = () => {
    setAsking(false);
    if (document.activeElement?.closest('.front-lines')) holder.current?.querySelector<HTMLElement>('textarea')?.focus();
  };
  useEffect(() => {
    if (connected) putAway();
  }, [connected]);
  // Enter in the field with no agent connected opens the lines, whether or not anything is written (Shift+Enter is still
  // a new line); heard before the composer, which would send nothing from an empty field.
  // Held in a channel (decision 0031), words sent make the project first, with the agent to come after: Enter with
  // words goes on as Send does, and only an empty field opens the ways.
  const enterOpens = (event: KeyboardEvent) => {
    if (channel && !empty) return;
    if (connected || event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (!(event.target as Element | null)?.matches?.('.mg-composer-field')) return;
    event.preventDefault();
    event.stopPropagation();
    open();
  };
  // While the field is empty, focused or not, its placeholder types kinds of editor, so the line does not read as
  // drawing alone; it stops the moment the person types. A screen reader hears the field's steady label instead.
  const [empty, setEmpty] = useState(true);
  // Drawn again as the server tells, which applies look.toml's words as tokens first.
  const told = useTold();
  const channel = told?.interview === 'channel';
  // Run one for me, pressed: the program the factory starts once the person has said what they want made.
  const [chosen, setChosen] = useState<Program | null>(null);
  const runOne = (program: Program) => {
    setChosen(program);
    putAway();
    holder.current?.querySelector<HTMLElement>('textarea')?.focus();
  };
  const line = frontLine();
  const [focused, setFocused] = useState(true);
  const placeholder = useTypewriter(empty, focused, frontExamples() as string[]);
  const typed = useHeadline(line);
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => holder.current?.querySelector<HTMLElement>('textarea')?.focus(), []);
  const begin = async ({ text, files }: Sent): Promise<boolean> => {
    // With no agent connected, sending goes nowhere yet: the lines to connect one open below the field, and what was
    // written stays in it, to be sent once the agent has connected.
    if (!connected && !channel) {
      open();
      return false;
    }
    try {
      const ids = await Promise.all(files.map(upload));
      // The program chosen, started by the factory in the project made with it: the words sent are its first turn.
      await send('/api/begin', { text, files: ids, ...(chosen && channel ? { start: chosen.name } : {}) });
      return true;
    } catch (failed) {
      setError((failed as Error).message);
      return false;
    }
  };
  return (
    <main class="front">
      <div class="front-art" aria-hidden="true" />
      <div class="front-inner" ref={holder}>
        <h1 class="front-line" id="front-line" aria-label={line}>
          <span aria-hidden="true">{typed}</span>
        </h1>
        <div class="front-composer glass" onKeyDownCapture={enterOpens} onFocusIn={() => setFocused(true)} onFocusOut={() => setFocused(false)}>
          <AgentLine />
          <Composer
            look="glass"
            label={`${line}. Enter to start, Shift and Enter for a new line`}
            placeholder={placeholder}
            rows={10}
            onText={(text) => setEmpty(!text)}
            onSend={begin}
            end={
              connected ? undefined : (
                <button type="button" class="front-connect" onMouseDown={(event) => event.preventDefault()} onClick={() => (asking ? putAway() : open())} aria-expanded={asking}>
                  Connect agent
                </button>
              )
            }
          />
          {lines.rendered && <ConnectLines shown={lines} opened={opened} close={putAway} channel={channel} runOne={runOne} />}
        </div>
        {chosen && !connected && (
          <p class="front-chosen" role="status">
            {chosen.title} starts as you send what you want made.{' '}
            <button type="button" class="front-chosen-undo" onClick={() => setChosen(null)}>
              Not that one
            </button>
          </p>
        )}
        {error && (
          <p class="front-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
